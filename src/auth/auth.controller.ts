import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';
import { AuthService } from './auth.service.js';
import { MagicLinkDto } from './dto/magic-link.dto.js';
import { VerifyMagicLinkDto } from './dto/verify-magic-link.dto.js';
import type { User } from '../users/entities/user.entity.js';

@Public() // these routes are how a browser gets (or drops) a session
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly signInService: SignInService,
  ) {}

  @Post('magic-link')
  @HttpCode(202)
  async sendMagicLink(@Body() { email }: MagicLinkDto): Promise<void> {
    //Whether the email exists or not, you create a token, send the link and return 202. The backend doesn't even need to check the users table here.
    await this.authService.sendMagicLink(email);
  }

  /**
   * Consumes the magic-link token and signs this browser in: the response sets
   * the HttpOnly session cookie, and the body is the signed-in user.
   */
  @Post('verify')
  @HttpCode(200)
  async verify(@Body() { token }: VerifyMagicLinkDto): Promise<User> {
    const user = await this.authService.signInWithMagicLink(token);
    await this.signInService.signIn(user.id, { method: 'magic-link' });
    return user;
  }

  /** Ends this browser's session and clears its cookie. Idempotent: 204 even without a session. */
  @Post('sign-out')
  @HttpCode(204)
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }
}
