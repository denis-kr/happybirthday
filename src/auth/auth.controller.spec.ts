import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SignInService } from '@nestjs/authentication';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let controller: AuthController;
  const authService = { sendMagicLink: vi.fn(), signInWithMagicLink: vi.fn() };
  const signInService = { signIn: vi.fn(), signOut: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: SignInService, useValue: signInService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('sendMagicLink', () => {
    it('passes the email to AuthService.sendMagicLink', async () => {
      authService.sendMagicLink.mockResolvedValue(undefined);
      await controller.sendMagicLink({ email: 'jane@example.com' });
      expect(authService.sendMagicLink).toHaveBeenCalledWith(
        'jane@example.com',
      );
    });

    it('propagates errors from AuthService', async () => {
      const error = new Error('boom');
      authService.sendMagicLink.mockRejectedValue(error);
      await expect(
        controller.sendMagicLink({ email: 'jane@example.com' }),
      ).rejects.toBe(error);
    });
  });

  describe('verify', () => {
    const token = 'a'.repeat(43);
    const user = {
      id: '3f1c2a4e-8b6d-4c3a-9e2f-1a2b3c4d5e6f',
      email: 'jane@example.com',
      name: null,
    };

    it('signs the user in with a session and returns the user', async () => {
      authService.signInWithMagicLink.mockResolvedValue(user);
      signInService.signIn.mockResolvedValue({});

      await expect(controller.verify({ token })).resolves.toBe(user);
      expect(authService.signInWithMagicLink).toHaveBeenCalledWith(token);
      expect(signInService.signIn).toHaveBeenCalledWith(user.id, {
        method: 'magic-link',
      });
    });

    it('propagates errors from AuthService without signing in', async () => {
      const error = new UnauthorizedException();
      authService.signInWithMagicLink.mockRejectedValue(error);
      await expect(controller.verify({ token })).rejects.toBe(error);
      expect(signInService.signIn).not.toHaveBeenCalled();
    });
  });

  describe('signOut', () => {
    it('ends the session', async () => {
      signInService.signOut.mockResolvedValue(true);
      await controller.signOut();
      expect(signInService.signOut).toHaveBeenCalledOnce();
    });

    it('succeeds when there was no session', async () => {
      signInService.signOut.mockResolvedValue(false);
      await expect(controller.signOut()).resolves.toBeUndefined();
    });
  });
});
