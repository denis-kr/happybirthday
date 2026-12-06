import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource } from 'typeorm';
import { Session } from '../src/auth/entities/session.entity.js';
import { TypeOrmSessionStore } from '../src/auth/typeorm-session.store.js';
import { loadTestEnv } from './test-env.js';

// Runs @nestjs/authentication's store contract (incl. the concurrency cases)
// against the real Postgres, in a throwaway schema so app data is untouched.
const SCHEMA = 'session_store_contract_test';

loadTestEnv();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  schema: SCHEMA,
  entities: [Session],
});

beforeAll(async () => {
  await dataSource.initialize();
  await dataSource.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
  await dataSource.query(`CREATE SCHEMA "${SCHEMA}"`);
  await dataSource.synchronize();
});

afterAll(async () => {
  await dataSource.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
  await dataSource.destroy();
});

const cases = authenticationStoreContract(
  async () => {
    await dataSource.getRepository(Session).clear();
    const storage = new AuthenticationStorage();
    const store = new TypeOrmSessionStore(
      dataSource.getRepository(Session),
      storage,
    );
    return { sessions: store };
  },
  { contracts: ['sessions'], concurrent: true },
);

describe('TypeOrmSessionStore contract', () => {
  for (const testCase of cases) {
    it(testCase.name, () => testCase.run());
  }
});
