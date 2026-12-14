import 'dotenv/config';
import path from 'path';

export type OrgKey = 'supplier' | 'processor' | 'logistics' | 'retailer';

export interface OrgConfig {
  key: OrgKey;
  mspId: string;
  domain: string;
  peerEndpoint: string;
  peerHostAlias: string;
  userCertificate: string;
  displayName: string;
}

const networkDir = process.env.NETWORK_DIR || '/home/fabric/foodtrace-network';

export const config = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'foodtrace-local-development-secret',
  jwtExpiresIn: '8h' as const,
  channelName: process.env.CHANNEL_NAME || 'foodtracechannel',
  chaincodeName: process.env.CHAINCODE_NAME || 'foodtrace',
  networkDir,
  publicTraceBaseUrl: process.env.PUBLIC_TRACE_BASE_URL || 'http://localhost:3000',
  demoPassword: process.env.DEMO_PASSWORD || 'FoodTrace@2026',
};

export const orgs: Record<OrgKey, OrgConfig> = {
  supplier: {
    key: 'supplier',
    mspId: 'SupplierMSP',
    domain: 'supplier.foodtrace.com',
    peerEndpoint: 'localhost:7051',
    peerHostAlias: 'peer0.supplier.foodtrace.com',
    userCertificate: 'User1',
    displayName: '内蒙古草原牧业',
  },
  processor: {
    key: 'processor',
    mspId: 'ProcessorMSP',
    domain: 'processor.foodtrace.com',
    peerEndpoint: 'localhost:9051',
    peerHostAlias: 'peer0.processor.foodtrace.com',
    userCertificate: 'User1',
    displayName: '高端食品加工中心',
  },
  logistics: {
    key: 'logistics',
    mspId: 'LogisticsMSP',
    domain: 'logistics.foodtrace.com',
    peerEndpoint: 'localhost:10051',
    peerHostAlias: 'peer0.logistics.foodtrace.com',
    userCertificate: 'User1',
    displayName: '全程冷链物流',
  },
  retailer: {
    key: 'retailer',
    mspId: 'RetailerMSP',
    domain: 'retailer.foodtrace.com',
    peerEndpoint: 'localhost:11051',
    peerHostAlias: 'peer0.retailer.foodtrace.com',
    userCertificate: 'User1',
    displayName: '精品食品旗舰店',
  },
};

export function organizationCryptoPath(org: OrgConfig): string {
  return path.join(
    networkDir,
    'organizations',
    'peerOrganizations',
    org.domain,
  );
}
