package main

import (
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

var mspToRole = map[string]string{
	"SupplierMSP":  RoleSupplier,
	"ProcessorMSP": RoleProcessor,
	"LogisticsMSP": RoleLogistics,
	"RetailerMSP":  RoleRetailer,
}

type CallerIdentity struct {
	MSPID string
	ID    string
	Role  string
}

type callerResolver func(contractapi.TransactionContextInterface) (CallerIdentity, error)

func resolveCertificateCaller(
	ctx contractapi.TransactionContextInterface,
) (CallerIdentity, error) {
	clientIdentity := ctx.GetClientIdentity()
	if clientIdentity == nil {
		return CallerIdentity{}, fmt.Errorf("client identity is unavailable")
	}

	mspID, err := clientIdentity.GetMSPID()
	if err != nil {
		return CallerIdentity{}, fmt.Errorf("get caller MSP: %w", err)
	}
	role, ok := mspToRole[mspID]
	if !ok {
		return CallerIdentity{}, fmt.Errorf("MSP %s is not a food-chain participant", mspID)
	}

	clientID, err := clientIdentity.GetID()
	if err != nil {
		return CallerIdentity{}, fmt.Errorf("get caller identity: %w", err)
	}
	return CallerIdentity{MSPID: mspID, ID: clientID, Role: role}, nil
}

func (c *FoodTraceContract) caller(
	ctx contractapi.TransactionContextInterface,
) (CallerIdentity, error) {
	resolver := c.callerResolver
	if resolver == nil {
		resolver = resolveCertificateCaller
	}
	return resolver(ctx)
}

func (c *FoodTraceContract) requireRole(
	ctx contractapi.TransactionContextInterface,
	expectedRole string,
) (CallerIdentity, error) {
	caller, err := c.caller(ctx)
	if err != nil {
		return CallerIdentity{}, err
	}
	if caller.Role != expectedRole {
		return CallerIdentity{}, fmt.Errorf(
			"caller role %s is not allowed; expected %s",
			caller.Role,
			expectedRole,
		)
	}
	return caller, nil
}
