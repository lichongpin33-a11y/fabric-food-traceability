package main

import (
	"log"
	"os"
	"strconv"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

type serverConfig struct {
	CCID    string
	Address string
}

func main() {
	chaincode, err := contractapi.NewChaincode(&FoodTraceContract{})
	if err != nil {
		log.Panicf("create food trace chaincode: %s", err)
	}

	server := &shim.ChaincodeServer{
		CCID:     os.Getenv("CHAINCODE_ID"),
		Address:  os.Getenv("CHAINCODE_SERVER_ADDRESS"),
		CC:       chaincode,
		TLSProps: tlsProperties(),
	}
	if err := server.Start(); err != nil {
		log.Panicf("start food trace chaincode: %s", err)
	}
}

func tlsProperties() shim.TLSProperties {
	tlsDisabled := parseBool(os.Getenv("CHAINCODE_TLS_DISABLED"), true)
	if tlsDisabled {
		return shim.TLSProperties{Disabled: true}
	}

	key, err := os.ReadFile(os.Getenv("CHAINCODE_TLS_KEY"))
	if err != nil {
		log.Panicf("read chaincode TLS key: %s", err)
	}
	cert, err := os.ReadFile(os.Getenv("CHAINCODE_TLS_CERT"))
	if err != nil {
		log.Panicf("read chaincode TLS certificate: %s", err)
	}

	var clientCA []byte
	if path := os.Getenv("CHAINCODE_CLIENT_CA_CERT"); path != "" {
		clientCA, err = os.ReadFile(path)
		if err != nil {
			log.Panicf("read chaincode client CA: %s", err)
		}
	}
	return shim.TLSProperties{
		Disabled:      false,
		Key:           key,
		Cert:          cert,
		ClientCACerts: clientCA,
	}
}

func parseBool(value string, fallback bool) bool {
	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return fallback
	}
	return parsed
}
