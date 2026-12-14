#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
FABRIC_BIN=${FABRIC_BIN:-/home/fabric/fabric-samples/bin}
FABRIC_CLI_CFG=${FABRIC_CLI_CFG:-/home/fabric/fabric-samples/config}
CHAINCODE_SOURCE=${CHAINCODE_SOURCE:-/home/fabric/fabric-samples/foodtrace}

export PATH="${FABRIC_BIN}:${PATH}"
export FABRIC_CFG_PATH="${FABRIC_CLI_CFG}"

CHANNEL_NAME=${CHANNEL_NAME:-foodtracechannel}
CHAINCODE_NAME=${CHAINCODE_NAME:-foodtrace}
ORDERER_ADDRESS=${ORDERER_ADDRESS:-localhost:7050}
ORDERER_HOST=${ORDERER_HOST:-orderer.foodtrace.com}

ORDERER_CA="${ROOT_DIR}/organizations/ordererOrganizations/foodtrace.com/tlsca/tlsca.foodtrace.com-cert.pem"
ORDERER_ADMIN_CERT="${ROOT_DIR}/organizations/ordererOrganizations/foodtrace.com/orderers/orderer.foodtrace.com/tls/server.crt"
ORDERER_ADMIN_KEY="${ROOT_DIR}/organizations/ordererOrganizations/foodtrace.com/orderers/orderer.foodtrace.com/tls/server.key"

org_msp_id() {
  case "$1" in
    supplier) echo "SupplierMSP" ;;
    processor) echo "ProcessorMSP" ;;
    logistics) echo "LogisticsMSP" ;;
    retailer) echo "RetailerMSP" ;;
    *) return 1 ;;
  esac
}

org_port() {
  case "$1" in
    supplier) echo "7051" ;;
    processor) echo "9051" ;;
    logistics) echo "10051" ;;
    retailer) echo "11051" ;;
    *) return 1 ;;
  esac
}

org_domain() {
  case "$1" in
    supplier) echo "supplier.foodtrace.com" ;;
    processor) echo "processor.foodtrace.com" ;;
    logistics) echo "logistics.foodtrace.com" ;;
    retailer) echo "retailer.foodtrace.com" ;;
    *) return 1 ;;
  esac
}

peer_tls_ca() {
  local org=$1
  local domain
  domain=$(org_domain "$org")
  echo "${ROOT_DIR}/organizations/peerOrganizations/${domain}/tlsca/tlsca.${domain}-cert.pem"
}

set_identity() {
  local org=$1
  local identity=${2:-admin}
  local msp_id domain port user_name

  msp_id=$(org_msp_id "$org")
  domain=$(org_domain "$org")
  port=$(org_port "$org")

  case "$identity" in
    admin) user_name="Admin@${domain}" ;;
    user) user_name="User1@${domain}" ;;
    *) echo "Unknown identity: $identity" >&2; return 1 ;;
  esac

  export CORE_PEER_TLS_ENABLED=true
  export CORE_PEER_ADDRESS="localhost:${port}"
  export CORE_PEER_LOCALMSPID="${msp_id}"
  export CORE_PEER_TLS_ROOTCERT_FILE="$(peer_tls_ca "$org")"
  export CORE_PEER_MSPCONFIGPATH="${ROOT_DIR}/organizations/peerOrganizations/${domain}/users/${user_name}/msp"
}

orderer_admin_key() {
  echo "${ORDERER_ADMIN_KEY}"
}
