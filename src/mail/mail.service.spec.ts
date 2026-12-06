import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { RESEND_CLIENT } from './mail.constants.js';
import { MailService } from './mail.service.js';

const FROM = 'Happy Birthday <noreply@example.com>';
const TO = 'alice@example.com';
const LINK = 'https://app.example.com/sign-in/magic?token=abc123';

describe('MailService', () => {
  let service: MailService;
  const resend = { emails: { send: vi.fn() } };
  const config = { getOrThrow: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'MAIL_FROM') return FROM;
      throw new Error(`Unexpected config key ${key}`);
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        { provide: RESEND_CLIENT, useValue: resend },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<MailService>(MailService);
  });

  describe('sendMagicLink', () => {
    it('sends the link to the recipient from the configured sender', async () => {
      resend.emails.send.mockResolvedValue({ data: { id: 'email-id' }, error: null });

      await service.sendMagicLink(TO, LINK);

      expect(resend.emails.send).toHaveBeenCalledTimes(1);
      const [payload] = resend.emails.send.mock.calls[0];
      expect(payload).toMatchObject({ from: FROM, to: TO });
      expect(payload.subject).toEqual(expect.any(String));
      expect(payload.html).toContain(`href="${LINK}"`);
      expect(payload.text).toContain(LINK);
    });

    it('throws ServiceUnavailableException when Resend returns an error', async () => {
      resend.emails.send.mockResolvedValue({
        data: null,
        error: { name: 'validation_error', message: 'Invalid `to` field' },
      });

      await expect(service.sendMagicLink(TO, LINK)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('throws ServiceUnavailableException when the Resend request rejects', async () => {
      resend.emails.send.mockRejectedValue(new Error('ECONNRESET'));

      await expect(service.sendMagicLink(TO, LINK)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });
});
