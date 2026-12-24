import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { cleanupError } from './users';
import { credentialError } from './credentials';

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
      const positions = error.stack?.match(/\b(?:auth-real|personal-calendar-auth|private-opportunities-auth|goals-auth|tasks-auth|task-focus|plans-auth|plan-lifecycle-auth|downloads-auth|support-auth|shell-auth)\.spec\.ts:\d+:\d+\b/g) ?? [];
      const helpers = error.stack?.match(/\b(?:clerk-login|fixtures|users)\.ts:\d+:\d+\b/g) ?? [];
      for (const line of new Set(positions)) console.error(`Contract failed at tests/${line} (${category})`);
      for (const line of new Set(helpers)) console.error(`Fixture failed at tests/fixtures/${line.startsWith('clerk-login.') ? '' : 'clerk-real/'}${line}`);
      if (!positions.length && !helpers.length && !diagnostics.length) console.error(`Contract failed (${category})`);
    }
  }
  onEnd(result: FullResult) { console.log(`Real-auth runner: ${result.status}; tests started: ${this.started}`); }
}
