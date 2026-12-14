package main

import "fmt"

var allowedBatchTransitions = map[string]string{
	BatchCreated:     BatchAtProcessor,
	BatchAtProcessor: BatchProcessed,
	BatchProcessed:   BatchInTransit,
	BatchInTransit:   BatchAtRetailer,
	BatchAtRetailer:  BatchOnSale,
	BatchOnSale:      BatchSold,
}

func requireBatchState(batch *FoodBatch, expected string) error {
	if batch.CurrentStatus != expected {
		return fmt.Errorf(
			"batch %s is in state %s; expected %s",
			batch.BatchID,
			batch.CurrentStatus,
			expected,
		)
	}
	return nil
}

func transitionBatch(
	batch *FoodBatch,
	expectedPrevious string,
	next string,
	nextOwnerMSP string,
) error {
	if err := requireBatchState(batch, expectedPrevious); err != nil {
		return err
	}
	if allowedBatchTransitions[expectedPrevious] != next {
		return fmt.Errorf(
			"illegal transition from %s to %s",
			expectedPrevious,
			next,
		)
	}
	batch.CurrentStatus = next
	batch.CurrentOwnerMSP = nextOwnerMSP
	return nil
}
