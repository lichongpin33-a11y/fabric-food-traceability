import * as grpc from '@grpc/grpc-js';
import {
  connect,
  Contract,
  Gateway,
  hash,
  Identity,
  Signer,
  signers,
} from '@hyperledger/fabric-gateway';
import crypto from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { config, OrgConfig, orgs, organizationCryptoPath } from '../config';
import { ApiError } from '../errors';

interface OrganizationConnection {
  client: grpc.Client;
  gateway: Gateway;
  contract: Contract;
}

export class FabricGatewayPool {
  private readonly connections = new Map<string, OrganizationConnection>();

  async submit(
    orgKey: string,
    functionName: string,
    ...args: string[]
  ): Promise<unknown> {
    const contract = await this.contractFor(orgKey);
    try {
      const result = await contract.submitTransaction(functionName, ...args);
      return decodeResult(result);
    } catch (error) {
      throw fabricError(functionName, error);
    }
  }

  async evaluate(
    orgKey: string,
    functionName: string,
    ...args: string[]
  ): Promise<unknown> {
    const contract = await this.contractFor(orgKey);
    try {
      const result = await contract.evaluateTransaction(functionName, ...args);
      return decodeResult(result);
    } catch (error) {
      throw fabricError(functionName, error);
    }
  }

  async close(): Promise<void> {
    for (const connection of this.connections.values()) {
      connection.gateway.close();
      connection.client.close();
    }
    this.connections.clear();
  }

  private async contractFor(orgKey: string): Promise<Contract> {
    const cached = this.connections.get(orgKey);
    if (cached) {
      return cached.contract;
    }
    const org = orgs[orgKey as keyof typeof orgs];
    if (!org) {
      throw new ApiError(400, 'UNKNOWN_ORG', `未知组织：${orgKey}`);
    }

    const client = await newGrpcConnection(org);
    const gateway = connect({
      client,
      identity: await newIdentity(org),
      signer: await newSigner(org),
      hash: hash.sha256,
      evaluateOptions: () => ({ deadline: Date.now() + 10_000 }),
      endorseOptions: () => ({ deadline: Date.now() + 30_000 }),
      submitOptions: () => ({ deadline: Date.now() + 30_000 }),
      commitStatusOptions: () => ({ deadline: Date.now() + 90_000 }),
    });
    const contract = gateway
      .getNetwork(config.channelName)
      .getContract(config.chaincodeName);

    this.connections.set(orgKey, { client, gateway, contract });
    return contract;
  }
}

async function newGrpcConnection(org: OrgConfig): Promise<grpc.Client> {
  const cryptoPath = organizationCryptoPath(org);
  const tlsCertPath = path.join(
    cryptoPath,
    'peers',
    org.peerHostAlias,
    'tls',
    'ca.crt',
  );
  const tlsRootCert = await fs.readFile(tlsCertPath);
  const credentials = grpc.credentials.createSsl(tlsRootCert);
  return new grpc.Client(org.peerEndpoint, credentials, {
    'grpc.ssl_target_name_override': org.peerHostAlias,
  });
}

async function newIdentity(org: OrgConfig): Promise<Identity> {
  const certPath = path.join(
    organizationCryptoPath(org),
    'users',
    `${org.userCertificate}@${org.domain}`,
    'msp',
    'signcerts',
  );
  const certificate = await readFirstFile(certPath);
  return { mspId: org.mspId, credentials: certificate };
}

async function newSigner(org: OrgConfig): Promise<Signer> {
  const keyPath = path.join(
    organizationCryptoPath(org),
    'users',
    `${org.userCertificate}@${org.domain}`,
    'msp',
    'keystore',
  );
  const key = await readFirstFile(keyPath);
  return signers.newPrivateKeySigner(crypto.createPrivateKey(key));
}

async function readFirstFile(directory: string): Promise<Buffer> {
  const files = await fs.readdir(directory);
  if (files.length === 0) {
    throw new Error(`目录中没有证书或私钥文件：${directory}`);
  }
  return fs.readFile(path.join(directory, files[0]));
}

function decodeResult(result: Uint8Array): unknown {
  if (result.length === 0) {
    return undefined;
  }
  const text = new TextDecoder().decode(result);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fabricError(functionName: string, error: unknown): ApiError {
  const message = error instanceof Error ? error.message : String(error);
  const clientError =
    /not found|does not exist|invalid|not allowed|expected|already|outside|exceeds|not available/i.test(
      message,
    );
  return new ApiError(
    clientError ? 400 : 502,
    clientError ? 'CHAINCODE_REJECTED' : 'FABRIC_ERROR',
    `链码 ${functionName} 调用失败：${message}`,
  );
}
