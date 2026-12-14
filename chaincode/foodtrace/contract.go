package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

type contractContext = contractapi.TransactionContextInterface

// FoodTraceContract implements the food traceability business rules.
type FoodTraceContract struct {
	contractapi.Contract
	callerResolver callerResolver
}

// CreateBatch registers a new batch. Only a supplier may call this function.
func (c *FoodTraceContract) CreateBatch(
	ctx contractContext,
	batchID string,
	productName string,
	variety string,
	origin string,
	productionDate string,
	quantity int,
	unit string,
	certificateHash string,
	minSafeTemp float64,
	maxSafeTemp float64,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleSupplier)
	if err != nil {
		return nil, err
	}
	if err := validateID("batch ID", batchID); err != nil {
		return nil, err
	}
	if err := validateText("product name", productName, 2, 80); err != nil {
		return nil, err
	}
	if err := validateText("variety", variety, 1, 80); err != nil {
		return nil, err
	}
	if err := validateText("origin", origin, 2, 120); err != nil {
		return nil, err
	}
	if err := validateText("unit", unit, 1, 16); err != nil {
		return nil, err
	}
	if quantity <= 0 || quantity > 1_000_000 {
		return nil, fmt.Errorf("quantity must be between 1 and 1000000")
	}
	if err := validateTemperatureRange(minSafeTemp, maxSafeTemp); err != nil {
		return nil, err
	}
	if err := validateEvidenceHash("certificate hash", certificateHash, true); err != nil {
		return nil, err
	}

	recordedAt, err := transactionTime(ctx)
	if err != nil {
		return nil, err
	}
	if err := validateProductionDate(productionDate, recordedAt); err != nil {
		return nil, err
	}
	occurredAt, err = normalizeOccurredAt(occurredAt, recordedAt)
	if err != nil {
		return nil, err
	}

	key, err := createBatchKey(ctx.GetStub(), batchID)
	if err != nil {
		return nil, err
	}
	existing, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, err
	}
	if len(existing) != 0 {
		return nil, fmt.Errorf("batch %s already exists", batchID)
	}

	batch := &FoodBatch{
		DocType:         DocTypeBatch,
		BatchID:         batchID,
		ProductName:     productName,
		Variety:         variety,
		Origin:          origin,
		SupplierMSP:     caller.MSPID,
		ProductionDate:  productionDate,
		Quantity:        quantity,
		Unit:            unit,
		CertificateHash: certificateHash,
		MinSafeTempC:    minSafeTemp,
		MaxSafeTempC:    maxSafeTemp,
		CurrentStatus:   BatchCreated,
		CurrentOwnerMSP: caller.MSPID,
		CreatedAt:       recordedAt.Format(time.RFC3339Nano),
		UpdatedAt:       recordedAt.Format(time.RFC3339Nano),
	}

	event, err := appendEvent(ctx, batch, eventInput{
		Stage:         StageCreated,
		Action:        "CREATE_BATCH",
		Caller:        caller,
		OccurredAt:    occurredAt,
		EvidenceHash:  certificateHash,
		PreviousState: "",
		CurrentState:  BatchCreated,
		Location:      origin,
	})
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash

	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	supplierKey, err := createBatchSupplierKey(ctx.GetStub(), caller.MSPID, batchID)
	if err != nil {
		return nil, err
	}
	if err := ctx.GetStub().PutState(supplierKey, []byte(batchID)); err != nil {
		return nil, err
	}
	return batch, nil
}

// ReceiveAtProcessor moves a batch from the supplier to the processor.
func (c *FoodTraceContract) ReceiveAtProcessor(
	ctx contractContext,
	batchID string,
	location string,
	temperature float64,
	humidity float64,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleProcessor)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if err := validateEnvironment(
		temperature,
		humidity,
		batch.MinSafeTempC,
		batch.MaxSafeTempC,
	); err != nil {
		return nil, err
	}
	if err := validateText("location", location, 2, 120); err != nil {
		return nil, err
	}

	previous := batch.CurrentStatus
	if err := transitionBatch(batch, BatchCreated, BatchAtProcessor, caller.MSPID); err != nil {
		return nil, err
	}
	event, err := c.recordTransition(
		ctx,
		batch,
		caller,
		StageReceive,
		"RECEIVE_AT_PROCESSOR",
		location,
		temperature,
		humidity,
		"",
		previous,
		occurredAt,
	)
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return batch, nil
}

