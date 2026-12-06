import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { MailService } from '../mail/mail.service.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { MagicLink } from './entities/magic-link.entity.js';

const APP_URL = 'https://app.example.com';

describe('AuthService', () => {
  let service: AuthService;
  const mailer = { sendMagicLink: vi.fn() };
  const config = { getOrThrow: vi.fn() };
  const users = { findOrCreateByEmail: vi.fn() };
  const deleteQuery = {
    delete: vi.fn(),
    where: vi.fn(),
    andWhere: vi.fn(),
    returning: vi.fn(),
    execute: vi.fn(),
  };
  const magicLinks = { upsert: vi.fn(), createQueryBuilder: vi.fn() };

  const tokenFrom = (link: string) =>
    new URL(link).searchParams.get('token') as string;

  beforeEach(async () => {
    vi.resetAllMocks();
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'APP_URL') return APP_URL;
      throw new Error(`Unexpected config key ${key}`);
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: MailService, useValue: mailer },
        { provide: ConfigService, useValue: config },
        { provide: UsersService, useValue: users },
        { provide: getRepositoryToken(MagicLink), useValue: magicLinks },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendMagicLink', () => {
    beforeEach(() => {
      magicLinks.upsert.mockResolvedValue(undefined);
    });

    it('stores the sha256 hash of the mailed token, replacing any previous link for the email', async () => {
      mailer.sendMagicLink.mockResolvedValue(undefined);

      await service.sendMagicLink('jane@example.com');

      const [, link] = mailer.sendMagicLink.mock.calls[0] as [string, string];
      const expectedHash = createHash('sha256')
        .update(tokenFrom(link))
        .digest('hex');
      expect(magicLinks.upsert).toHaveBeenCalledTimes(1);
      expect(magicLinks.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'jane@example.com',
          tokenHash: expectedHash,
        }),
        ['email'],
      );
    });

    it('expires the link 15 minutes from now', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-06T12:00:00Z') });
      try {
        mailer.sendMagicLink.mockResolvedValue(undefined);

        await service.sendMagicLink('jane@example.com');

        const [row] = magicLinks.upsert.mock.calls[0] as [MagicLink];
        expect(row.expiresAt).toEqual(new Date('2026-12-06T12:15:00Z'));
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not send the email if storing the link fails', async () => {
      magicLinks.upsert.mockRejectedValue(new Error('db down'));

      await expect(service.sendMagicLink('jane@example.com')).rejects.toThrow(
        'db down',
      );
      expect(mailer.sendMagicLink).not.toHaveBeenCalled();
    });

    it('mails a sign-in link with a random token to the address', async () => {
      mailer.sendMagicLink.mockResolvedValue(undefined);

      await service.sendMagicLink('jane@example.com');

      expect(mailer.sendMagicLink).toHaveBeenCalledTimes(1);
      const [to, link] = mailer.sendMagicLink.mock.calls[0] as [string, string];
      expect(to).toBe('jane@example.com');
      const url = new URL(link);
      expect(url.origin + url.pathname).toBe(`${APP_URL}/sign-in/magic`);
      expect(url.searchParams.get('token')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it('uses a different token each time', async () => {
      mailer.sendMagicLink.mockResolvedValue(undefined);

      await service.sendMagicLink('jane@example.com');
      await service.sendMagicLink('jane@example.com');

      const [first, second] = mailer.sendMagicLink.mock.calls.map(([, link]) =>
        new URL(link as string).searchParams.get('token'),
      );
      expect(first).not.toBe(second);
    });

    it('propagates mailer failures', async () => {
      mailer.sendMagicLink.mockRejectedValue(
        new ServiceUnavailableException('Could not send email'),
      );

      await expect(
        service.sendMagicLink('jane@example.com'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('verifyMagicLink', () => {
    const token = 'a'.repeat(43);
    const tokenHash = createHash('sha256').update(token).digest('hex');

    beforeEach(() => {
      magicLinks.createQueryBuilder.mockReturnValue(deleteQuery);
      deleteQuery.delete.mockReturnValue(deleteQuery);
      deleteQuery.where.mockReturnValue(deleteQuery);
      deleteQuery.andWhere.mockReturnValue(deleteQuery);
      deleteQuery.returning.mockReturnValue(deleteQuery);
    });

    it('deletes the unexpired link matching the token hash and returns its email', async () => {
      deleteQuery.execute.mockResolvedValue({
        raw: [{ email: 'jane@example.com' }],
        affected: 1,
      });

      await expect(service.verifyMagicLink(token)).resolves.toBe(
        'jane@example.com',
      );

      expect(deleteQuery.delete).toHaveBeenCalledTimes(1);
      expect(deleteQuery.where).toHaveBeenCalledWith(expect.any(String), {
        tokenHash,
      });
      expect(deleteQuery.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('"expiresAt" > now()'),
      );
      expect(deleteQuery.returning).toHaveBeenCalledWith(['email']);
    });

    it('throws UnauthorizedException when no unexpired link matches', async () => {
      deleteQuery.execute.mockResolvedValue({ raw: [], affected: 0 });

      await expect(service.verifyMagicLink(token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('propagates database errors', async () => {
      deleteQuery.execute.mockRejectedValue(new Error('db down'));

      await expect(service.verifyMagicLink(token)).rejects.toThrow('db down');
    });
  });

  describe('signInWithMagicLink', () => {
    const token = 'a'.repeat(43);

    beforeEach(() => {
      magicLinks.createQueryBuilder.mockReturnValue(deleteQuery);
      deleteQuery.delete.mockReturnValue(deleteQuery);
      deleteQuery.where.mockReturnValue(deleteQuery);
      deleteQuery.andWhere.mockReturnValue(deleteQuery);
      deleteQuery.returning.mockReturnValue(deleteQuery);
    });

    it('returns the found-or-created user for the verified email', async () => {
      const user = { id: 'u1', email: 'jane@example.com', name: null };
      deleteQuery.execute.mockResolvedValue({
        raw: [{ email: 'jane@example.com' }],
        affected: 1,
      });
      users.findOrCreateByEmail.mockResolvedValue(user);

      await expect(service.signInWithMagicLink(token)).resolves.toBe(user);
      expect(users.findOrCreateByEmail).toHaveBeenCalledWith(
        'jane@example.com',
      );
    });

    it('does not touch users when the token is invalid', async () => {
      deleteQuery.execute.mockResolvedValue({ raw: [], affected: 0 });

      await expect(service.signInWithMagicLink(token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(users.findOrCreateByEmail).not.toHaveBeenCalled();
    });
  });
});
