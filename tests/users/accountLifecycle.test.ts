import request from 'supertest';
import { randomUUID } from 'node:crypto';

jest.mock('../../src/lib/prisma', () => {
  let users: any[] = [];
  let failure = '';
  const matches = (row: any, where: any) => Object.entries(where).every(([key, value]) => row[key] === value);
  const fail = (operation: string) => { if (failure === operation) throw new Error('Injected persistence failure'); };
  return { prisma: {
    user: {
      findUnique: jest.fn(async ({ where }: any) => structuredClone(users.find(row => matches(row, where)) ?? null)),
      create: jest.fn(async ({ data }: any) => {
        const user = { id: require('node:crypto').randomUUID(), ...data }; users.push(user); return user;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        fail('update'); const user = users.find(row => matches(row, where)); Object.assign(user, data); return user;
      }),
      delete: jest.fn(async ({ where }: any) => { fail('delete'); users = users.filter(row => !matches(row, where)); }),
    },
    $disconnect: jest.fn(),
    __reset: () => { users = []; failure = ''; },
    __users: () => users,
    __fail: (operation: string) => { failure = operation; },
  } };
});

import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
const db = prisma as any;
const secret = process.env.API_SECRET!;
const payload = () => ({ googleId: randomUUID(), email: `${randomUUID()}@example.test`, firstName: 'Test', lastName: 'User', phone: '0501234567', occupations: ['learner'], marketingConsent: true });
const api = (method: 'post' | 'patch' | 'delete' | 'get', path: string) => request(app)[method](path).set('x-api-secret', secret);
async function register() { const response = await api('post', '/api/users').send(payload()); expect(response.status).toBe(201); return response.body.data; }
beforeEach(() => db.__reset());

describe('Account lifecycle using the existing user table', () => {
  it('registers with the explicit unified marketing preference', async () => {
    const user = await register();
    expect(user.marketingConsent).toBe(true);
    expect((await api('get', `/api/users/google/${user.googleId}`)).body.data.id).toBe(user.id);
  });

  it.each([false, undefined, 'true', null])('rejects non-explicit registration consent %j', async marketingConsent => {
    expect((await api('post', '/api/users').send({ ...payload(), marketingConsent })).status).toBe(422);
    expect(db.__users()).toHaveLength(0);
  });

  it('saves false, preserves it through profile edits, and accepts explicit re-consent', async () => {
    const user = await register();
    const path = `/api/users/preferences/${user.id}`;
    expect((await api('patch', path).send({ marketingConsent: false })).body.data.marketingConsent).toBe(false);
    expect((await api('patch', `/api/users/profile/${user.id}`).send({ firstName: 'Changed', phone: '0507654321' })).body.data.marketingConsent).toBe(false);
    expect((await api('patch', `/api/users/profile/${user.id}`).send({ firstName: 'Changed', marketingConsent: true })).status).toBe(422);
    expect(db.__users()[0].marketingConsent).toBe(false);
    expect((await api('patch', path).send({ marketingConsent: true })).body.data.marketingConsent).toBe(true);
  });

  it('requires confirmation, deletes the profile and prevents later access by its old ID', async () => {
    const user = await register();
    expect((await api('delete', `/api/users/${user.id}`).send({})).status).toBe(422);
    expect((await api('delete', `/api/users/${user.id}`).send({ confirm: true })).body.data)
      .toEqual({ deleted: true, marketingConsent: false });
    expect(db.__users()).toHaveLength(0);
    expect((await api('get', `/api/users/google/${user.googleId}`)).status).toBe(404);
    expect((await api('patch', `/api/users/profile/${user.id}`).send({ firstName: 'Old' })).status).toBe(404);
  });

  it('does not report a saved opt-out when the database update fails', async () => {
    const user = await register(); db.__fail('update');
    const result = await api('patch', `/api/users/preferences/${user.id}`).send({ marketingConsent: false });
    expect(result.status).toBe(500); expect(result.body.success).toBe(false);
    expect(db.__users()[0].marketingConsent).toBe(true);
  });

  it('does not report deletion when the database delete fails', async () => {
    const user = await register(); db.__fail('delete');
    const result = await api('delete', `/api/users/${user.id}`).send({ confirm: true });
    expect(result.status).toBe(500); expect(result.body.success).toBe(false);
    expect(db.__users()).toHaveLength(1);
  });

  it.each([
    ['patch', '/api/users/profile/', { firstName: 'Test' }],
    ['patch', '/api/users/preferences/', { marketingConsent: false }],
    ['delete', '/api/users/', { confirm: true }],
  ] as const)('protects %s %s with the API secret', async (method, prefix, body) => {
    const user = await register();
    expect((await request(app)[method](prefix + user.id).send(body)).status).toBe(401);
    expect(db.__users()).toHaveLength(1);
  });

  it('rejects malformed and empty preference updates', async () => {
    const user = await register();
    for (const body of [{}, { marketingConsent: 'false' }, { marketingConsent: false, channel: 'email' }]) {
      expect((await api('patch', `/api/users/preferences/${user.id}`).send(body)).status).toBe(422);
    }
  });
});