// FinishProcessing records processing and quality evidence.
func (c *FoodTraceContract) FinishProcessing(
	ctx contractContext,
	batchID string,
	processingSummary string,
	location string,
	evidenceHash string,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleProcessor)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if err := validateText("processing summary", processingSummary, 2, 500); err != nil {
		return nil, err
	}
	if err := validateText("location", location, 2, 120); err != nil {
		return nil, err
	}
	if err := validateEvidenceHash("processing evidence hash", evidenceHash, true); err != nil {
		return nil, err
	}

	previous := batch.CurrentStatus
	if err := transitionBatch(batch, BatchAtProcessor, BatchProcessed, caller.MSPID); err != nil {
		return nil, err
	}
	event, err := c.recordTransition(
		ctx,
		batch,
		caller,
		StageProcess,
		"FINISH_PROCESSING:"+processingSummary,
		location,
		0,
		0,
		evidenceHash,
		previous,
		occurredAt,
	)
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return batch, nil
}

// RegisterProductItem creates one traceable item after processing is complete.
func (c *FoodTraceContract) RegisterProductItem(
	ctx contractContext,
	batchID string,
	productID string,
	traceToken string,
	occurredAt string,
) (*ProductItem, error) {
	caller, err := c.requireRole(ctx, RoleProcessor)
	if err != nil {
		return nil, err
	}
	if err := validateID("product ID", productID); err != nil {
		return nil, err
	}
	if err := validateTraceToken(traceToken); err != nil {
		return nil, err
	}

	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if err := requireBatchState(batch, BatchProcessed); err != nil {
		return nil, err
	}
	existingProducts, err := listProductsByBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if len(existingProducts) >= batch.Quantity {
		return nil, fmt.Errorf(
			"batch %s already has its declared quantity of %d products",
			batchID,
			batch.Quantity,
		)
	}
	productKey, err := createProductKey(ctx.GetStub(), productID)
	if err != nil {
		return nil, err
	}
	existing, err := ctx.GetStub().GetState(productKey)
	if err != nil {
		return nil, err
	}
	if len(existing) != 0 {
		return nil, fmt.Errorf("product %s already exists", productID)
	}
	tokenKey, err := createTokenProductKey(ctx.GetStub(), traceToken)
	if err != nil {
		return nil, err
	}
	existingToken, err := ctx.GetStub().GetState(tokenKey)
	if err != nil {
		return nil, err
	}
	if len(existingToken) != 0 {
		return nil, fmt.Errorf("trace token is already assigned to another product")
	}

	recordedAt, err := transactionTime(ctx)
	if err != nil {
		return nil, err
	}
	occurredAt, err = normalizeOccurredAt(occurredAt, recordedAt)
	if err != nil {
		return nil, err
	}
	product := &ProductItem{
		DocType:    DocTypeProduct,
		ProductID:  productID,
		BatchID:    batchID,
		TraceToken: traceToken,
		Status:     ProductAvailable,
		CreatedAt:  recordedAt.Format(time.RFC3339Nano),
	}
	event, err := appendEvent(ctx, batch, eventInput{
		ProductID:     productID,
		Stage:         StageRegister,
		Action:        "REGISTER_PRODUCT:" + productID,
		Caller:        caller,
		OccurredAt:    occurredAt,
		PreviousState: batch.CurrentStatus,
		CurrentState:  batch.CurrentStatus,
	})
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	batch.UpdatedAt = recordedAt.Format(time.RFC3339Nano)

	if err := putProduct(ctx, product); err != nil {
		return nil, err
	}
	if err := ctx.GetStub().PutState(tokenKey, []byte(productID)); err != nil {
		return nil, err
	}
	productBatchKey, err := createProductBatchKey(ctx.GetStub(), productID, batchID)
	if err != nil {
		return nil, err
	}
	if err := ctx.GetStub().PutState(productBatchKey, []byte(batchID)); err != nil {
		return nil, err
	}
	batchProductKey, err := createBatchProductKey(ctx.GetStub(), batchID, productID)
	if err != nil {
		return nil, err
	}
	if err := ctx.GetStub().PutState(batchProductKey, []byte(productID)); err != nil {
		return nil, err
	}
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return product, nil
}

