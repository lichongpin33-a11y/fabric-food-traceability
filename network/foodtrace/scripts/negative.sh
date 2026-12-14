#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

CHANNEL_NAME=${CHANNEL_NAME:-foodtracechannel}
CHAINCODE_NAME=${CHAINCODE_NAME:-foodtrace}
RUN_ID=$(date '+%Y%m%d%H%M%S')
BATCH_ID="BATCH-NEG-${RUN_ID}-001"
CERT_HASH="cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

now() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

all_endorsement_args() {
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

two_endorsement_args() {
  printf '%s\n' \
    --peerAddresses localhost:7051 \
    --tlsRootCertFiles "$(peer_tls_ca supplier)" \
    --peerAddresses localhost:9051 \
    --tlsRootCertFiles "$(peer_tls_ca processor)"
}

payload="{\"Args\":[\"CreateBatch\",\"${BATCH_ID}\",\"Negative test beef\",\"Wagyu\",\"Inner Mongolia\",\"2026-11-01\",\"1\",\"box\",\"${CERT_HASH}\",\"-2\",\"4\",\"$(now)\"]}"

printf '\n[1/2] Testing wrong organization role...\n'
mapfile -t all_args < <(all_endorsement_args)
set_identity logistics user
if peer chaincode invoke \
  -o "${ORDERER_ADDRESS}" \
  --ordererTLSHostnameOverride "${ORDERER_HOST}" \
  --tls \
  --cafile "${ORDERER_CA}" \
  -C "${CHANNEL_NAME}" \
  -n "${CHAINCODE_NAME}" \
  "${all_args[@]}" \
  --waitForEvent \
  --waitForEventTimeout 30s \
  -c "${payload}" >/dev/null 2>&1; then
  echo "FAIL: logistics organization created a batch"
  exit 1
fi
echo "PASS: wrong organization role was rejected"

printf '\n[2/2] Testing 2-of-4 endorsement against 3-of-4 policy...\n'
mapfile -t two_args < <(two_endorsement_args)
set_identity supplier user
if peer chaincode invoke \
  -o "${ORDERER_ADDRESS}" \
  --ordererTLSHostnameOverride "${ORDERER_HOST}" \
  --tls \
  --cafile "${ORDERER_CA}" \
  -C "${CHANNEL_NAME}" \
  -n "${CHAINCODE_NAME}" \
  "${two_args[@]}" \
  --waitForEvent \
  --waitForEventTimeout 30s \
  -c "${payload}" >/dev/null 2>&1; then
  echo "FAIL: a transaction with only two endorsements was accepted"
  exit 1
fi

if peer chaincode query \
  -C "${CHANNEL_NAME}" \
  -n "${CHAINCODE_NAME}" \
  -c "{\"Args\":[\"GetBatch\",\"${BATCH_ID}\"]}" >/dev/null 2>&1; then
  echo "FAIL: insufficiently endorsed transaction changed the ledger"
  exit 1
fi
echo "PASS: insufficient endorsement was rejected and ledger state was unchanged"
