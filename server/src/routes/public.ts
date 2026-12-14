import { Router } from 'express';
import QRCode from 'qrcode';
import { config } from '../config';
import { FoodTraceService } from '../services/foodTraceService';

export function publicTraceRouter(service: FoodTraceService): Router {
  const router = Router();

  router.get('/qr/:traceToken.svg', async (req, res, next) => {
    try {
      const traceToken = req.params.traceToken;
      await service.getPublicTrace(traceToken);
      const baseUrl = config.publicTraceBaseUrl.replace(/\/$/, '');
      const traceUrl = `${baseUrl}/trace/${encodeURIComponent(traceToken)}`;
      const svg = await QRCode.toString(traceUrl, {
        type: 'svg',
        errorCorrectionLevel: 'H',
        margin: 1,
        width: 720,
        color: {
          dark: '#15382c',
          light: '#ffffff',
        },
      });
      res
        .type('image/svg+xml')
        .set('Cache-Control', 'public, max-age=3600')
        .send(svg);
    } catch (error) {
      next(error);
    }
  });

  router.get('/trace/:traceToken', async (req, res, next) => {
    try {
      const trace = await service.getPublicTrace(req.params.traceToken);
      res.json({
        success: true,
        data: {
          product: {
            productId: trace.product.productId,
            batchId: trace.product.batchId,
            status: trace.product.status,
            soldAt: trace.product.soldAt,
            createdAt: trace.product.createdAt,
          },
          batch: {
            batchId: trace.batch.batchId,
            productName: trace.batch.productName,
            variety: trace.batch.variety,
            origin: trace.batch.origin,
            productionDate: trace.batch.productionDate,
            currentStatus: trace.batch.currentStatus,
            supplier: service.organizationName(trace.batch.supplierMsp),
            quantity: trace.batch.quantity,
            soldItemCount: trace.batch.soldItemCount,
            unit: trace.batch.unit,
            certificateHash: trace.batch.certificateHash,
            minSafeTempC: trace.batch.minSafeTempC,
            maxSafeTempC: trace.batch.maxSafeTempC,
            updatedAt: trace.batch.updatedAt,
            lastEventHash: trace.batch.lastEventHash,
          },
          events: trace.events.map((event) => ({
            stage: event.stage,
            action: event.action,
            organization: service.organizationName(event.actorMsp),
            occurredAt: event.occurredAt,
            recordedAt: event.recordedAt,
            location: event.location,
            temperatureC: event.temperatureC,
            humidityPercent: event.humidityPercent,
            environmentLogged: event.environmentLogged,
            evidenceHash: event.evidenceHash,
            currentState: event.currentState,
            eventHash: event.eventHash,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
