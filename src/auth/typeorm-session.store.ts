import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { LessThan, Repository } from 'typeorm';
import { Session } from './entities/session.entity.js';

const toRecord = (row: Session): SessionRecord => ({
  id: row.id,
  userId: row.userId,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
  lastActiveAt: row.lastActiveAt,
  // The store contract wants absent optional fields, never null.
  ...(row.mfa ? { mfa: row.mfa } : {}),
  ...(row.metadata
    ? { metadata: row.metadata as Record<string, unknown> }
    : {}),
});

/**
 * Keeps @nestjs/authentication's sessions in Postgres instead of memory, so
 * they survive restarts and work across instances. The rules each method
 * follows are on the `SessionStore` interface; `test/typeorm-session.store.e2e-spec.ts`
 * runs the package's contract tests against it.
 */
@Injectable()
export class TypeOrmSessionStore implements SessionStore {
  constructor(
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.sessions.findOneBy({ id });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Prune expired sessions on each sign-in so the table stays bounded.
    // `createdAt` is SessionService's clock, which the contract says to use.
    await this.sessions.delete({ expiresAt: LessThan(record.createdAt) });
    // A plain INSERT (save() would select first and could overwrite a row).
    await this.sessions.insert({
      id: record.id,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      mfa: record.mfa ?? null,
      metadata: record.metadata ?? null,
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // One conditional write: never revives a deleted session, only moves forward.
    await this.sessions
      .createQueryBuilder()
      .update()
      .set({ lastActiveAt })
      .where('id = :id AND "lastActiveAt" < :lastActiveAt', {
        id,
        lastActiveAt,
      })
      .execute();
  }

  async deleteSession(id: string): Promise<boolean> {
    const result = await this.sessions.delete({ id });
    return (result.affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.sessions.findBy({ userId });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessions.delete({ userId });
  }
}
