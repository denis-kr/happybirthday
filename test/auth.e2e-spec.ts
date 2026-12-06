import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { Session } from '../src/auth/entities/session.entity.js';
import { MailService } from '../src/mail/mail.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { loadTestEnv } from './test-env.js';

// The real app on the dev database, with email capture instead of Resend.
// Users get unique throwaway emails and are deleted afterwards.
loadTestEnv();

const person = {
  name: 'John Doe',
  age: 30,
  birthday: '1995-06-15',
  about: 'Friend from university',
  job: 'Engineer',
  hobbies: ['chess', 'hiking'],
};

describe('Session authentication (e2e)', () => {
  let app: INestApplication;
  const sentLinks = new Map<string, string>();
  const emails = [1, 2].map((n) => `e2e-${n}-${randomUUID()}@example.test`);

  /** Signs in through the real magic-link routes; returns the session cookie. */
  async function signIn(email: string): Promise<string> {
    await request(app.getHttpServer())
      .post('/auth/magic-link')
      .send({ email })
      .expect(202);
    const token = new URL(sentLinks.get(email)!).searchParams.get('token');

    const res = await request(app.getHttpServer())
      .post('/auth/verify')
      .send({ token })
      .expect(200);
    expect(res.body).toMatchObject({ email });

    const setCookie = res.get('Set-Cookie') ?? [];
    const cookie = setCookie.find((c) => c.startsWith('__Host-sid='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    return cookie!.split(';')[0];
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        sendMagicLink: (to: string, link: string) => {
          sentLinks.set(to, link);
          return Promise.resolve();
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    const dataSource = app.get(DataSource);
    const users = await dataSource
      .getRepository(User)
      .findBy({ email: In(emails) });
    const ids = users.map((u) => u.id);
    await dataSource.getRepository(Session).delete({ userId: In(ids) });
    await dataSource.getRepository(User).delete({ id: In(ids) }); // cascades to people
    await app.close();
  });

  it('rejects protected routes without a session', async () => {
    await request(app.getHttpServer()).get('/me').expect(401);
    await request(app.getHttpServer()).get('/people').expect(401);
  });

  it('rejects an invalid magic-link token', async () => {
    await request(app.getHttpServer())
      .post('/auth/verify')
      .send({ token: 'a'.repeat(43) })
      .expect(401);
  });

  it('signs in with a magic link, then the cookie identifies the user', async () => {
    const cookie = await signIn(emails[0]);

    const me = await request(app.getHttpServer())
      .get('/me')
      .set('Cookie', cookie)
      .expect(200);
    expect(me.body).toMatchObject({ email: emails[0] });

    // The person is created for the session's user; no userId in the body.
    const created = await request(app.getHttpServer())
      .post('/people')
      .set('Cookie', cookie)
      .send(person)
      .expect(201);
    expect(created.body.userId).toBe(me.body.id);

    // A userId in the body is refused, not used.
    await request(app.getHttpServer())
      .post('/people')
      .set('Cookie', cookie)
      .send({ ...person, userId: randomUUID() })
      .expect(400);
  });

  it("hides one user's people from another", async () => {
    const owner = await signIn(emails[0]);
    const other = await signIn(emails[1]);

    const { body: created } = await request(app.getHttpServer())
      .post('/people')
      .set('Cookie', owner)
      .send(person)
      .expect(201);

    const server = app.getHttpServer();
    await request(server)
      .get(`/people/${created.id}`)
      .set('Cookie', other)
      .expect(404);
    await request(server)
      .put(`/people/${created.id}`)
      .set('Cookie', other)
      .send({ job: 'Hacker' })
      .expect(404);
    await request(server)
      .delete(`/people/${created.id}`)
      .set('Cookie', other)
      .expect(404);

    const { body: othersList } = await request(server)
      .get('/people')
      .set('Cookie', other)
      .expect(200);
    expect(othersList).toEqual([]);

    await request(server)
      .get(`/people/${created.id}`)
      .set('Cookie', owner)
      .expect(200);
  });

  it("refuses a cross-site request riding on the user's cookie", async () => {
    const cookie = await signIn(emails[0]);
    await request(app.getHttpServer())
      .post('/people')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .send(person)
      .expect(403);
  });

  it('signs out: the old cookie stops working', async () => {
    const cookie = await signIn(emails[0]);
    await request(app.getHttpServer())
      .post('/auth/sign-out')
      .set('Cookie', cookie)
      .expect(204);
    await request(app.getHttpServer())
      .get('/me')
      .set('Cookie', cookie)
      .expect(401);
    // Signing out again is harmless.
    await request(app.getHttpServer()).post('/auth/sign-out').expect(204);
  });
});
