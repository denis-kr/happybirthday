import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpExceptionFilter } from './common/filters/http-exception/http-exception.filter.js';

/** App-wide setup shared by main.ts and the e2e tests, so tests run what production runs. */
export function configureApp(app: INestApplication): void {
  // Reject state-changing requests from other sites' pages, so they can't
  // ride on the session cookie (CSRF). The frontend's origin is allowed.
  app.enableCsrfProtection({
    trustedOrigins: [
      new URL(app.get(ConfigService).getOrThrow<string>('APP_URL')).origin,
    ],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
}
