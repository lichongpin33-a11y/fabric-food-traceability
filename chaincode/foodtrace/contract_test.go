package main

import (
	"fmt"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-protos-go-apiv2/ledger/queryresult"
	"google.golang.org/protobuf/types/known/timestamppb"
)

const (
	testBatchID    = "BATCH-20261128-001"
	testProduct1   = "BEEF-20261128-0001"
	testProduct2   = "BEEF-20261128-0002"
	testToken1     = "trace-token-0000000001"
	testToken2     = "trace-token-0000000002"
	testHashA      = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	testHashB      = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
	testOccurredAt = "2026-11-28T08:30:00Z"
)

func TestFullFoodTraceLifecycle(t *testing.T) {
	stub := newTestStub()
	ctx := &testContext{stub: stub}
	contract := newTestContract()

	setCaller(contract, "SupplierMSP")
	stub.nextTransaction()
	batch, err := contract.CreateBatch(
		ctx,
		testBatchID,
		"Premium chilled beef",
		"Wagyu cross",
		"Inner Mongolia",
		"2026-11-01",
		2,
		"box",
		testHashA,
		-2,
		4,
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchCreated, batch.CurrentStatus)

	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	batch, err = contract.ReceiveAtProcessor(
		ctx,
		testBatchID,
		"Hohhot processing plant",
		2.5,
		60,
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchAtProcessor, batch.CurrentStatus)

	stub.nextTransaction()
	batch, err = contract.FinishProcessing(
		ctx,
		testBatchID,
		"Portioned and vacuum packed",
		"Hohhot processing plant",
		testHashB,
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchProcessed, batch.CurrentStatus)

	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct1, testToken1, testOccurredAt)
	requireNoError(t, err)
	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct2, testToken2, testOccurredAt)
	requireNoError(t, err)

	setCaller(contract, "LogisticsMSP")
	stub.nextTransaction()
	batch, err = contract.StartShipment(
		ctx,
		testBatchID,
		"ColdChain Logistics",
		"蒙A12345",
		"Hohhot",
		"Beijing",
		2.1,
		55,
		testHashA,
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchInTransit, batch.CurrentStatus)

	setCaller(contract, "RetailerMSP")
	stub.nextTransaction()
	batch, err = contract.ReceiveAtRetailer(
		ctx,
		testBatchID,
		"Premium Food Hall",
		"Beijing flagship store",
		3.2,
		58,
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchAtRetailer, batch.CurrentStatus)

	stub.nextTransaction()
	batch, err = contract.PutBatchOnSale(
		ctx,
		testBatchID,
		"Premium Food Hall",
		testOccurredAt,
	)
	requireNoError(t, err)
	assertEqual(t, BatchOnSale, batch.CurrentStatus)

	stub.nextTransaction()
	sale1, err := contract.SellProduct(ctx, testProduct1, "offline", testOccurredAt)
	requireNoError(t, err)
	assertEqual(t, ProductSoldStatus, sale1.Product.Status)
	assertEqual(t, BatchOnSale, sale1.Batch.CurrentStatus)

	stub.nextTransaction()
	sale2, err := contract.SellProduct(ctx, testProduct2, "offline", testOccurredAt)
	requireNoError(t, err)
	assertEqual(t, BatchSold, sale2.Batch.CurrentStatus)
	assertEqual(t, 2, sale2.Batch.SoldItemCount)

	events, err := contract.GetBatchTimeline(ctx, testBatchID)
	requireNoError(t, err)
	if len(events) != 11 {
		t.Fatalf("expected 11 events, got %d", len(events))
	}
	previousHash := ""
	var previousTime time.Time
	for i, event := range events {
		if event.PreviousEventHash != previousHash {
			t.Fatalf("event %d does not continue the hash chain", i)
		}
		previousHash = event.EventHash
		eventTime, err := time.Parse(time.RFC3339Nano, event.RecordedAt)
		requireNoError(t, err)
		if i > 0 && eventTime.Before(previousTime) {
			t.Fatalf("events are not in chronological order at index %d", i)
		}
		previousTime = eventTime
	}

	trace, err := contract.GetProductTrace(ctx, testProduct1)
	requireNoError(t, err)
	assertEqual(t, BatchSold, trace.Batch.CurrentStatus)
	assertEqual(t, 11, len(trace.Events))

	traceByToken, err := contract.GetProductTraceByToken(ctx, testToken1)
	requireNoError(t, err)
	assertEqual(t, testProduct1, traceByToken.Product.ProductID)

	allBatches, err := contract.GetAllBatches(ctx)
	requireNoError(t, err)
	assertEqual(t, 1, len(allBatches))

	allProducts, err := contract.GetAllProducts(ctx)
	requireNoError(t, err)
	assertEqual(t, 2, len(allProducts))

	products, err := contract.GetProductsByBatch(ctx, testBatchID)
	requireNoError(t, err)
	assertEqual(t, 2, len(products))
	for _, product := range products {
		assertEqual(t, ProductSoldStatus, product.Status)
	}

	stub.nextTransaction()
	_, err = contract.SellProduct(ctx, testProduct1, "offline", testOccurredAt)
	if err == nil || !strings.Contains(err.Error(), "not available") {
		t.Fatalf("expected repeat-sale error, got %v", err)
	}
}

