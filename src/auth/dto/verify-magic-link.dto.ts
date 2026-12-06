import { IsString, Matches } from 'class-validator';

/** `randomBytes(32).toString('base64url')` is always 43 chars of [A-Za-z0-9_-]. */
export const MAGIC_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class VerifyMagicLinkDto {
  @IsString()
  @Matches(MAGIC_LINK_TOKEN_PATTERN, { message: 'token is malformed' })
  readonly token: string;
}
