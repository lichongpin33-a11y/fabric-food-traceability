import crypto from 'crypto';
import { DemoAccount } from '../auth/accounts';
import { config, orgs } from '../config';
import { badRequest, notFound } from '../errors';
import { FabricGatewayPool } from '../fabric/gatewayPool';
import { FoodBatch, ProductItem, ProductTrace } from '../types/domain';

export interface CreateBatchRequest {
  batchId?: string;
  productName: string;
  variety: string;
  origin: string;
  productionDate: string;
  quantity: number;
  unit: string;
  certificateHash: string;
  minSafeTempC: number;
  maxSafeTempC: number;
  occurredAt?: string;
}

export interface ProductCreationResult {
  products: ProductItem[];
  traceUrls: Array<{ productId: string; traceToken: string; url: string }>;
}

export class FoodTraceService {
  constructor(private readonly fabric: FabricGatewayPool) {}

  listBatches(): Promise<FoodBatch[]> {
    return this.evaluateArray<FoodBatch>('supplier', 'GetAllBatches');
  }

  getBatch(batchId: string): Promise<FoodBatch> {
    return this.evaluateObject<FoodBatch>('supplier', 'GetBatch', batchId);
  }

  getTimeline(batchId: string): Promise<unknown[]> {
    return this.evaluateArray<unknown>('supplier', 'GetBatchTimeline', batchId);
  }

  listProducts(): Promise<ProductItem[]> {
    return this.evaluateArray<ProductItem>('supplier', 'GetAllProducts');
  }

  getProduct(productId: string): Promise<ProductItem> {
    return this.evaluateObject<ProductItem>('supplier', 'GetProduct', productId);
  }

  getProductsByBatch(batchId: string): Promise<ProductItem[]> {
    return this.evaluateArray<ProductItem>(
      'supplier',
      'GetProductsByBatch',
      batchId,
    );
  }

  async getPublicTrace(traceToken: string): Promise<ProductTrace> {
    try {
      return await this.evaluateObject<ProductTrace>(
        'supplier',
        'GetProductTraceByToken',
        traceToken,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('trace token is not registered')) {
        throw error;
      }
      // Compatibility fallback for items created before chaincode 1.3 added token indexes.
      const products = await this.listProducts();
      const matched = products.find((item) => item.traceToken === traceToken);
      if (!matched) {
        throw notFound('未找到对应的溯源凭证');
      }
      return this.evaluateObject<ProductTrace>(
        'supplier',
        'GetProductTrace',
        matched.productId,
      );
    }
  }

