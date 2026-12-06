import { existsSync } from 'node:fs';

/** Loads `.env` into process.env for e2e tests, as ConfigModule does for the app. */
export function loadTestEnv(): void {
  if (existsSync('.env')) process.loadEnvFile('.env');
}
