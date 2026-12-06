import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { MailModule } from '../mail/mail.module.js';
import { UsersModule } from '../users/users.module.js';
import { MagicLink } from './entities/magic-link.entity.js';
import { Session } from './entities/session.entity.js';
import { SessionAuth } from './session-auth.provider.js';
import { TypeOrmSessionStore } from './typeorm-session.store.js';

@Module({
  imports: [
    MailModule,
    UsersModule,
    TypeOrmModule.forFeature([MagicLink, Session]),
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionAuth, TypeOrmSessionStore],
})
export class AuthModule {}
