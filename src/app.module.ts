import { Module } from '@nestjs/common';
import { PeopleModule } from './people/people.module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { MailModule } from './mail/mail.module.js';
import { AuthenticationModule } from '@nestjs/authentication';
import Joi from 'joi';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        POSTGRES_HOST: Joi.required(),
        POSTGRES_PORT: Joi.number().default(5432),
        POSTGRES_USER: Joi.required(),
        POSTGRES_PASSWORD: Joi.required(),
        POSTGRES_DB: Joi.required(),
        CLAUDE_API_KEY: Joi.string().required(),
        RESEND_API_KEY: Joi.string().required(),
        MAIL_FROM: Joi.string().required(),
        APP_URL: Joi.string().uri().default('http://localhost:3000'),
      }),
    }),
    // Global guard: every route needs a signed-in user unless marked @Public().
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        session: {
          absoluteTtl: '30d', // sign in again at least monthly
          idleTtl: '7d', // or after a week without using the app
          // The frontend (where magic links point) may sign in and post with the cookie.
          trustedOrigins: [
            new URL(config.getOrThrow<string>('APP_URL')).origin,
          ],
        },
      }),
    }),
    PeopleModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres', // type of our database
        host: config.get<string>('POSTGRES_HOST'), // database host
        port: config.get<number>('POSTGRES_PORT'), // database port
        username: config.get<string>('POSTGRES_USER'), // username
        password: config.get<string>('POSTGRES_PASSWORD'), // user password
        database: config.get<string>('POSTGRES_DB'), // name of our database,
        autoLoadEntities: true, // models will be loaded automatically
        synchronize: true, // your entities will be synced with the database(recommended: disable in prod)
      }),
    }),
    UsersModule,
    AuthModule,
    MailModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
