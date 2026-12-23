import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { cleanupError } from './users';
import { credentialError } from './credentials';

// SDK diagnostics, assertion values and URLs can all contain session data.
export default class RealAuthReporter implements Reporter {
  private attempts = 0;
  printsToStdio() { return true; }
  onBegin(_config: FullConfig, suite: Suite) { console.log(`Real-auth declarations: ${suite.allTests().length}`); }
  onTestBegin() { this.attempts++; }
  onStdOut() {}
  onStdErr() {}
  onError(error: TestError) {
    console.error(error.message?.includes(credentialError) ? credentialError : 'Real-auth setup/runner failed. Raw details discarded.');
  }
  onTestEnd(test: TestCase, result: TestResult) {
    console.log(`Real-auth: ${test.title} — ${result.status}`);
    for (const error of result.errors) {
      if (error.message?.includes(cleanupError)) { console.error(cleanupError); continue; }
      const line = error.stack?.match(/(?:auth-real\.spec|clerk-login|fixtures)\.ts:\d+/)?.[0];
      if (line) console.error('Contract failed at ' + line);
    }
  }
  onEnd(result: FullResult) { console.log(`Real-auth runner: ${result.status}; test bodies attempted: ${this.attempts}`); }
}
