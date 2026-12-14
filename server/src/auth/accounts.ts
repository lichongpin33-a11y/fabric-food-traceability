import crypto from 'crypto';
import { config, OrgKey, orgs } from '../config';

export interface DemoAccount {
  username: string;
  org: OrgKey;
  role: string;
  displayName: string;
  mspId: string;
}

const usernameToOrg: Record<string, OrgKey> = {
  supplier: 'supplier',
  processor: 'processor',
  logistics: 'logistics',
  retailer: 'retailer',
};

export const demoAccounts: DemoAccount[] = (
  Object.keys(usernameToOrg) as Array<keyof typeof usernameToOrg>
).map((username) => {
  const org = orgs[usernameToOrg[username]];
  return {
    username,
    org: org.key,
    role: username,
    displayName: org.displayName,
    mspId: org.mspId,
  };
});

function passwordDigest(username: string, password: string): Buffer {
  return crypto.scryptSync(password, `foodtrace-demo:${username}`, 32);
}

export function authenticateDemoUser(
  username: string,
  password: string,
): DemoAccount | undefined {
  const account = demoAccounts.find((item) => item.username === username);
  if (!account) {
    return undefined;
  }
  const expected = passwordDigest(username, config.demoPassword);
  const actual = passwordDigest(username, password);
  return crypto.timingSafeEqual(expected, actual) ? account : undefined;
}

export function findDemoAccount(username: string): DemoAccount | undefined {
  return demoAccounts.find((item) => item.username === username);
}
