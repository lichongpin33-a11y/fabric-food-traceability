#!/usr/bin/env bash
set -euo pipefail

API_BASE=${API_BASE:-http://localhost:3000}
DEMO_PASSWORD=${DEMO_PASSWORD:-FoodTrace@2026}
ARTIFACT_PATH=${ARTIFACT_PATH:-/home/fabric/foodtrace-network/artifacts/http-e2e.json}
TIMESTAMP=$(date -u +%Y%m%d%H%M%S)
BATCH_ID="BATCH-HTTP-${TIMESTAMP}-${RANDOM}"
HASH_A=$(printf 'a%.0s' {1..64})
HASH_B=$(printf 'b%.0s' {1..64})
HASH_C=$(printf 'c%.0s' {1..64})

require_tools() {
  for command_name in curl jq; do
    if ! command -v "${command_name}" >/dev/null 2>&1; then
      echo "Missing required command: ${command_name}" >&2
      exit 1
    fi
  done
}

request() {
  local method=$1
  local path=$2
  local token=${3:-}
  local payload=${4:-}
  local args=(-sS --fail-with-body -X "${method}")

  if [[ -n "${token}" ]]; then
    args+=(-H "Authorization: Bearer ${token}")
  fi
  if [[ -n "${payload}" ]]; then
    args+=(-H "Content-Type: application/json" --data-binary "${payload}")
  fi
  curl "${args[@]}" "${API_BASE}${path}"
}

login() {
  local username=$1
  local payload token
  payload=$(jq -n \
    --arg username "${username}" \
    --arg password "${DEMO_PASSWORD}" \
    '{username: $username, password: $password}')
  token=$(request POST /api/auth/login "" "${payload}" | jq -er '.data.token')
  printf '%s' "${token}"
}

expect_json() {
  local json=$1
  local expression=$2
  jq -e "${expression}" >/dev/null <<<"${json}"
}

expect_status() {
  local method=$1
  local path=$2
  local expected=$3
  local token=${4:-}
  local payload=${5:-}
  local status
  local args=(-sS -o /tmp/foodtrace-api-negative.json -w '%{http_code}' -X "${method}")

  if [[ -n "${token}" ]]; then
    args+=(-H "Authorization: Bearer ${token}")
  fi
  if [[ -n "${payload}" ]]; then
    args+=(-H "Content-Type: application/json" --data-binary "${payload}")
  fi
  status=$(curl "${args[@]}" "${API_BASE}${path}")
  if [[ "${status}" != "${expected}" ]]; then
    echo "Expected HTTP ${expected} for ${method} ${path}, got ${status}" >&2
    cat /tmp/foodtrace-api-negative.json >&2
    exit 1
  fi
}

require_tools

echo "[1/10] Checking API health and authentication"
health=$(request GET /health)
expect_json "${health}" '.success == true and .data.status == "ok"'
expect_status GET /api/batches 401

SUPPLIER_TOKEN=$(login supplier)
PROCESSOR_TOKEN=$(login processor)
LOGISTICS_TOKEN=$(login logistics)
RETAILER_TOKEN=$(login retailer)

me=$(request GET /api/auth/me "${SUPPLIER_TOKEN}")
expect_json "${me}" '
  .data.username == "supplier"
  and .data.mspId == "SupplierMSP"
  and .data.role == "supplier"
'

echo "[2/10] Verifying 1.3 collection queries and role isolation"
batches_before=$(request GET /api/batches "${SUPPLIER_TOKEN}")
products_before=$(request GET /api/products "${SUPPLIER_TOKEN}")
expect_json "${batches_before}" '.success == true and (.data | type == "array")'
expect_json "${products_before}" '.success == true and (.data | type == "array")'

create_payload=$(jq -n \
  --arg batchId "${BATCH_ID}" \
  --arg certificateHash "${HASH_A}" \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{
    batchId: $batchId,
    productName: "高端和牛",
    variety: "A5西冷",
    origin: "内蒙古锡林郭勒",
    productionDate: "2026-11-28",
    quantity: 2,
    unit: "盒",
    certificateHash: $certificateHash,
    minSafeTempC: -2,
    maxSafeTempC: 4,
    occurredAt: $occurredAt
  }')
expect_status POST /api/batches 403 "${PROCESSOR_TOKEN}" "${create_payload}"

echo "[3/10] Supplier creates batch ${BATCH_ID}"
created=$(request POST /api/batches "${SUPPLIER_TOKEN}" "${create_payload}")
jq -e --arg batch "${BATCH_ID}" '
  .success == true
  and .data.batchId == $batch
  and .data.currentStatus == "CREATED"
  and .data.supplierMsp == "SupplierMSP"
' >/dev/null <<<"${created}"

echo "[4/10] Processor receives and processes the batch"
processor_receipt=$(request POST "/api/batches/${BATCH_ID}/receive-processor" "${PROCESSOR_TOKEN}" "$(jq -n \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{location:"呼和浩特加工中心",temperature:2.3,humidity:62,occurredAt:$occurredAt}')")
expect_json "${processor_receipt}" '.data.currentStatus == "AT_PROCESSOR"'

processed=$(request POST "/api/batches/${BATCH_ID}/finish-processing" "${PROCESSOR_TOKEN}" "$(jq -n \
  --arg evidenceHash "${HASH_B}" \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{processingSummary:"分切、真空包装并贴标",location:"呼和浩特加工中心",evidenceHash:$evidenceHash,occurredAt:$occurredAt}')")
expect_json "${processed}" '.data.currentStatus == "PROCESSED"'

echo "[5/10] Processor creates two uniquely traceable items"
products_created=$(request POST "/api/batches/${BATCH_ID}/products" "${PROCESSOR_TOKEN}" '{"count":2}')
expect_json "${products_created}" '.data.products | length == 2'
expect_json "${products_created}" '.data.traceUrls | length == 2'
expect_json "${products_created}" '
  [.data.products[].traceToken] | unique | length == 2
'
PRODUCT_1=$(jq -er '.data.products[0].productId' <<<"${products_created}")
PRODUCT_2=$(jq -er '.data.products[1].productId' <<<"${products_created}")
TRACE_TOKEN_1=$(jq -er '.data.products[0].traceToken' <<<"${products_created}")
TRACE_TOKEN_2=$(jq -er '.data.products[1].traceToken' <<<"${products_created}")

echo "[6/10] Logistics records cold-chain shipment"
shipment=$(request POST "/api/batches/${BATCH_ID}/ship" "${LOGISTICS_TOKEN}" "$(jq -n \
  --arg evidenceHash "${HASH_C}" \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{
    carrier:"全程冷链物流",
    vehicleNo:"蒙A-2026",
    originLocation:"呼和浩特",
    destinationLocation:"北京",
    temperature:2.4,
    humidity:58,
    evidenceHash:$evidenceHash,
    occurredAt:$occurredAt
  }')")
expect_json "${shipment}" '.data.currentStatus == "IN_TRANSIT"'

echo "[7/10] Retailer receives and puts the batch on sale"
retail_receipt=$(request POST "/api/batches/${BATCH_ID}/receive-retailer" "${RETAILER_TOKEN}" "$(jq -n \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{
    storeName:"精品食品旗舰店",
    location:"北京朝阳",
    temperature:3.1,
    humidity:55,
    occurredAt:$occurredAt
  }')")
expect_json "${retail_receipt}" '.data.currentStatus == "AT_RETAILER"'

on_sale=$(request POST "/api/batches/${BATCH_ID}/on-sale" "${RETAILER_TOKEN}" "$(jq -n \
  --arg occurredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{storeName:"精品食品旗舰店",occurredAt:$occurredAt}')")
expect_json "${on_sale}" '.data.currentStatus == "ON_SALE"'

echo "[8/10] Retailer sells both products"
sale_1=$(request POST "/api/products/${PRODUCT_1}/sell" "${RETAILER_TOKEN}" \
  '{"salesChannel":"线下旗舰店"}')
sale_2=$(request POST "/api/products/${PRODUCT_2}/sell" "${RETAILER_TOKEN}" \
  '{"salesChannel":"线下旗舰店"}')
expect_json "${sale_1}" '.data.product.status == "SOLD"'
expect_json "${sale_2}" '.data.product.status == "SOLD"'

echo "[9/10] Verifying final state and complete event history"
final_batch=$(request GET "/api/batches/${BATCH_ID}" "${SUPPLIER_TOKEN}")
timeline=$(request GET "/api/batches/${BATCH_ID}/timeline" "${SUPPLIER_TOKEN}")
products_final=$(request GET "/api/batches/${BATCH_ID}/products" "${SUPPLIER_TOKEN}")
expect_json "${final_batch}" '
  .data.currentStatus == "SOLD"
  and .data.soldItemCount == 2
  and .data.quantity == 2
'
expect_json "${timeline}" '
  .data | length == 11
  and ([.[].stage] | index("CREATE_BATCH") != null)
  and ([.[].stage] | index("REGISTER_PRODUCT") != null)
  and ([.[].stage] | index("SHIP") != null)
  and ([.[].stage] | index("ARRIVE_RETAIL") != null)
  and ([.[].stage] | index("BATCH_SOLD") != null)
'
expect_json "${products_final}" '
  .data | length == 2
  and all(.[]; .status == "SOLD")
'

echo "[10/10] Verifying consumer trace and sensitive-field redaction"
public_trace=$(request GET "/api/public/trace/${TRACE_TOKEN_1}")
expect_json "${public_trace}" '
  (.data.events | length) == 11
  and .data.batch.currentStatus == "SOLD"
  and .data.product.status == "SOLD"
  and all(.data.events[]; (has("actorId") | not) and (has("txId") | not))
'

mkdir -p "$(dirname "${ARTIFACT_PATH}")"
jq -n \
  --arg generatedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --arg batchId "${BATCH_ID}" \
  --arg product1 "${PRODUCT_1}" \
  --arg product2 "${PRODUCT_2}" \
  --arg traceToken1 "${TRACE_TOKEN_1}" \
  --arg traceToken2 "${TRACE_TOKEN_2}" \
  --argjson created "${created}" \
  --argjson productsCreated "${products_created}" \
  --argjson finalBatch "${final_batch}" \
  --argjson timeline "${timeline}" \
  --argjson publicTrace "${public_trace}" \
  '{
    generatedAt: $generatedAt,
    batchId: $batchId,
    productIds: [$product1, $product2],
    traceTokens: [$traceToken1, $traceToken2],
    created: $created.data,
    productsCreated: $productsCreated.data,
    finalBatch: $finalBatch.data,
    timeline: $timeline.data,
    publicTrace: $publicTrace.data,
    assertions: {
      authentication: true,
      roleIsolation: true,
      collectionQueries: true,
      completeBusinessFlow: true,
      finalBatchSold: true,
      publicRedaction: true
    }
  }' >"${ARTIFACT_PATH}"

echo
echo "PASS: HTTP API completed the four-organization food traceability flow."
echo "Batch: ${BATCH_ID}"
echo "Products: ${PRODUCT_1}, ${PRODUCT_2}"
echo "Trace token: ${TRACE_TOKEN_1}"
echo "Artifact: ${ARTIFACT_PATH}"
