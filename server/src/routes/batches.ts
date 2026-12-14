import { Router } from 'express';
import { requireRole } from '../middleware/auth';
import { FoodTraceService } from '../services/foodTraceService';
import {
  createBatchSchema,
  createProductsSchema,
  environmentSchema,
  finishProcessingSchema,
  onSaleSchema,
  retailerReceiptSchema,
  shipmentSchema,
} from '../validation/schemas';

export function batchesRouter(service: FoodTraceService): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      res.json({ success: true, data: await service.listBatches() });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:batchId', async (req, res, next) => {
    try {
      res.json({
        success: true,
        data: await service.getBatch(req.params.batchId),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:batchId/timeline', async (req, res, next) => {
    try {
      res.json({
        success: true,
        data: await service.getTimeline(req.params.batchId),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:batchId/products', async (req, res, next) => {
    try {
      res.json({
        success: true,
        data: await service.getProductsByBatch(req.params.batchId),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', requireRole('supplier'), async (req, res, next) => {
    try {
      const input = createBatchSchema.parse(req.body);
      res.status(201).json({
        success: true,
        data: await service.createBatch(req.account!, input),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/:batchId/receive-processor',
    requireRole('processor'),
    async (req, res, next) => {
      try {
        const input = environmentSchema.parse(req.body);
        res.json({
          success: true,
          data: await service.receiveAtProcessor(
            req.account!,
            req.params.batchId,
            input,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/:batchId/finish-processing',
    requireRole('processor'),
    async (req, res, next) => {
      try {
        const input = finishProcessingSchema.parse(req.body);
        res.json({
          success: true,
          data: await service.finishProcessing(
            req.account!,
            req.params.batchId,
            input,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/:batchId/products',
    requireRole('processor'),
    async (req, res, next) => {
      try {
        const input = createProductsSchema.parse(req.body);
        res.status(201).json({
          success: true,
          data: await service.createProducts(
            req.account!,
            req.params.batchId,
            input.count,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/:batchId/ship',
    requireRole('logistics'),
    async (req, res, next) => {
      try {
        const input = shipmentSchema.parse(req.body);
        res.json({
          success: true,
          data: await service.startShipment(
            req.account!,
            req.params.batchId,
            input,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/:batchId/receive-retailer',
    requireRole('retailer'),
    async (req, res, next) => {
      try {
        const input = retailerReceiptSchema.parse(req.body);
        res.json({
          success: true,
          data: await service.receiveAtRetailer(
            req.account!,
            req.params.batchId,
            input,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post('/:batchId/on-sale', requireRole('retailer'), async (req, res, next) => {
    try {
      const input = onSaleSchema.parse(req.body);
      res.json({
        success: true,
        data: await service.putBatchOnSale(
          req.account!,
          req.params.batchId,
          input.storeName,
          input.occurredAt,
        ),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
