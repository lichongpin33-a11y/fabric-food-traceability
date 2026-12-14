#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

COMPOSE_FILE="${ROOT_DIR}/compose/docker-compose.yaml"
PACKAGE_DIR="${ROOT_DIR}/packages"
PACKAGE_FILE="${PACKAGE_DIR}/foodtrace_1.0.tar.gz"
CHANNEL_BLOCK="${ROOT_DIR}/channel-artifacts/${CHANNEL_NAME}.block"
CC_VERSION=${CC_VERSION:-1.3}
CC_SEQUENCE=${CC_SEQUENCE:-4}
ENDORSEMENT_POLICY="OutOf(3,'SupplierMSP.peer','ProcessorMSP.peer','LogisticsMSP.peer','RetailerMSP.peer')"
PEER_ORGS=(supplier processor logistics retailer)

log() {
  printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"
}

wait_for_node() {
  local container=$1
  for _ in $(seq 1 30); do
    if [[ $(docker inspect --format '{{.State.Running}}' "$container" 2>/dev/null || true) == "true" ]]; then
      return 0
    fi
    sleep 1
  done
  echo "Container ${container} did not become ready" >&2
  return 1
}

generate_artifacts() {
  mkdir -p "${ROOT_DIR}/organizations" "${ROOT_DIR}/channel-artifacts"

  if [[ ! -d "${ROOT_DIR}/organizations/peerOrganizations" ]]; then
    log "Generating organization certificates"
    cryptogen generate \
      --config="${ROOT_DIR}/config/crypto-config.yaml" \
      --output="${ROOT_DIR}/organizations"
  else
    log "Using existing organization certificates"
  fi

  log "Generating channel genesis block"
  FABRIC_CFG_PATH="${ROOT_DIR}/config" configtxgen \
    -profile FoodTraceChannel \
    -channelID "${CHANNEL_NAME}" \
    -outputBlock "${CHANNEL_BLOCK}"
}

up() {
  generate_artifacts

  log "Starting orderer and four peers"
  docker compose -p foodtrace -f "${COMPOSE_FILE}" up -d

  wait_for_node "orderer.foodtrace.com"
  for org in "${PEER_ORGS[@]}"; do
    local domain
    domain=$(org_domain "$org")
    wait_for_node "peer0.${domain}"
  done
  docker ps --filter label=service=hyperledger-fabric
}

orderer_has_channel() {
  local key
  key=$(orderer_admin_key)
  osnadmin channel list \
    -o localhost:7053 \
    --ca-file "${ORDERER_CA}" \
    --client-cert "${ORDERER_ADMIN_CERT}" \
    --client-key "${key}" 2>/dev/null |
    grep -q "${CHANNEL_NAME}"
}

create_channel() {
  local key
  key=$(orderer_admin_key)

  if orderer_has_channel; then
    log "Channel ${CHANNEL_NAME} already exists on orderer"
  else
    log "Joining orderer to ${CHANNEL_NAME}"
    osnadmin channel join \
      --channelID "${CHANNEL_NAME}" \
      --config-block "${CHANNEL_BLOCK}" \
      -o localhost:7053 \
      --ca-file "${ORDERER_CA}" \
      --client-cert "${ORDERER_ADMIN_CERT}" \
      --client-key "${key}"
  fi

  for org in "${PEER_ORGS[@]}"; do
    log "Joining ${org} peer to ${CHANNEL_NAME}"
    set_identity "$org" admin
    if peer channel list 2>/dev/null | grep -q "${CHANNEL_NAME}"; then
      echo "Peer already joined ${CHANNEL_NAME}"
    else
      peer channel join -b "${CHANNEL_BLOCK}"
    fi
  done
}

ensure_chaincode_image() {
  if docker image inspect foodtrace_ccaas_image:latest >/dev/null 2>&1; then
    return
  fi
  log "Building foodtrace CCAAS image"
  docker build -f "${CHAINCODE_SOURCE}/Dockerfile" -t foodtrace_ccaas_image:latest "${CHAINCODE_SOURCE}"
}

ensure_package_id() {
  mkdir -p "${PACKAGE_DIR}"
  if [[ ! -f "${PACKAGE_FILE}" ]]; then
    cp "${CHAINCODE_SOURCE}/dist/foodtrace_1.0.tar.gz" "${PACKAGE_FILE}"
  fi

  PACKAGE_ID=$(peer lifecycle chaincode calculatepackageid "${PACKAGE_FILE}")
  log "Chaincode package: ${PACKAGE_ID}"
}

install_on_all_orgs() {
  ensure_package_id
  for org in "${PEER_ORGS[@]}"; do
    set_identity "$org" admin
    log "Installing chaincode on ${org}"
    if ! peer lifecycle chaincode queryinstalled --output json |
      jq -e --arg id "${PACKAGE_ID}" '(.installed_chaincodes // [])[] | select(.package_id == $id)' >/dev/null; then
      peer lifecycle chaincode install "${PACKAGE_FILE}"
    else
      echo "Chaincode already installed on ${org}"
    fi
  done
}

approve_on_all_orgs() {
  for org in "${PEER_ORGS[@]}"; do
    set_identity "$org" admin
    if peer lifecycle chaincode queryapproved \
      --channelID "${CHANNEL_NAME}" \
      --name "${CHAINCODE_NAME}" \
      --sequence "${CC_SEQUENCE}" >/dev/null 2>&1; then
      echo "Chaincode definition already approved by ${org}"
      continue
    fi
    log "Approving chaincode definition for ${org}"
    peer lifecycle chaincode approveformyorg \
      -o "${ORDERER_ADDRESS}" \
      --ordererTLSHostnameOverride "${ORDERER_HOST}" \
      --tls \
      --cafile "${ORDERER_CA}" \
      --channelID "${CHANNEL_NAME}" \
      --name "${CHAINCODE_NAME}" \
      --version "${CC_VERSION}" \
      --package-id "${PACKAGE_ID}" \
      --sequence "${CC_SEQUENCE}" \
      --signature-policy "${ENDORSEMENT_POLICY}"
  done
}

