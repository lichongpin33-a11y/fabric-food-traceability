#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

CHANNEL_NAME=${CHANNEL_NAME:-foodtracechannel}
CHAINCODE_NAME=${CHAINCODE_NAME:-foodtrace}
TRACE_FILE="${ROOT_DIR}/artifacts/demo-timeline.json"

if [[ -n "${1:-}" ]]; then
  PRODUCT_ID=$1
elif [[ -f "${TRACE_FILE}" ]]; then
  PRODUCT_ID=$(jq -r '.product.productId' "${TRACE_FILE}")
else
  echo "No product ID was supplied and no previous demo trace exists." >&2
  exit 1
fi

set_identity supplier user
peer chaincode query \
  -C "${CHANNEL_NAME}" \
  -n "${CHAINCODE_NAME}" \
  -c "{\"Args\":[\"GetProductTrace\",\"${PRODUCT_ID}\"]}"
