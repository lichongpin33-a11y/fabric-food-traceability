import { Router } from 'express';
import { authenticateDemoUser, demoAccounts } from '../auth/accounts';
import { issueAccessToken } from '../auth/tokens';
import { unauthorized } from '../errors';
import { authenticateRequest } from '../middleware/auth';
import { loginSchema } from '../validation/schemas';

export const authRouter = Router();

authRouter.get('/demo-accounts', (_req, res) => {
  res.json({
    success: true,
    data: demoAccounts,
  });
});

authRouter.post('/login', (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const account = authenticateDemoUser(input.username, input.password);
    if (!account) {
      throw unauthorized('用户名或密码错误');
    }
    res.json({
      success: true,
      data: {
        token: issueAccessToken(account),
        account,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', authenticateRequest, (req, res) => {
  res.json({ success: true, data: req.account });
});