commit_chaincode() {
  set_identity supplier admin
  log "Committing chaincode with 3-of-4 endorsement policy"
  peer lifecycle chaincode commit \
    -o "${ORDERER_ADDRESS}" \
    --ordererTLSHostnameOverride "${ORDERER_HOST}" \
    --tls \
    --cafile "${ORDERER_CA}" \
    --channelID "${CHANNEL_NAME}" \
    --name "${CHAINCODE_NAME}" \
    --peerAddresses localhost:7051 \
    --tlsRootCertFiles "$(peer_tls_ca supplier)" \
    --peerAddresses localhost:9051 \
    --tlsRootCertFiles "$(peer_tls_ca processor)" \
    --peerAddresses localhost:10051 \
    --tlsRootCertFiles "$(peer_tls_ca logistics)" \
    --peerAddresses localhost:11051 \
    --tlsRootCertFiles "$(peer_tls_ca retailer)" \
    --version "${CC_VERSION}" \
    --sequence "${CC_SEQUENCE}" \
    --signature-policy "${ENDORSEMENT_POLICY}"
}

start_ccaas_service() {
  local org=$1
  local name="peer0${org}_foodtrace_ccaas"
  if docker inspect "$name" >/dev/null 2>&1; then
    docker rm -f "$name" >/dev/null
  fi
  log "Starting CCAAS service ${name}"
  docker run --rm -d \
    --name "${name}" \
    --network foodtrace \
    -e CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999 \
    -e CHAINCODE_ID="${PACKAGE_ID}" \
    -e CORE_CHAINCODE_ID_NAME="${PACKAGE_ID}" \
    foodtrace_ccaas_image:latest >/dev/null
}

start_all_ccaas_services() {
  ensure_package_id
  for org in "${PEER_ORGS[@]}"; do
    start_ccaas_service "$org"
  done
}

deploy_chaincode() {
  ensure_chaincode_image
  install_on_all_orgs
  approve_on_all_orgs
  commit_chaincode
  start_all_ccaas_services

  sleep 2
  for org in "${PEER_ORGS[@]}"; do
    set_identity "$org" admin
    log "Committed definition on ${org}"
    peer lifecycle chaincode querycommitted \
      --channelID "${CHANNEL_NAME}" \
      --name "${CHAINCODE_NAME}"
  done
}

chaincode_definition_is_current() {
  set_identity supplier admin
  peer lifecycle chaincode querycommitted \
    --channelID "${CHANNEL_NAME}" \
    --name "${CHAINCODE_NAME}" 2>/dev/null |
    grep -q "Version: ${CC_VERSION}, Sequence: ${CC_SEQUENCE}"
}

status() {
  docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}' |
    awk 'NR == 1 || /foodtrace/'
  for org in "${PEER_ORGS[@]}"; do
    if [[ ! -f "$(peer_tls_ca "$org")" ]]; then
      continue
    fi
    local domain
    domain=$(org_domain "$org")
    if [[ $(docker inspect --format '{{.State.Running}}' "peer0.${domain}" 2>/dev/null || true) != "true" ]]; then
      printf '\n%s: STOPPED\n' "$org"
      continue
    fi
    set_identity "$org" admin
    printf '\n%s channels:\n' "$org"
    peer channel list || true
  done
}

down() {
  local names=(peer0supplier_foodtrace_ccaas peer0processor_foodtrace_ccaas peer0logistics_foodtrace_ccaas peer0retailer_foodtrace_ccaas)
  docker rm -f "${names[@]}" >/dev/null 2>&1 || true
  docker compose -p foodtrace -f "${COMPOSE_FILE}" down
}

reset() {
  down
  docker compose -p foodtrace -f "${COMPOSE_FILE}" down -v
  rm -rf "${ROOT_DIR}/organizations" "${ROOT_DIR}/channel-artifacts" "${PACKAGE_DIR}"
}

case "${1:-}" in
  up)
    up
    ;;
  channel)
    create_channel
    ;;
  deploy)
    deploy_chaincode
    ;;
  start)
    up
    create_channel
    if chaincode_definition_is_current; then
      ensure_chaincode_image
      start_all_ccaas_services
    else
      deploy_chaincode
    fi
    ;;
  demo)
    CHANNEL_NAME="${CHANNEL_NAME}" CHAINCODE_NAME="${CHAINCODE_NAME}" \
      "${SCRIPT_DIR}/demo.sh"
    ;;
  query)
    CHANNEL_NAME="${CHANNEL_NAME}" CHAINCODE_NAME="${CHAINCODE_NAME}" \
      "${SCRIPT_DIR}/query.sh" "${2:-}"
    ;;
  negative)
    CHANNEL_NAME="${CHANNEL_NAME}" CHAINCODE_NAME="${CHAINCODE_NAME}" \
      "${SCRIPT_DIR}/negative.sh"
    ;;
  status)
    status
    ;;
  down)
    down
    ;;
  reset)
    reset
    ;;
  *)
    echo "Usage: $0 {start|up|channel|deploy|demo|query|negative|status|down|reset}"
    exit 1
    ;;
esac
