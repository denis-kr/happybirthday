import { randomBytes } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VerifyMagicLinkDto } from './verify-magic-link.dto.js';

const check = async (body: object) => {
  const dto = plainToInstance(VerifyMagicLinkDto, body);
  const errors = await validate(dto);
  return { dto, errors };
};

describe('VerifyMagicLinkDto', () => {
  it('accepts a token in the format sendMagicLink generates', async () => {
    const token = randomBytes(32).toString('base64url');
    const { dto, errors } = await check({ token });
    expect(errors).toHaveLength(0);
    expect(dto.token).toBe(token);
  });

  it.each([
    ['missing', {}],
    ['empty', { token: '' }],
    ['not a string', { token: 123 }],
    ['too short', { token: 'a'.repeat(42) }],
    ['too long', { token: 'a'.repeat(44) }],
    ['with invalid characters', { token: `${'a'.repeat(42)}+` }],
    ['base64 padded', { token: `${'a'.repeat(42)}=` }],
  ])('rejects %s token', async (_label, body) => {
    const { errors } = await check(body);
    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('token');
  });
});
