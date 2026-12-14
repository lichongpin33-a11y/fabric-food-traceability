import { Router } from 'express';
import { requireRole } from '../middleware/auth';
import { FoodTraceService } from '../services/foodTraceService';
import { saleSchema } from '../validation/schemas';

export function productsRouter(service: FoodTraceService): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      res.json({ success: true, data: await service.listProducts() });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:productId', async (req, res, next) => {
    try {
      res.json({
        success: true,
        data: await service.getProduct(req.params.productId),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/:productId/sell',
    requireRole('retailer'),
    async (req, res, next) => {
      try {
        const input = saleSchema.parse(req.body);
        res.json({
          success: true,
          data: await service.sellProduct(
            req.account!,
            req.params.productId,
            input.salesChannel,
            input.occurredAt,
          ),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
