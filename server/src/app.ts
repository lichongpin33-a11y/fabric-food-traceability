import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { demoAccounts } from './auth/accounts';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { authenticateRequest } from './middleware/auth';
import { authRouter } from './routes/auth';
import { batchesRouter } from './routes/batches';
import { productsRouter } from './routes/products';
import { publicTraceRouter } from './routes/public';
import { FoodTraceService } from './services/foodTraceService';

export function createApp(service: FoodTraceService) {
  const app = express();
  const publicDirectory = path.join(__dirname, '..', 'public');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('combined'));

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        demoAccounts: demoAccounts.map((account) => account.username),
      },
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/batches', authenticateRequest, batchesRouter(service));
  app.use('/api/products', authenticateRequest, productsRouter(service));
  app.use('/api/public', publicTraceRouter(service));

  app.use(express.static(publicDirectory, { index: false }));
  app.get(['/', '/login', '/verify', '/trace/:traceToken'], (_req, res) => {
    res.sendFile(path.join(publicDirectory, 'index.html'));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
