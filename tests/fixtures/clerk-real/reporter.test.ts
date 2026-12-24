import { expect, test } from 'bun:test';
import { ClerkAPIResponseError } from '@clerk/backend/errors';
import RealAuthReporter from './reporter';
import { cleanupUsers, clerkOperation, runUsers } from './users';
import type { TestCase, TestResult } from '@playwright/test/reporter';

const canaries = ['CANARY_TOKEN', 'student@canary.invalid', 'Authorization: Bearer CANARY', 'https://canary.invalid/private', 'trace_CANARY', 'ACTUAL_PRIVATE'];
const secret = canaries.join(' ');
const root = new URL('../../../', import.meta.url).pathname;
function report(errors: TestResult['errors']) {
  const lines: string[] = [];
  const originalError = console.error, originalLog = console.log;
  console.error = console.log = (...args) => { lines.push(args.join(' ')); };
  try { new RealAuthReporter().onTestEnd({ title: 'synthetic' } as TestCase, { status: 'failed', errors } as TestResult); }
  finally { console.error = originalError; console.log = originalLog; }
  const output = lines.join('\n');
  for (const canary of canaries) expect(output).not.toContain(canary);
  return output;
}

test('cleanup keeps every failed removal status without provider details or a raw cause', async () => {
  const removed: string[] = [];
  let failure: Error | undefined;
  try {
    await cleanupUsers(new Set(['user_a', 'user_b']), async id => {
      removed.push(id);
      throw new ClerkAPIResponseError(secret, { status: id === 'user_a' ? 503 : 429, data: [{ code: secret, message: secret, long_message: secret }] });
    });
  } catch (error) { failure = error as Error; }
  expect(removed).toEqual(['user_a', 'user_b']);
  expect(failure?.cause).toBeUndefined();
  expect(failure?.message).toStartWith('Real-auth user cleanup failed');
  const output = report([
    { message: `expect(locator).toHaveCount(expected) ${secret}`, stack: `Error: expect(locator).toHaveCount(expected) ${secret}\n    at ${root}tests/personal-calendar-auth.spec.ts:432:7` },
    { message: failure?.message, stack: failure?.stack },
  ]);
  expect(output).toContain('Real-auth user cleanup failed');
  expect(output).toContain('deleteUser status=503 category=other');
  expect(output).toContain('deleteUser status=429 category=other');
  expect(output).toContain('tests/personal-calendar-auth.spec.ts:432:7');
  expect(output).toContain('assertion-count');
});

test('fixture operations retain only bounded integer HTTP status, never arbitrary codes or raw causes', async () => {
  for (const operation of ['createUser', 'getUserList', 'deleteUser', 'getSignup', 'getSession', 'revokeSession'] as const) {
    for (const status of [401, 503, 99, 600, 429.5, NaN, Infinity]) {
      const source = new ClerkAPIResponseError(secret, { status, data: [{ code: secret, message: secret }] });
      let failure: Error | undefined;
      try { await clerkOperation(operation, Promise.reject(source)); }
      catch (error) { failure = error as Error; }
      const safeStatus = status === 401 || status === 503 ? status : 'unknown';
      expect(failure?.message).toBe(`Clerk fixture ${operation} status=${safeStatus} category=other`);
      expect(failure?.cause).toBeUndefined();
      for (const canary of canaries) expect(failure?.stack).not.toContain(canary);
      const output = report([{ message: failure?.message, stack: failure?.stack }]);
      expect(output).toContain(`${operation} status=${safeStatus} category=other`);
    }
  }
  await expect(clerkOperation('revokeSession', Promise.reject({ status: 429, code: secret, message: secret }))).rejects.toThrow('status=unknown category=other');
  for (const unsafe of [null, undefined, secret, 429, { status: secret, errors: [{ code: secret }] }]) {
    await expect(clerkOperation('getSignup', Promise.reject(unsafe))).rejects.toThrow('status=unknown category=other');
  }
  expect(await clerkOperation('getSession', Promise.resolve('unchanged'))).toBe('unchanged');
});

test('lookup and removal failures both remain visible, with no change to ownership or retries', async () => {
  let lookupCalls = 0;
  const deleted: string[] = [];
  let creates = 0;
  const accounts = runUsers({
    async createUser() { if (creates++) throw Error(secret); return { id: 'user_owned' }; },
    async getUserList() { lookupCalls++; throw new ClerkAPIResponseError(secret, { status: 502, data: [] }); },
    async deleteUser(id) { deleted.push(id); throw new ClerkAPIResponseError(secret, { status: 503, data: [] }); },
  });
  await accounts.create('first');
  await expect(accounts.create('second')).rejects.toThrow('createUser');
  let failure: Error | undefined;
  try { await accounts.cleanup(); } catch (error) { failure = error as Error; }
  const output = report([{ message: failure?.message, stack: failure?.stack }]);
  expect(output).toContain('Real-auth user cleanup failed');
  expect(output).toContain('getUserList status=502 category=other');
  expect(output).toContain('deleteUser status=503 category=other');
  expect(lookupCalls).toBe(1);
  expect(deleted).toEqual(['user_owned']);
});

test('all real feature spec positions survive, while arbitrary stack paths and messages do not', () => {
  const files = ['auth-real', 'personal-calendar-auth', 'private-opportunities-auth', 'goals-auth', 'tasks-auth', 'task-focus', 'plans-auth', 'plan-lifecycle-auth', 'downloads-auth', 'support-auth', 'shell-auth'];
  for (const file of files) {
    const message = `locator.click: Timeout 30000ms exceeded. ${secret}`;
    const output = report([{ message, stack: `Error: ${message}\n    at ${root}tests/${file}.spec.ts:204:9\n    at /private/${secret}:123:4` }]);
    expect(output).toContain(`tests/${file}.spec.ts:204:9`);
    expect(output).toContain('action-click');
  }
  expect(report([{ message: secret, stack: secret }])).toContain('other');
  const helpers = report([{ message: secret, stack: `Error: ${secret}\n    at ${root}tests/fixtures/clerk-real/fixtures.ts:46:9\n    at ${root}tests/fixtures/clerk-real/users.ts:45:3\n    at ${root}tests/fixtures/clerk-login.ts:15:2` }]);
  expect(helpers).toContain('tests/fixtures/clerk-real/fixtures.ts:46:9');
  expect(helpers).toContain('tests/fixtures/clerk-real/users.ts:45:3');
  expect(helpers).toContain('tests/fixtures/clerk-login.ts:15:2');
});

test('position-shaped private message text and spoofed frames never become locations', () => {
  const privatePosition = '123456789012';
  const message = `Received: users.ts:${privatePosition}:4\n    at ${root}tests/auth-real.spec.ts:${privatePosition}:4`;
  for (const prefix of ['', 'Error: ']) {
    const output = report([{ message, stack: `${prefix}${message}\n    at ${root}tests/auth-real.spec.ts:101:7` }]);
    expect(output.includes(privatePosition)).toBe(false);
    expect(output).toContain('tests/auth-real.spec.ts:101:7');
  }
  for (const stack of [
    `Unknown: ${message}\n    at ${root}tests/auth-real.spec.ts:101:7`,
    `Error: ${secret}\n    at ${root}tests/auth-real.spec.ts:${privatePosition}:4`,
    `Error: ${message}\n    at /unrelated/tests/auth-real.spec.ts:${privatePosition}:4\nusers.ts:${privatePosition}:4`,
  ]) {
    const output = report([{ message, stack }]);
    expect(output.includes(privatePosition)).toBe(false);
    expect(output).not.toContain('failed at');
  }
});
