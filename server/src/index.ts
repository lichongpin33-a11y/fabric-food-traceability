import { createApp } from './app';
import { config } from './config';
import { FabricGatewayPool } from './fabric/gatewayPool';
import { FoodTraceService } from './services/foodTraceService';

const fabric = new FabricGatewayPool();
const service = new FoodTraceService(fabric);
const app = createApp(service);

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`Food trace API listening on http://0.0.0.0:${config.port}`);
  console.log(`Channel: ${config.channelName}`);
  console.log(`Chaincode: ${config.chaincodeName}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down`);
  server.close();
  await fabric.close();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