// StartShipment transfers responsibility to the logistics organization.
func (c *FoodTraceContract) StartShipment(
	ctx contractContext,
	batchID string,
	carrier string,
	vehicleNo string,
	originLocation string,
	destinationLocation string,
	temperature float64,
	humidity float64,
	evidenceHash string,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleLogistics)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	products, err := listProductsByBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if len(products) != batch.Quantity {
		return nil, fmt.Errorf(
			"batch %s has %d of %d product items registered",
			batchID,
			len(products),
			batch.Quantity,
		)
	}
	for field, value := range map[string]string{
		"carrier":              carrier,
		"vehicle number":       vehicleNo,
		"origin location":      originLocation,
		"destination location": destinationLocation,
	} {
		if err := validateText(field, value, 2, 120); err != nil {
			return nil, err
		}
	}
	if err := validateEnvironment(
		temperature,
		humidity,
		batch.MinSafeTempC,
		batch.MaxSafeTempC,
	); err != nil {
		return nil, err
	}
	if err := validateEvidenceHash("shipment evidence hash", evidenceHash, false); err != nil {
		return nil, err
	}

	previous := batch.CurrentStatus
	if err := transitionBatch(batch, BatchProcessed, BatchInTransit, caller.MSPID); err != nil {
		return nil, err
	}
	event, err := c.recordTransition(
		ctx,
		batch,
		caller,
		StageShip,
		"START_SHIPMENT:"+carrier+":"+vehicleNo+":"+originLocation+"->"+destinationLocation,
		originLocation+" -> "+destinationLocation,
		temperature,
		humidity,
		evidenceHash,
		previous,
		occurredAt,
	)
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return batch, nil
}

// ReceiveAtRetailer records arrival at a retailer.
func (c *FoodTraceContract) ReceiveAtRetailer(
	ctx contractContext,
	batchID string,
	storeName string,
	location string,
	temperature float64,
	humidity float64,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleRetailer)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if err := validateText("store name", storeName, 2, 120); err != nil {
		return nil, err
	}
	if err := validateText("location", location, 2, 120); err != nil {
		return nil, err
	}
	if err := validateEnvironment(
		temperature,
		humidity,
		batch.MinSafeTempC,
		batch.MaxSafeTempC,
	); err != nil {
		return nil, err
	}

	previous := batch.CurrentStatus
	if err := transitionBatch(batch, BatchInTransit, BatchAtRetailer, caller.MSPID); err != nil {
		return nil, err
	}
	event, err := c.recordTransition(
		ctx,
		batch,
		caller,
		StageRetail,
		"RECEIVE_AT_RETAILER:"+storeName,
		location,
		temperature,
		humidity,
		"",
		previous,
		occurredAt,
	)
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return batch, nil
}

// PutBatchOnSale moves a delivered batch into the retailer's sales state.
func (c *FoodTraceContract) PutBatchOnSale(
	ctx contractContext,
	batchID string,
	storeName string,
	occurredAt string,
) (*FoodBatch, error) {
	caller, err := c.requireRole(ctx, RoleRetailer)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}
	if err := validateText("store name", storeName, 2, 120); err != nil {
		return nil, err
	}
	previous := batch.CurrentStatus
	if err := transitionBatch(batch, BatchAtRetailer, BatchOnSale, caller.MSPID); err != nil {
		return nil, err
	}
	event, err := c.recordTransition(
		ctx,
		batch,
		caller,
		StageOnSale,
		"PUT_ON_SALE:"+storeName,
		storeName,
		0,
		0,
		"",
		previous,
		occurredAt,
	)
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = event.EventHash
	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return batch, nil
}

