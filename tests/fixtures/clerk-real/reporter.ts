import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
  TestResult,
} from '@playwright/test/reporter';
import { cleanupError } from './users';
import { credentialError } from './credentials';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));

// SDK diagnostics, assertion values and URLs can all contain session data.
export default class RealAuthReporter implements Reporter {
  private started = 0;
  printsToStdio() {
    return true;
  }
  onBegin(_config: FullConfig, suite: Suite) {
    console.log(`Real-auth declarations: ${suite.allTests().length}`);
  }
  onTestBegin() {
    this.started++;
  }
  onStdOut() {}
  onStdErr() {}
  onError(error: TestError) {
    console.error(
      error.message?.includes(credentialError)
        ? credentialError
        : 'Real-auth setup/runner failed. Raw details discarded.',
    );
  }
  onTestEnd(test: TestCase, result: TestResult) {
    console.log(`Real-auth: ${result.status}`);
    // Playwright can copy assertion text into stack frames. Trust only the declaration.
    const { file, line, column } = test.location ?? {};
    const path = typeof file === 'string' && file.startsWith(root) ? file.slice(root.length) : '';
    if (
      path === 'tests/auth-real.spec.ts' &&
      [line, column].every(
        (value) => Number.isSafeInteger(value) && value > 0 && value <= 1_000_000,
      )
    ) {
      console.log(`Test declared at ${path}:${line}:${column}`);
    }
    for (const error of result.errors) {
      if (error.message?.includes(credentialError)) console.error(credentialError);
      if (error.message?.includes(cleanupError)) console.error(cleanupError);
      const diagnostics =
        error.message?.match(
          /Clerk fixture (?:createUser|getUserList|deleteUser|getSignup) status=(?:[1-5]\d{2}|unknown) category=other\b/g,
        ) ?? [];
      for (const diagnostic of diagnostics) console.error(diagnostic);
      const message = error.message ?? '';
      const category = /\btoHaveCount\(/.test(message)
        ? 'assertion-count'
        : /\btoBeVisible\(/.test(message)
          ? 'assertion-visible'
          : /^(?:Error: )?locator\.click:/.test(message)
            ? 'action-click'
            : /\bTimeout\b|\btimeout\b/.test(message)
              ? 'timeout'
              : 'other';
      console.error(`Contract failed (${category})`);
    }
  }
  onEnd(result: FullResult) {
    console.log(`Real-auth runner: ${result.status}; tests started: ${this.started}`);
  }
}
