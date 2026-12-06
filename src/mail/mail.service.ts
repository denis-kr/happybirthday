import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Resend } from 'resend';
import { RESEND_CLIENT } from './mail.constants.js';

interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(RESEND_CLIENT) private readonly resend: Resend,
    private readonly config: ConfigService,
  ) {}

  async sendMagicLink(to: string, link: string): Promise<void> {
    await this.send({
      to,
      subject: 'Your sign-in link',
      html: `<p><a href="${link}">Click here to sign in</a>. This link expires in 15 minutes.</p><p>If you didn't request this, you can ignore this email.</p>`,
      text: `Sign in: ${link}\n\nThis link expires in 15 minutes. If you didn't request this, you can ignore this email.`,
    });
  }

  private async send(email: Email): Promise<void> {
    let result: Awaited<ReturnType<Resend['emails']['send']>>;
    try {
      result = await this.resend.emails.send({
        from: this.config.getOrThrow<string>('MAIL_FROM'),
        ...email,
      });
    } catch (err) {
      this.logger.error(`Resend request failed: ${String(err)}`);
      throw new ServiceUnavailableException('Could not send email');
    }

    if (result.error) {
      this.logger.error(
        `Resend rejected email (${result.error.name}): ${result.error.message}`,
      );
      throw new ServiceUnavailableException('Could not send email');
    }
  }
}
