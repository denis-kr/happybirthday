import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MagicLinkDto } from './magic-link.dto.js';

const check = async (body: object) => {
  const dto = plainToInstance(MagicLinkDto, body);
  const errors = await validate(dto);
  return { dto, errors };
};

describe('MagicLinkDto', () => {
  it('accepts a valid email and normalizes it', async () => {
    const { dto, errors } = await check({ email: '  Jane@Example.COM ' });
    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('jane@example.com');
  });

  it.each([
    ['missing', {}],
    ['empty', { email: '' }],
    ['whitespace only', { email: '   ' }],
    ['not a string', { email: 123 }],
    ['malformed', { email: 'not-an-email' }],
    ['too long', { email: `${'a'.repeat(250)}@x.io` }],
  ])('rejects %s email', async (_label, body) => {
    const { errors } = await check(body);
    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('email');
  });
});
