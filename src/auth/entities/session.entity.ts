import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A signed-in browser. Rows are written only by `TypeOrmSessionStore` for
 * @nestjs/authentication's `SessionService`.
 *
 * `userId` has no foreign key on purpose: `SessionAuth.validate()` loads the
 * user on every request and ends the session when the user is gone.
 */
@Entity()
export class Session {
  /** SHA-256 of the cookie token; the token itself is never stored. */
  @PrimaryColumn('text')
  id: string;

  @Index()
  @Column('text')
  userId: string;

  @Column('timestamptz')
  createdAt: Date;

  @Index()
  @Column('timestamptz')
  expiresAt: Date;

  @Column('timestamptz')
  lastActiveAt: Date;

  @Column({ type: 'varchar', nullable: true })
  mfa: 'pending' | 'verified' | null;

  /** A `Record<string, unknown>`; typed `object` because TypeORM's insert types reject `unknown` values. */
  @Column({ type: 'jsonb', nullable: true })
  metadata: object | null;
}
