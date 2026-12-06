import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { User } from './entities/user.entity.js';

@Controller('me')
export class MeController {
  /** The signed-in user; 401 without a valid session. The frontend calls it to learn who is signed in. */
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }
}
