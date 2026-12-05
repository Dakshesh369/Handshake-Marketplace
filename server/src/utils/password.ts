import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;
let dummyHashPromise: Promise<string> | undefined;

function getDummyHash(): Promise<string> {
  dummyHashPromise ??= bcrypt.hash('handshake-invalid-login-placeholder', BCRYPT_ROUNDS);
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifies a candidate password. When no hash is provided (unknown email),
 * a dummy bcrypt comparison is performed to reduce account-enumeration timing signals.
 */
export async function verifyPassword(password: string, hash: string | undefined): Promise<boolean> {
  const target = hash ?? (await getDummyHash());
  const matches = await bcrypt.compare(password, target);
  return Boolean(hash) && matches;
}
