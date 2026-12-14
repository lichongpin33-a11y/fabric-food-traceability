import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { FoodTraceService } from './services/foodTraceService';

function createTestService() {
  const fabric = {
    submit: vi.fn(),
    evaluate: vi.fn(),
    close: vi.fn(),
    contractFor: vi.fn(),
  } as any;
  return new FoodTraceService(fabric);
}

describe('authentication API', () => {
  it('rejects an invalid password', async () => {
    const response = await request(createApp(createTestService()))
      .post('/api/auth/login')
      .send({ username: 'supplier', password: 'wrong' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('returns a JWT for a valid demo account', async () => {
    const response = await request(createApp(createTestService()))
      .post('/api/auth/login')
      .send({ username: 'supplier', password: 'FoodTrace@2026' });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.account.mspId).toBe('SupplierMSP');
  });
});

describe('role authorization', () => {
  it('prevents a processor from creating a batch', async () => {
    const app = createApp(createTestService());
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'processor', password: 'FoodTrace@2026' });
    const token = login.body.data.token as string;

    const response = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(403);
  });
});

describe('web interface and QR route', () => {
  it('serves the enterprise login interface', async () => {
    const response = await request(createApp(createTestService())).get('/login');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('高端食品可信溯源');
  });

  it('serves the consumer trace application shell', async () => {
    const response = await request(createApp(createTestService())).get(
      '/trace/example-token',
    );

    expect(response.status).toBe(200);
    expect(response.text).toContain('/app.js');
  });

  it('renders a QR code for an existing product token', async () => {
    const service = createTestService();
    vi.spyOn(service, 'getPublicTrace').mockResolvedValue({
      product: {},
      batch: {},
      events: [],
    } as any);

    const response = await request(createApp(service)).get(
      '/api/public/qr/example-token.svg',
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('image/svg+xml');
    expect(Buffer.from(response.body).toString('utf8')).toContain('<svg');
  });

  it('falls back to product scan when legacy product lacks token index', async () => {
    const evaluate = vi.fn(async (_org: string, fn: string, arg?: string) => {
      if (fn === 'GetProductTraceByToken') {
        throw new Error('trace token is not registered');
      }
      if (fn === 'GetAllProducts') {
        return [{ productId: 'BATCH-OLD-P0001', traceToken: 'legacy-token-01' }];
      }
      if (fn === 'GetProductTrace' && arg === 'BATCH-OLD-P0001') {
        return {
          product: { productId: 'BATCH-OLD-P0001', batchId: 'BATCH-OLD', status: 'AVAILABLE' },
          batch: { batchId: 'BATCH-OLD', productName: '老批次和牛', supplierMsp: 'SupplierMSP' },
          events: [],
        };
      }
      throw new Error(`Unexpected call: ${fn}`);
    });
    const service = new FoodTraceService({ evaluate, submit: vi.fn(), close: vi.fn(), contractFor: vi.fn() } as any);

    const response = await request(createApp(service)).get(
      '/api/public/qr/legacy-token-01.svg',
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('image/svg+xml');
    expect(Buffer.from(response.body).toString('utf8')).toContain('<svg');
  });
});
