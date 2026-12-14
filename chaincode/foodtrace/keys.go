package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
)

const (
	batchNamespace         = "batch"
	productNamespace       = "product"
	eventNamespace         = "event"
	productBatchNamespace  = "productBatch"
	batchProductNamespace  = "batchProduct"
	batchSupplierNamespace = "batchSupplier"
	tokenProductNamespace  = "tokenProduct"
)

func createBatchKey(stub shim.ChaincodeStubInterface, batchID string) (string, error) {
	return stub.CreateCompositeKey(batchNamespace, []string{batchID})
}

func createProductKey(stub shim.ChaincodeStubInterface, productID string) (string, error) {
	return stub.CreateCompositeKey(productNamespace, []string{productID})
}

func createEventKey(
	stub shim.ChaincodeStubInterface,
	batchID string,
	recordedAt time.Time,
	eventID string,
) (string, error) {
	return stub.CreateCompositeKey(eventNamespace, []string{
		batchID,
		fmt.Sprintf("%020d", recordedAt.UnixNano()),
		eventID,
	})
}

func createProductBatchKey(
	stub shim.ChaincodeStubInterface,
	productID string,
	batchID string,
) (string, error) {
	return stub.CreateCompositeKey(productBatchNamespace, []string{productID, batchID})
}

func createBatchProductKey(
	stub shim.ChaincodeStubInterface,
	batchID string,
	productID string,
) (string, error) {
	return stub.CreateCompositeKey(batchProductNamespace, []string{batchID, productID})
}

func createBatchSupplierKey(
	stub shim.ChaincodeStubInterface,
	supplierMSP string,
	batchID string,
) (string, error) {
	return stub.CreateCompositeKey(batchSupplierNamespace, []string{supplierMSP, batchID})
}

func createTokenProductKey(
	stub shim.ChaincodeStubInterface,
	traceToken string,
) (string, error) {
	return stub.CreateCompositeKey(tokenProductNamespace, []string{traceToken})
}

func readBatch(
	ctx contractContext,
	batchID string,
) (*FoodBatch, error) {
	key, err := createBatchKey(ctx.GetStub(), batchID)
	if err != nil {
		return nil, err
	}
	value, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, fmt.Errorf("read batch %s: %w", batchID, err)
	}
	if len(value) == 0 {
		return nil, fmt.Errorf("batch %s does not exist", batchID)
	}

	var batch FoodBatch
	if err := json.Unmarshal(value, &batch); err != nil {
		return nil, fmt.Errorf("decode batch %s: %w", batchID, err)
	}
	return &batch, nil
}

func readProduct(
	ctx contractContext,
	productID string,
) (*ProductItem, error) {
	key, err := createProductKey(ctx.GetStub(), productID)
	if err != nil {
		return nil, err
	}
	value, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, fmt.Errorf("read product %s: %w", productID, err)
	}
	if len(value) == 0 {
		return nil, fmt.Errorf("product %s does not exist", productID)
	}

	var product ProductItem
	if err := json.Unmarshal(value, &product); err != nil {
		return nil, fmt.Errorf("decode product %s: %w", productID, err)
	}
	return &product, nil
}

func putBatch(ctx contractContext, batch *FoodBatch) error {
	key, err := createBatchKey(ctx.GetStub(), batch.BatchID)
	if err != nil {
		return err
	}
	value, err := json.Marshal(batch)
	if err != nil {
		return fmt.Errorf("encode batch %s: %w", batch.BatchID, err)
	}
	return ctx.GetStub().PutState(key, value)
}

func putProduct(ctx contractContext, product *ProductItem) error {
	key, err := createProductKey(ctx.GetStub(), product.ProductID)
	if err != nil {
		return err
	}
	value, err := json.Marshal(product)
	if err != nil {
		return fmt.Errorf("encode product %s: %w", product.ProductID, err)
	}
	return ctx.GetStub().PutState(key, value)
}

