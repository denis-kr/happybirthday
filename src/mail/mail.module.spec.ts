import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Resend } from 'resend';
import { RESEND_CLIENT } from './mail.constants.js';
import { MailModule } from './mail.module.js';
import { MailService } from './mail.service.js';

const configWith = (values: Record<string, string>) =>
  ConfigModule.forRoot({
    isGlobal: true,
    ignoreEnvFile: true,
    load: [() => values],
  });

describe('MailModule', () => {
  it('provides MailService backed by a Resend client', async () => {
    const module = await Test.createTestingModule({
      imports: [
        configWith({ RESEND_API_KEY: 're_test_key', MAIL_FROM: 'a@b.com' }),
        MailModule,
      ],
    }).compile();

    expect(module.get(MailService)).toBeInstanceOf(MailService);
    expect(module.get(RESEND_CLIENT)).toBeInstanceOf(Resend);
  });

  it('fails to start without RESEND_API_KEY', async () => {
    const original = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
      await expect(
        Test.createTestingModule({
          imports: [configWith({ MAIL_FROM: 'a@b.com' }), MailModule],
        }).compile(),
      ).rejects.toThrow(/RESEND_API_KEY/);
    } finally {
      if (original !== undefined) process.env.RESEND_API_KEY = original;
    }
  });
});