func TestPublicQueriesAndSupplierIndex(t *testing.T) {
	stub, ctx, contract := newLifecycleThroughProcessing(t, 1)

	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	_, err := contract.RegisterProductItem(ctx, testBatchID, testProduct1, testToken1, testOccurredAt)
	requireNoError(t, err)

	batch, err := contract.GetBatch(ctx, testBatchID)
	requireNoError(t, err)
	assertEqual(t, BatchProcessed, batch.CurrentStatus)

	product, err := contract.GetProduct(ctx, testProduct1)
	requireNoError(t, err)
	assertEqual(t, testBatchID, product.BatchID)

	batches, err := contract.GetBatchesBySupplier(ctx, "SupplierMSP")
	requireNoError(t, err)
	assertEqual(t, 1, len(batches))
	assertEqual(t, testBatchID, batches[0].BatchID)

	trace, err := contract.GetProductTrace(ctx, testProduct1)
	requireNoError(t, err)
	assertEqual(t, 4, len(trace.Events))

	_, err = contract.GetBatch(ctx, "BATCH-20261128-999")
	if err == nil || !strings.Contains(err.Error(), "does not exist") {
		t.Fatalf("expected missing batch error, got %v", err)
	}
}

func TestWrongRoleAndIllegalStateAreRejected(t *testing.T) {
	stub, ctx, contract := newLifecycleThroughProcessing(t, 1)

	setCaller(contract, "LogisticsMSP")
	stub.nextTransaction()
	_, err := contract.ReceiveAtProcessor(
		ctx,
		testBatchID,
		"unauthorized processor",
		2,
		50,
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "not allowed") {
		t.Fatalf("expected role error, got %v", err)
	}

	setCaller(contract, "LogisticsMSP")
	stub.nextTransaction()
	_, err = contract.StartShipment(
		ctx,
		testBatchID,
		"ColdChain Logistics",
		"V-001",
		"Hohhot",
		"Beijing",
		2,
		50,
		"",
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "0 of 1 product items") {
		t.Fatalf("expected missing-product error, got %v", err)
	}

	setCaller(contract, "RetailerMSP")
	stub.nextTransaction()
	_, err = contract.PutBatchOnSale(
		ctx,
		testBatchID,
		"Premium Food Hall",
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "expected AT_RETAILER") {
		t.Fatalf("expected state error, got %v", err)
	}
}

func TestDuplicateBatchAndProductAreRejected(t *testing.T) {
	stub, ctx, contract := newLifecycleThroughProcessing(t, 2)

	setCaller(contract, "SupplierMSP")
	stub.nextTransaction()
	_, err := contract.CreateBatch(
		ctx,
		testBatchID,
		"Duplicate batch",
		"Wagyu",
		"Inner Mongolia",
		"2026-11-01",
		1,
		"box",
		testHashA,
		-2,
		4,
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "already exists") {
		t.Fatalf("expected duplicate batch error, got %v", err)
	}

	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct1, testToken1, testOccurredAt)
	requireNoError(t, err)
	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct1, testToken2, testOccurredAt)
	if err == nil || !strings.Contains(err.Error(), "already exists") {
		t.Fatalf("expected duplicate product error, got %v", err)
	}

	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct2, testToken1, testOccurredAt)
	if err == nil || !strings.Contains(err.Error(), "trace token") {
		t.Fatalf("expected duplicate token error, got %v", err)
	}
}

