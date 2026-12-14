import { z } from 'zod';

const hash = z.string().regex(/^[0-9a-fA-F]{64}$/, '必须是64位SHA-256十六进制');
const occurredAt = z.string().datetime({ offset: true }).optional();
const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/);

export const loginSchema = z.object({
  username: z.string().min(1).max(32),
  password: z.string().min(1).max(128),
});

export const createBatchSchema = z.object({
  batchId: id.optional(),
  productName: z.string().min(2).max(80),
  variety: z.string().min(1).max(80),
  origin: z.string().min(2).max(120),
  productionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.coerce.number().int().min(1).max(1_000_000),
  unit: z.string().min(1).max(16),
  certificateHash: hash,
  minSafeTempC: z.coerce.number().min(-30).max(50),
  maxSafeTempC: z.coerce.number().min(-30).max(50),
  occurredAt,
}).superRefine((value, context) => {
  if (value.minSafeTempC > value.maxSafeTempC) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['maxSafeTempC'],
      message: '最高安全温度不能低于最低安全温度',
    });
  }
});

export const environmentSchema = z.object({
  location: z.string().min(2).max(120),
  temperature: z.coerce.number().min(-30).max(50),
  humidity: z.coerce.number().min(0).max(100),
  occurredAt,
});

export const finishProcessingSchema = z.object({
  processingSummary: z.string().min(2).max(500),
  location: z.string().min(2).max(120),
  evidenceHash: hash,
  occurredAt,
});

export const createProductsSchema = z.object({
  count: z.coerce.number().int().min(1).max(20),
});

export const shipmentSchema = z.object({
  carrier: z.string().min(2).max(120),
  vehicleNo: z.string().min(2).max(120),
  originLocation: z.string().min(2).max(120),
  destinationLocation: z.string().min(2).max(120),
  temperature: z.coerce.number().min(-30).max(50),
  humidity: z.coerce.number().min(0).max(100),
  evidenceHash: z.union([hash, z.literal('')]).optional(),
  occurredAt,
});

export const retailerReceiptSchema = environmentSchema.extend({
  storeName: z.string().min(2).max(120),
});

export const onSaleSchema = z.object({
  storeName: z.string().min(2).max(120),
  occurredAt,
});

export const saleSchema = z.object({
  salesChannel: z.string().min(1).max(80),
  occurredAt,
});
