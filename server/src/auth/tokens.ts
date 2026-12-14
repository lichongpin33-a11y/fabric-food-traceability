import jwt, { JwtPayload } from 'jsonwebtoken';
import { config, OrgKey } from '../config';
import { DemoAccount, findDemoAccount } from './accounts';
import { unauthorized } from '../errors';

interface AccessTokenPayload extends JwtPayload {
  sub: string;
  org: OrgKey;
  role: string;
}

export function issueAccessToken(account: DemoAccount): string {
  return jwt.sign(
    {
      org: account.org,
      role: account.role,
      mspId: account.mspId,
    },
    config.jwtSecret,
    {
      subject: account.username,
      expiresIn: config.jwtExpiresIn,
      issuer: 'fabric-food-api',
      audience: 'fabric-food-web',
    },
  );
}

export function accountFromToken(token: string): DemoAccount {
  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwtSecret, {
      issuer: 'fabric-food-api',
      audience: 'fabric-food-web',
    });
  } catch {
    throw unauthorized('登录已过期或无效');
  }

  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
    throw unauthorized('登录令牌缺少用户信息');
  }
  const account = findDemoAccount(decoded.sub);
  if (!account) {
    throw unauthorized('用户不存在');
  }
  return account;
}
