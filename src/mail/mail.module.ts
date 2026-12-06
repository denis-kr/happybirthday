import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { RESEND_CLIENT } from './mail.constants.js';
import { MailService } from './mail.service.js';

@Module({
  providers: [
    {
      provide: RESEND_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new Resend(config.getOrThrow<string>('RESEND_API_KEY')),
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
