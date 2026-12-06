import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { MailService } from '../mail/mail.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { MagicLink } from './entities/magic-link.entity.js';

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly mailer: MailService,
    private readonly config: ConfigService,
    private readonly users: UsersService,
    @InjectRepository(MagicLink)
    private readonly magicLinks: Repository<MagicLink>,
  ) {}

  async sendMagicLink(email: string): Promise<void> {
    const token = randomBytes(32).toString('base64url'); // goes in the link
    const tokenHash = hashToken(token); // goes in the DB

    // One valid link per email: replaces any earlier link for this address.
    await this.magicLinks.upsert(
      {
        email,
        tokenHash,
        expiresAt: new Date(Date.now() + MAGIC_LINK_TTL_MS),
      },
      ['email'],
    );

    const link = new URL(
      '/sign-in/magic',
      this.config.getOrThrow<string>('APP_URL'),
    );
    link.searchParams.set('token', token);
    await this.mailer.sendMagicLink(email, link.toString());
  }

  /**
   * Consumes a magic-link token and returns the email it was issued to.
   * Find and delete happen in one statement, so a token can only be used once
   * even if two requests race. Unknown, expired and already-used tokens all
   * get the same error.
   */
  async verifyMagicLink(token: string): Promise<string> {
    const result = await this.magicLinks
      .createQueryBuilder()
      .delete()
      .where('"tokenHash" = :tokenHash', { tokenHash: hashToken(token) })
      .andWhere('"expiresAt" > now()')
      .returning(['email'])
      .execute();

    const row = (result.raw as { email: string }[])[0];
    if (!row) throw new UnauthorizedException('Invalid or expired link');
    return row.email;
  }

  /**
   * Consumes the token and returns the user it signs in. There is no separate
   * registration: the first sign-in for an email creates its user, without a name.
   */
  async signInWithMagicLink(token: string): Promise<User> {
    const email = await this.verifyMagicLink(token);
    return this.users.findOrCreateByEmail(email);
  }
}