func TestProductQuantityAndEnvironmentAreValidated(t *testing.T) {
	stub, ctx, contract := newLifecycleThroughProcessing(t, 1)

	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	_, err := contract.RegisterProductItem(ctx, testBatchID, testProduct1, testToken1, testOccurredAt)
	requireNoError(t, err)
	stub.nextTransaction()
	_, err = contract.RegisterProductItem(ctx, testBatchID, testProduct2, testToken2, testOccurredAt)
	if err == nil || !strings.Contains(err.Error(), "declared quantity") {
		t.Fatalf("expected quantity error, got %v", err)
	}

	stub = newTestStub()
	ctx = &testContext{stub: stub}
	contract = newTestContract()
	setCaller(contract, "SupplierMSP")
	stub.nextTransaction()
	_, err = contract.CreateBatch(
		ctx,
		testBatchID,
		"Premium chilled beef",
		"Wagyu",
		"Inner Mongolia",
		"2026-11-01",
		1,
		"box",
		testHashA,
		-2,
		4,
		testOccurredAt,
	)
	requireNoError(t, err)
	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	_, err = contract.ReceiveAtProcessor(
		ctx,
		testBatchID,
		"Hohhot",
		8,
		50,
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "outside the safe range") {
		t.Fatalf("expected temperature error, got %v", err)
	}
}

func TestBatchTimelineIsolation(t *testing.T) {
	stub := newTestStub()
	ctx := &testContext{stub: stub}
	contract := newTestContract()
	setCaller(contract, "SupplierMSP")

	for _, batchID := range []string{"BATCH-20261128-001", "BATCH-20261128-002"} {
		stub.nextTransaction()
		_, err := contract.CreateBatch(
			ctx,
			batchID,
			"Premium chilled beef",
			"Wagyu",
			"Inner Mongolia",
			"2026-11-01",
			1,
			"box",
			testHashA,
			-2,
			4,
			testOccurredAt,
		)
		requireNoError(t, err)
	}

	first, err := contract.GetBatchTimeline(ctx, "BATCH-20261128-001")
	requireNoError(t, err)
	second, err := contract.GetBatchTimeline(ctx, "BATCH-20261128-002")
	requireNoError(t, err)
	assertEqual(t, 1, len(first))
	assertEqual(t, 1, len(second))
	assertEqual(t, "BATCH-20261128-001", first[0].BatchID)
	assertEqual(t, "BATCH-20261128-002", second[0].BatchID)
}

func TestInvalidEvidenceAndFutureTimeAreRejected(t *testing.T) {
	stub := newTestStub()
	ctx := &testContext{stub: stub}
	contract := newTestContract()
	setCaller(contract, "SupplierMSP")
	stub.nextTransaction()

	_, err := contract.CreateBatch(
		ctx,
		testBatchID,
		"Premium chilled beef",
		"Wagyu",
		"Inner Mongolia",
		"2026-11-01",
		1,
		"box",
		"not-a-sha256",
		-2,
		4,
		testOccurredAt,
	)
	if err == nil || !strings.Contains(err.Error(), "SHA-256") {
		t.Fatalf("expected evidence hash error, got %v", err)
	}

	_, err = contract.CreateBatch(
		ctx,
		testBatchID,
		"Premium chilled beef",
		"Wagyu",
		"Inner Mongolia",
		"2026-11-01",
		1,
		"box",
		testHashA,
		-2,
		4,
		"2026-11-29T10:00:00Z",
	)
	if err == nil || !strings.Contains(err.Error(), "future") {
		t.Fatalf("expected future timestamp error, got %v", err)
	}
}

func newLifecycleThroughProcessing(t *testing.T, quantity int) (*testStub, *testContext, *FoodTraceContract) {
	t.Helper()

	stub := newTestStub()
	ctx := &testContext{stub: stub}
	contract := newTestContract()

	setCaller(contract, "SupplierMSP")
	stub.nextTransaction()
	_, err := contract.CreateBatch(
		ctx,
		testBatchID,
		"Premium chilled beef",
		"Wagyu",
		"Inner Mongolia",
		"2026-11-01",
		quantity,
		"box",
		testHashA,
		-2,
		4,
		testOccurredAt,
	)
	requireNoError(t, err)

	setCaller(contract, "ProcessorMSP")
	stub.nextTransaction()
	_, err = contract.ReceiveAtProcessor(
		ctx,
		testBatchID,
		"Hohhot processing plant",
		2.5,
		60,
		testOccurredAt,
	)
	requireNoError(t, err)

	stub.nextTransaction()
	_, err = contract.FinishProcessing(
		ctx,
		testBatchID,
		"Portioned and vacuum packed",
		"Hohhot processing plant",
		testHashB,
		testOccurredAt,
	)
	requireNoError(t, err)
	return stub, ctx, contract
}