// SellProduct marks one item as sold and closes the batch when all items are sold.
func (c *FoodTraceContract) SellProduct(
	ctx contractContext,
	productID string,
	salesChannel string,
	occurredAt string,
) (*SaleResult, error) {
	caller, err := c.requireRole(ctx, RoleRetailer)
	if err != nil {
		return nil, err
	}
	if err := validateText("sales channel", salesChannel, 1, 80); err != nil {
		return nil, err
	}
	product, err := readProduct(ctx, productID)
	if err != nil {
		return nil, err
	}
	if product.Status != ProductAvailable {
		return nil, fmt.Errorf("product %s is not available for sale", productID)
	}
	batch, err := readBatch(ctx, product.BatchID)
	if err != nil {
		return nil, err
	}
	if err := requireBatchState(batch, BatchOnSale); err != nil {
		return nil, err
	}

	recordedAt, err := transactionTime(ctx)
	if err != nil {
		return nil, err
	}
	occurredAt, err = normalizeOccurredAt(occurredAt, recordedAt)
	if err != nil {
		return nil, err
	}

	product.Status = ProductSoldStatus
	product.SoldAt = occurredAt
	product.SoldByMSP = caller.MSPID
	if err := putProduct(ctx, product); err != nil {
		return nil, err
	}
	batch.SoldItemCount++
	if batch.SoldItemCount > batch.Quantity {
		return nil, fmt.Errorf(
			"batch %s sold item count exceeds declared quantity",
			batch.BatchID,
		)
	}

	saleEvent, err := appendEvent(ctx, batch, eventInput{
		ProductID:     product.ProductID,
		Stage:         StageSale,
		Action:        "SELL_PRODUCT:" + salesChannel,
		Caller:        caller,
		OccurredAt:    occurredAt,
		PreviousState: ProductAvailable,
		CurrentState:  ProductSoldStatus,
	})
	if err != nil {
		return nil, err
	}
	batch.LastEventHash = saleEvent.EventHash
	batch.UpdatedAt = recordedAt.Format(time.RFC3339Nano)

	if batch.SoldItemCount == batch.Quantity {
		batch.CurrentStatus = BatchSold
		batchSoldEvent, err := appendEvent(ctx, batch, eventInput{
			Stage:         StageBatchSold,
			Action:        "ALL_PRODUCTS_SOLD",
			Caller:        caller,
			OccurredAt:    occurredAt,
			PreviousState: BatchOnSale,
			CurrentState:  BatchSold,
		})
		if err != nil {
			return nil, err
		}
		batch.LastEventHash = batchSoldEvent.EventHash
	}

	if err := putBatch(ctx, batch); err != nil {
		return nil, err
	}
	return &SaleResult{
		Product: *product,
		Batch:   *batch,
		Event:   *saleEvent,
	}, nil
}

// GetBatch returns the current public batch state.
func (c *FoodTraceContract) GetBatch(
	ctx contractContext,
	batchID string,
) (*FoodBatch, error) {
	if err := validateID("batch ID", batchID); err != nil {
		return nil, err
	}
	return readBatch(ctx, batchID)
}

// GetProduct returns the current public item state.
func (c *FoodTraceContract) GetProduct(
	ctx contractContext,
	productID string,
) (*ProductItem, error) {
	if err := validateID("product ID", productID); err != nil {
		return nil, err
	}
	return readProduct(ctx, productID)
}

// GetBatchTimeline returns every event for a batch in composite-key order.
func (c *FoodTraceContract) GetBatchTimeline(
	ctx contractContext,
	batchID string,
) ([]TraceEvent, error) {
	if err := validateID("batch ID", batchID); err != nil {
		return nil, err
	}
	if _, err := readBatch(ctx, batchID); err != nil {
		return nil, err
	}
	return listEvents(ctx, batchID)
}

// GetProductTrace returns the item, batch, and full batch history.
func (c *FoodTraceContract) GetProductTrace(
	ctx contractContext,
	productID string,
) (*ProductTrace, error) {
	if err := validateID("product ID", productID); err != nil {
		return nil, err
	}
	product, err := readProduct(ctx, productID)
	if err != nil {
		return nil, err
	}
	batch, err := readBatch(ctx, product.BatchID)
	if err != nil {
		return nil, err
	}
	events, err := listEvents(ctx, product.BatchID)
	if err != nil {
		return nil, err
	}
	return &ProductTrace{
		Product: *product,
		Batch:   *batch,
		Events:  events,
	}, nil
}

// GetProductTraceByToken resolves an unguessable QR token to a product trace.
func (c *FoodTraceContract) GetProductTraceByToken(
	ctx contractContext,
	traceToken string,
) (*ProductTrace, error) {
	if err := validateTraceToken(traceToken); err != nil {
		return nil, err
	}
	tokenKey, err := createTokenProductKey(ctx.GetStub(), traceToken)
	if err != nil {
		return nil, err
	}
	productID, err := ctx.GetStub().GetState(tokenKey)
	if err != nil {
		return nil, err
	}
	if len(productID) == 0 {
		return nil, fmt.Errorf("trace token is not registered")
	}
	return c.GetProductTrace(ctx, string(productID))
}

// GetProductsByBatch returns all registered items in a batch.
func (c *FoodTraceContract) GetProductsByBatch(
	ctx contractContext,
	batchID string,
) ([]ProductItem, error) {
	if err := validateID("batch ID", batchID); err != nil {
		return nil, err
	}
	if _, err := readBatch(ctx, batchID); err != nil {
		return nil, err
	}
	return listProductsByBatch(ctx, batchID)
}

// GetBatchesBySupplier returns public batches for a supplier MSP.
func (c *FoodTraceContract) GetBatchesBySupplier(
	ctx contractContext,
	supplierMSP string,
) ([]FoodBatch, error) {
	if _, ok := mspToRole[supplierMSP]; !ok {
		return nil, fmt.Errorf("unknown MSP %s", supplierMSP)
	}
	return listBatchesBySupplier(ctx, supplierMSP)
}

