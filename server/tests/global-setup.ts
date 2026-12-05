import { execSync } from 'node:child_process';

/**
 * Applies committed migrations to the test database before the suite runs.
 * Refuses to run against anything that is not clearly the test database.
 */
export default function globalSetup(): void {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (process.env.NODE_ENV !== 'test' || !databaseUrl.includes('folio_test')) {
    throw new Error(
      'Refusing to run tests: NODE_ENV must be test and DATABASE_URL must point at folio_test.',
    );
  }

  execSync('npx prisma migrate deploy', {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
  });
}
