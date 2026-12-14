import { DemoAccount } from '../auth/accounts';

declare global {
  namespace Express {
    interface Request {
      account?: DemoAccount;
    }
  }
}

export {};
