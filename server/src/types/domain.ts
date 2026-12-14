export type BatchStatus =
  | 'CREATED'
  | 'AT_PROCESSOR'
  | 'PROCESSED'
  | 'IN_TRANSIT'
  | 'AT_RETAILER'
  | 'ON_SALE'
  | 'SOLD';

export interface FoodBatch {
  docType: string;
  batchId: string;
  productName: string;
  variety: string;
  origin: string;
  supplierMsp: string;
  productionDate: string;
  quantity: number;
  soldItemCount: number;
  unit: string;
  certificateHash: string;
  minSafeTempC: number;
  maxSafeTempC: number;
  currentStatus: BatchStatus;
  currentOwnerMsp: string;
  createdAt: string;
  updatedAt: string;
  lastEventHash: string;
}

export interface ProductItem {
  docType: string;
  productId: string;
  batchId: string;
  traceToken: string;
  status: 'AVAILABLE' | 'SOLD';
  createdAt: string;
  soldAt: string;
  soldByMsp: string;
}

export interface TraceEvent {
  eventId: string;
  batchId: string;
  productId: string;
  stage: string;
  action: string;
  actorMsp: string;
  actorRole: string;
  actorId: string;
  occurredAt: string;
  recordedAt: string;
  location: string;
  temperatureC: number;
  humidityPercent: number;
  environmentLogged: boolean;
  evidenceHash: string;
  previousState: string;
  currentState: string;
  previousEventHash: string;
  txId: string;
  eventHash: string;
}

export interface ProductTrace {
  product: ProductItem;
  batch: FoodBatch;
  events: TraceEvent[];
}
