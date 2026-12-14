import { NextFunction, Request, Response } from 'express';
import { accountFromToken } from '../auth/tokens';
import { forbidden, unauthorized } from '../errors';

export function authenticateRequest(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) {
    next(unauthorized('请求需要登录'));
    return;
  }
  req.account = accountFromToken(header.slice('Bearer '.length));
  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.account) {
      next(unauthorized('请求需要登录'));
      return;
    }
    if (!roles.includes(req.account.role)) {
      next(forbidden(`当前账号不能执行此操作，要求角色：${roles.join(', ')}`));
      return;
    }
    next();
  };
}
