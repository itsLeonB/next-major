import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { cleanupError } from './users';
import { credentialError } from './credentials';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));

// SDK diagnostics, assertion values and URLs can all contain session data.
export default class RealAuthReporter implements Reporter {
  private started = 0;
  printsToStdio() { return true; }
  onBegin(_config: FullConfig, suite: Suite) { console.log(`Real-auth declarations: ${suite.allTests().length}`); }
  onTestBegin() { this.started++; }
  onStdOut() {}
  onStdErr() {}
  onError(error: TestError) {
    console.error(error.message?.includes(credentialError) ? credentialError : 'Real-auth setup/runner failed. Raw details discarded.');
  }
  onTestEnd(test: TestCase, result: TestResult) {
    console.log(`Real-auth: ${test.title} — ${result.status}`);
    for (const error of result.errors) {
      if (error.message?.includes(credentialError)) console.error(credentialError);
      if (error.message?.includes(cleanupError)) console.error(cleanupError);
      const diagnostics = error.message?.match(/Clerk fixture (?:createUser|getUserList|deleteUser|getSignup|getSession|revokeSession) status=(?:[1-5]\d{2}|unknown) category=other\b/g) ?? [];
      for (const diagnostic of diagnostics) console.error(diagnostic);
      const message = error.message ?? '';
      const category = /\btoHaveCount\(/.test(message) ? 'assertion-count'
        : /\btoBeVisible\(/.test(message) ? 'assertion-visible'
        : /^(?:Error: )?locator\.click:/.test(message) ? 'action-click'
        : /\bTimeout\b|\btimeout\b/.test(message) ? 'timeout' : 'other';
      // Remove the exact multiline message before accepting any stack frames.
      const prefix = error.message === undefined ? undefined : [message, `Error: ${message}`].find(value => error.stack?.startsWith(`${value}\n`));
      const frames = prefix === undefined ? [] : error.stack!.slice(prefix.length + 1).split('\n');
      const locations = new Set<string>();
      for (const frame of frames) {
        const match = frame.match(/^\s+at (?:[^()\r\n]+ \()?(.+):(\d+):(\d+)\)?$/);
        if (!match?.[1].startsWith(root)) continue;
        const path = match[1].slice(root.length);
        if (/^tests\/(?:(?:auth-real|personal-calendar-auth|private-opportunities-auth|goals-auth|tasks-auth|task-focus|plans-auth|plan-lifecycle-auth|downloads-auth|support-auth|shell-auth)\.spec\.ts|fixtures\/(?:clerk-login\.ts|clerk-real\/(?:fixtures|users)\.ts))$/.test(path)) {
          locations.add(`${path}:${match[2]}:${match[3]}`);
        }
      }
      for (const location of locations) console.error(location.startsWith('tests/fixtures/') ? `Fixture failed at ${location}` : `Contract failed at ${location} (${category})`);
      if (!locations.size && !diagnostics.length) console.error(`Contract failed (${category})`);
    }
  }
  onEnd(result: FullResult) { console.log(`Real-auth runner: ${result.status}; tests started: ${this.started}`); }
}