  createBatch(
    account: DemoAccount,
    input: CreateBatchRequest,
  ): Promise<FoodBatch> {
    const batchId =
      input.batchId ||
      `BATCH-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return this.submitObject<FoodBatch>(
      account,
      'CreateBatch',
      batchId,
      input.productName,
      input.variety,
      input.origin,
      input.productionDate,
      String(input.quantity),
      input.unit,
      input.certificateHash,
      String(input.minSafeTempC),
      String(input.maxSafeTempC),
      input.occurredAt || nowRfc3339(),
    );
  }

  receiveAtProcessor(
    account: DemoAccount,
    batchId: string,
    body: {
      location: string;
      temperature: number;
      humidity: number;
      occurredAt?: string;
    },
  ): Promise<FoodBatch> {
    return this.submitObject<FoodBatch>(
      account,
      'ReceiveAtProcessor',
      batchId,
      body.location,
      String(body.temperature),
      String(body.humidity),
      body.occurredAt || nowRfc3339(),
    );
  }

  finishProcessing(
    account: DemoAccount,
    batchId: string,
    body: {
      processingSummary: string;
      location: string;
      evidenceHash: string;
      occurredAt?: string;
    },
  ): Promise<FoodBatch> {
    return this.submitObject<FoodBatch>(
      account,
      'FinishProcessing',
      batchId,
      body.processingSummary,
      body.location,
      body.evidenceHash,
      body.occurredAt || nowRfc3339(),
    );
  }

  async createProducts(
    account: DemoAccount,
    batchId: string,
    count: number,
  ): Promise<ProductCreationResult> {
    const current = await this.getProductsByBatch(batchId);
    const products: ProductItem[] = [];
    const traceUrls: ProductCreationResult['traceUrls'] = [];

    for (let index = 0; index < count; index += 1) {
      const sequence = current.length + index + 1;
      const productId = `${batchId}-P${String(sequence).padStart(4, '0')}`;
      const traceToken = crypto.randomBytes(24).toString('base64url');
      const product = await this.submitObject<ProductItem>(
        account,
        'RegisterProductItem',
        batchId,
        productId,
        traceToken,
        nowRfc3339(),
      );
      products.push(product);
      traceUrls.push({
        productId,
        traceToken,
        url: `${config.publicTraceBaseUrl}/trace/${traceToken}`,
      });
    }
    return { products, traceUrls };
  }

  startShipment(
    account: DemoAccount,
    batchId: string,
    body: {
      carrier: string;
      vehicleNo: string;
      originLocation: string;
      destinationLocation: string;
      temperature: number;
      humidity: number;
      evidenceHash?: string;
      occurredAt?: string;
    },
  ): Promise<FoodBatch> {
    return this.submitObject<FoodBatch>(
      account,
      'StartShipment',
      batchId,
      body.carrier,
      body.vehicleNo,
      body.originLocation,
      body.destinationLocation,
      String(body.temperature),
      String(body.humidity),
      body.evidenceHash || '',
      body.occurredAt || nowRfc3339(),
    );
  }

  receiveAtRetailer(
    account: DemoAccount,
    batchId: string,
    body: {
      storeName: string;
      location: string;
      temperature: number;
      humidity: number;
      occurredAt?: string;
    },
  ): Promise<FoodBatch> {
    return this.submitObject<FoodBatch>(
      account,
      'ReceiveAtRetailer',
      batchId,
      body.storeName,
      body.location,
      String(body.temperature),
      String(body.humidity),
      body.occurredAt || nowRfc3339(),
    );
  }

  putBatchOnSale(
    account: DemoAccount,
    batchId: string,
    storeName: string,
    occurredAt?: string,
  ): Promise<FoodBatch> {
    return this.submitObject<FoodBatch>(
      account,
      'PutBatchOnSale',
      batchId,
      storeName,
      occurredAt || nowRfc3339(),
    );
  }

  sellProduct(
    account: DemoAccount,
    productId: string,
    salesChannel: string,
    occurredAt?: string,
  ): Promise<unknown> {
    return this.fabric.submit(
      account.org,
      'SellProduct',
      productId,
      salesChannel,
      occurredAt || nowRfc3339(),
    );
  }

  organizationName(mspId: string): string {
    return (
      Object.values(orgs).find((org) => org.mspId === mspId)?.displayName ||
      mspId
    );
  }

  private async submitObject<T>(
    account: DemoAccount,
    functionName: string,
    ...args: string[]
  ): Promise<T> {
    const result = await this.fabric.submit(account.org, functionName, ...args);
    if (!result || typeof result !== 'object') {
      throw badRequest(`链码 ${functionName} 未返回有效对象`);
    }
    return result as T;
  }

  private async evaluateObject<T>(
    org: string,
    functionName: string,
    ...args: string[]
  ): Promise<T> {
    const result = await this.fabric.evaluate(org, functionName, ...args);
    if (!result || typeof result !== 'object') {
      throw notFound(`链码 ${functionName} 未返回结果`);
    }
    return result as T;
  }

  private async evaluateArray<T>(
    org: string,
    functionName: string,
    ...args: string[]
  ): Promise<T[]> {
    const result = await this.fabric.evaluate(org, functionName, ...args);
    if (!Array.isArray(result)) {
      throw badRequest(`链码 ${functionName} 未返回数组`);
    }
    return result as T[];
  }
}

function nowRfc3339(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
