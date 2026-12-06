import type { User } from '../users/entities/user.entity.js';

// Tells @nestjs/authentication the app's user type, so @CurrentUser(),
// AuthenticationContext and the credential providers are typed with it.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}