// GetAllBatches returns all batches visible on the channel.
func (c *FoodTraceContract) GetAllBatches(
	ctx contractContext,
) ([]FoodBatch, error) {
	return listAllBatches(ctx)
}

// GetAllProducts returns all product items visible on the channel.
func (c *FoodTraceContract) GetAllProducts(
	ctx contractContext,
) ([]ProductItem, error) {
	return listAllProducts(ctx)
}

type eventInput struct {
	ProductID         string
	Stage             string
	Action            string
	Caller            CallerIdentity
	OccurredAt        string
	Location          string
	Temperature       float64
	Humidity          float64
	EnvironmentLogged bool
	EvidenceHash      string
	PreviousState     string
	CurrentState      string
}

func (c *FoodTraceContract) recordTransition(
	ctx contractContext,
	batch *FoodBatch,
	caller CallerIdentity,
	stage string,
	action string,
	location string,
	temperature float64,
	humidity float64,
	evidenceHash string,
	previousState string,
	occurredAt string,
) (*TraceEvent, error) {
	recordedAt, err := transactionTime(ctx)
	if err != nil {
		return nil, err
	}
	normalizedOccurredAt, err := normalizeOccurredAt(occurredAt, recordedAt)
	if err != nil {
		return nil, err
	}
	batch.UpdatedAt = recordedAt.Format(time.RFC3339Nano)
	return appendEvent(ctx, batch, eventInput{
		Stage:             stage,
		Action:            action,
		Caller:            caller,
		OccurredAt:        normalizedOccurredAt,
		Location:          location,
		Temperature:       temperature,
		Humidity:          humidity,
		EnvironmentLogged: stage == StageReceive || stage == StageShip || stage == StageRetail,
		EvidenceHash:      evidenceHash,
		PreviousState:     previousState,
		CurrentState:      batch.CurrentStatus,
	})
}

func appendEvent(
	ctx contractContext,
	batch *FoodBatch,
	input eventInput,
) (*TraceEvent, error) {
	recordedAt, err := transactionTime(ctx)
	if err != nil {
		return nil, err
	}
	txID := ctx.GetStub().GetTxID()

	eventID := fmt.Sprintf("%s-%s", txID, input.Stage)
	if input.ProductID != "" {
		eventID = fmt.Sprintf("%s-%s-%s", txID, input.Stage, input.ProductID)
	}
	if input.Stage == StageBatchSold {
		// The batch-level event must sort after the final product sale when
		// both are recorded in the same transaction.
		eventID = fmt.Sprintf("%s-zz-%s", txID, input.Stage)
	}
	event := &TraceEvent{
		EventID:           eventID,
		BatchID:           batch.BatchID,
		ProductID:         input.ProductID,
		Stage:             input.Stage,
		Action:            input.Action,
		ActorMSP:          input.Caller.MSPID,
		ActorRole:         input.Caller.Role,
		ActorID:           input.Caller.ID,
		OccurredAt:        input.OccurredAt,
		RecordedAt:        recordedAt.Format(time.RFC3339Nano),
		Location:          input.Location,
		TemperatureC:      input.Temperature,
		HumidityPercent:   input.Humidity,
		EnvironmentLogged: input.EnvironmentLogged,
		EvidenceHash:      input.EvidenceHash,
		PreviousState:     input.PreviousState,
		CurrentState:      input.CurrentState,
		PreviousEventHash: batch.LastEventHash,
		TxID:              txID,
	}
	eventHash, err := hashEvent(event)
	if err != nil {
		return nil, err
	}
	event.EventHash = eventHash

	eventKey, err := createEventKey(ctx.GetStub(), batch.BatchID, recordedAt, eventID)
	if err != nil {
		return nil, err
	}
	eventJSON, err := json.Marshal(event)
	if err != nil {
		return nil, err
	}
	if err := ctx.GetStub().PutState(eventKey, eventJSON); err != nil {
		return nil, err
	}
	return event, nil
}

func hashEvent(event *TraceEvent) (string, error) {
	copyEvent := *event
	copyEvent.EventHash = ""
	value, err := json.Marshal(copyEvent)
	if err != nil {
		return "", err
	}
	digest := sha256.Sum256(value)
	return hex.EncodeToString(digest[:]), nil
}

func transactionTime(ctx contractContext) (time.Time, error) {
	timestamp, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return time.Time{}, err
	}
	return timestamp.AsTime().UTC(), nil
}