func newTestContract() *FoodTraceContract {
	contract := &FoodTraceContract{}
	setCaller(contract, "SupplierMSP")
	return contract
}

func setCaller(contract *FoodTraceContract, mspID string) {
	role := mspToRole[mspID]
	contract.callerResolver = func(contractapi.TransactionContextInterface) (CallerIdentity, error) {
		return CallerIdentity{
			MSPID: mspID,
			ID:    "test-user@" + mspID,
			Role:  role,
		}, nil
	}
}

func requireNoError(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

func assertEqual[T comparable](t *testing.T, expected, actual T) {
	t.Helper()
	if expected != actual {
		t.Fatalf("expected %v, got %v", expected, actual)
	}
}

type testContext struct {
	stub *testStub
}

func (ctx *testContext) GetStub() shim.ChaincodeStubInterface {
	return ctx.stub
}

func (ctx *testContext) GetClientIdentity() cid.ClientIdentity {
	return nil
}

type testStub struct {
	shim.ChaincodeStubInterface
	state       map[string][]byte
	currentTime time.Time
	txNumber    int
}

func newTestStub() *testStub {
	return &testStub{
		state:       map[string][]byte{},
		currentTime: time.Date(2026, 11, 28, 9, 0, 0, 0, time.UTC),
	}
}

func (stub *testStub) nextTransaction() {
	stub.txNumber++
	stub.currentTime = stub.currentTime.Add(time.Minute)
}

func (stub *testStub) GetTxID() string {
	return fmt.Sprintf("tx-%04d", stub.txNumber)
}

func (stub *testStub) GetTxTimestamp() (*timestamppb.Timestamp, error) {
	return timestamppb.New(stub.currentTime), nil
}

func (stub *testStub) GetState(key string) ([]byte, error) {
	value, ok := stub.state[key]
	if !ok {
		return nil, nil
	}
	return append([]byte(nil), value...), nil
}

func (stub *testStub) PutState(key string, value []byte) error {
	stub.state[key] = append([]byte(nil), value...)
	return nil
}

func (stub *testStub) DelState(key string) error {
	delete(stub.state, key)
	return nil
}

func (stub *testStub) CreateCompositeKey(objectType string, attributes []string) (string, error) {
	for _, attribute := range attributes {
		if strings.ContainsRune(attribute, '\x00') {
			return "", fmt.Errorf("composite key segment contains NUL")
		}
	}
	if len(attributes) == 0 {
		return objectType + "\x00", nil
	}
	return objectType + "\x00" + strings.Join(attributes, "\x00") + "\x00", nil
}

func (stub *testStub) SplitCompositeKey(compositeKey string) (string, []string, error) {
	parts := strings.Split(compositeKey, "\x00")
	if len(parts) < 2 || parts[len(parts)-1] != "" {
		return "", nil, fmt.Errorf("invalid composite key")
	}
	objectType := parts[0]
	attributes := parts[1 : len(parts)-1]
	return objectType, attributes, nil
}

func (stub *testStub) GetStateByPartialCompositeKey(
	objectType string,
	attributes []string,
) (shim.StateQueryIteratorInterface, error) {
	prefix, err := stub.CreateCompositeKey(objectType, attributes)
	if err != nil {
		return nil, err
	}
	keys := make([]string, 0)
	for key := range stub.state {
		if strings.HasPrefix(key, prefix) {
			keys = append(keys, key)
		}
	}
	sort.Strings(keys)

	items := make([]*queryresult.KV, 0, len(keys))
	for _, key := range keys {
		items = append(items, &queryresult.KV{
			Key:   key,
			Value: append([]byte(nil), stub.state[key]...),
		})
	}
	return &testIterator{items: items}, nil
}

type testIterator struct {
	items []*queryresult.KV
	index int
}

func (iterator *testIterator) HasNext() bool {
	return iterator.index < len(iterator.items)
}

func (iterator *testIterator) Next() (*queryresult.KV, error) {
	if !iterator.HasNext() {
		return nil, fmt.Errorf("no more results")
	}
	item := iterator.items[iterator.index]
	iterator.index++
	return item, nil
}

func (iterator *testIterator) Close() error {
	return nil
}