func listEvents(
	ctx contractContext,
	batchID string,
) ([]TraceEvent, error) {
	iterator, err := ctx.GetStub().GetStateByPartialCompositeKey(
		eventNamespace,
		[]string{batchID},
	)
	if err != nil {
		return nil, fmt.Errorf("query events for batch %s: %w", batchID, err)
	}
	defer iterator.Close()

	events := make([]TraceEvent, 0)
	for iterator.HasNext() {
		item, err := iterator.Next()
		if err != nil {
			return nil, err
		}
		var event TraceEvent
		if err := json.Unmarshal(item.Value, &event); err != nil {
			return nil, fmt.Errorf("decode event %s: %w", item.Key, err)
		}
		events = append(events, event)
	}
	return events, nil
}

func listProductsByBatch(
	ctx contractContext,
	batchID string,
) ([]ProductItem, error) {
	iterator, err := ctx.GetStub().GetStateByPartialCompositeKey(
		batchProductNamespace,
		[]string{batchID},
	)
	if err != nil {
		return nil, fmt.Errorf("query products for batch %s: %w", batchID, err)
	}
	defer iterator.Close()

	products := make([]ProductItem, 0)
	for iterator.HasNext() {
		item, err := iterator.Next()
		if err != nil {
			return nil, err
		}
		_, attributes, err := ctx.GetStub().SplitCompositeKey(item.Key)
		if err != nil {
			return nil, fmt.Errorf("decode product index %s: %w", item.Key, err)
		}
		if len(attributes) != 2 {
			return nil, fmt.Errorf("invalid product index %s", item.Key)
		}
		product, err := readProduct(ctx, attributes[1])
		if err != nil {
			return nil, err
		}
		products = append(products, *product)
	}
	return products, nil
}

func listBatchesBySupplier(
	ctx contractContext,
	supplierMSP string,
) ([]FoodBatch, error) {
	iterator, err := ctx.GetStub().GetStateByPartialCompositeKey(
		batchSupplierNamespace,
		[]string{supplierMSP},
	)
	if err != nil {
		return nil, fmt.Errorf("query batches for supplier %s: %w", supplierMSP, err)
	}
	defer iterator.Close()

	batches := make([]FoodBatch, 0)
	for iterator.HasNext() {
		item, err := iterator.Next()
		if err != nil {
			return nil, err
		}
		_, attributes, err := ctx.GetStub().SplitCompositeKey(item.Key)
		if err != nil {
			return nil, fmt.Errorf("decode supplier index %s: %w", item.Key, err)
		}
		if len(attributes) != 2 {
			return nil, fmt.Errorf("invalid supplier index %s", item.Key)
		}
		batch, err := readBatch(ctx, attributes[1])
		if err != nil {
			return nil, err
		}
		batches = append(batches, *batch)
	}
	return batches, nil
}

func listAllBatches(
	ctx contractContext,
) ([]FoodBatch, error) {
	iterator, err := ctx.GetStub().GetStateByPartialCompositeKey(
		batchNamespace,
		[]string{},
	)
	if err != nil {
		return nil, fmt.Errorf("query all batches: %w", err)
	}
	defer iterator.Close()

	batches := make([]FoodBatch, 0)
	for iterator.HasNext() {
		item, err := iterator.Next()
		if err != nil {
			return nil, err
		}
		var batch FoodBatch
		if err := json.Unmarshal(item.Value, &batch); err != nil {
			return nil, fmt.Errorf("decode batch %s: %w", item.Key, err)
		}
		batches = append(batches, batch)
	}
	return batches, nil
}

func listAllProducts(
	ctx contractContext,
) ([]ProductItem, error) {
	iterator, err := ctx.GetStub().GetStateByPartialCompositeKey(
		productNamespace,
		[]string{},
	)
	if err != nil {
		return nil, fmt.Errorf("query all products: %w", err)
	}
	defer iterator.Close()

	products := make([]ProductItem, 0)
	for iterator.HasNext() {
		item, err := iterator.Next()
		if err != nil {
			return nil, err
		}
		var product ProductItem
		if err := json.Unmarshal(item.Value, &product); err != nil {
			return nil, fmt.Errorf("decode product %s: %w", item.Key, err)
		}
		products = append(products, product)
	}
	return products, nil
}
