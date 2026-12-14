#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

CHANNEL_NAME=${CHANNEL_NAME:-foodtracechannel}
CHAINCODE_NAME=${CHAINCODE_NAME:-foodtrace}
RUN_ID=$(date '+%Y%m%d%H%M%S')
BATCH_ID="BATCH-${RUN_ID}-001"
PRODUCT_1="BEEF-${RUN_ID}-0001"
PRODUCT_2="BEEF-${RUN_ID}-0002"
CERT_HASH="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
PROCESS_HASH="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
TIMELINE_FILE="${ROOT_DIR}/artifacts/demo-timeline.json"

now() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

endorsement_args() {
  printf '%s\n' \
    --peerAddresses localhost:7051 \
    --tlsRootCertFiles "$(peer_tls_ca supplier)" \
    --peerAddresses localhost:9051 \
    --tlsRootCertFiles "$(peer_tls_ca processor)" \
    --peerAddresses localhost:10051 \
    --tlsRootCertFiles "$(peer_tls_ca logistics)" \
    --peerAddresses localhost:11051 \
    --tlsRootCertFiles "$(peer_tls_ca retailer)"
}

invoke_as() {
  local org=$1
  local payload=$2
  mapfile -t peer_args < <(endorsement_args)
  set_identity "$org" user
  peer chaincode invoke \
    -o "${ORDERER_ADDRESS}" \
    --ordererTLSHostnameOverride "${ORDERER_HOST}" \
    --tls \
    --cafile "${ORDERER_CA}" \
    -C "${CHANNEL_NAME}" \
    -n "${CHAINCODE_NAME}" \
    "${peer_args[@]}" \
    --waitForEvent \
    --waitForEventTimeout 60s \
    -c "${payload}"
}

query_as() {
  local org=$1
  local payload=$2
  set_identity "$org" user
  peer chaincode query \
    -C "${CHANNEL_NAME}" \
    -n "${CHAINCODE_NAME}" \
    -c "${payload}"
}

log() {
  printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"
}

log "Supplier creates batch ${BATCH_ID}"
invoke_as supplier "{\"Args\":[\"CreateBatch\",\"${BATCH_ID}\",\"Premium chilled beef\",\"Wagyu cross\",\"Inner Mongolia\",\"2026-11-01\",\"2\",\"box\",\"${CERT_HASH}\",\"-2\",\"4\",\"$(now)\"]}"

log "Processor receives and processes the batch"
invoke_as processor "{\"Args\":[\"ReceiveAtProcessor\",\"${BATCH_ID}\",\"Hohhot processing plant\",\"2.5\",\"60\",\"$(now)\"]}"
invoke_as processor "{\"Args\":[\"FinishProcessing\",\"${BATCH_ID}\",\"Portioned and vacuum packed\",\"Hohhot processing plant\",\"${PROCESS_HASH}\",\"$(now)\"]}"

log "Processor registers two individually traceable products"
invoke_as processor "{\"Args\":[\"RegisterProductItem\",\"${BATCH_ID}\",\"${PRODUCT_1}\",\"trace-token-${RUN_ID}-01\",\"$(now)\"]}"
invoke_as processor "{\"Args\":[\"RegisterProductItem\",\"${BATCH_ID}\",\"${PRODUCT_2}\",\"trace-token-${RUN_ID}-02\",\"$(now)\"]}"

log "Logistics starts cold-chain shipment"
invoke_as logistics "{\"Args\":[\"StartShipment\",\"${BATCH_ID}\",\"ColdChain Logistics\",\"蒙A12345\",\"Hohhot\",\"Beijing\",\"2.1\",\"55\",\"${CERT_HASH}\",\"$(now)\"]}"

log "Retailer receives and puts the batch on sale"
invoke_as retailer "{\"Args\":[\"ReceiveAtRetailer\",\"${BATCH_ID}\",\"Premium Food Hall\",\"Beijing flagship store\",\"3.2\",\"58\",\"$(now)\"]}"
invoke_as retailer "{\"Args\":[\"PutBatchOnSale\",\"${BATCH_ID}\",\"Premium Food Hall\",\"$(now)\"]}"

log "Retailer sells both products"
invoke_as retailer "{\"Args\":[\"SellProduct\",\"${PRODUCT_1}\",\"offline\",\"$(now)\"]}"
invoke_as retailer "{\"Args\":[\"SellProduct\",\"${PRODUCT_2}\",\"offline\",\"$(now)\"]}"

mkdir -p "${ROOT_DIR}/artifacts"
log "Saving consumer trace to ${TIMELINE_FILE}"
query_as supplier "{\"Args\":[\"GetProductTrace\",\"${PRODUCT_1}\"]}" | tee "${TIMELINE_FILE}"

EVENT_COUNT=$(jq '.events | length' "${TIMELINE_FILE}")
log "Trace has ${EVENT_COUNT} ordered events"
printf '\nDemo IDs:\n  batch=%s\n  product=%s\n' "${BATCH_ID}" "${PRODUCT_1}"
