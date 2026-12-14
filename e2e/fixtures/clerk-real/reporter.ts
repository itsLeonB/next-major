import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';

// Same fatal-stop mechanism as the prior real-auth reporter; never emit raw SDK/RPC errors.
export default class RealAuthReporter implements Reporter {
  private stopped = false;
  private tail = '';
  private attempts = 0;
  printsToStdio() { return true; }
  onBegin(_config: FullConfig, suite: Suite) { console.log(`Real-auth declarations: ${suite.allTests().length}`); }
  onTestBegin() { this.attempts++; }
  private inspect(value: string | Buffer) {
    if (this.stopped) return;
    this.tail = (this.tail + String(value)).slice(-4096);
    if (/ClerkAPIResponseError|Failed to fetch testing token from Clerk API|Clerk setup\/service failure|\[Retry\]|\[Clerk Testing\] FAPI request failed|REAL_AUTH_FATAL_SERVICE/.test(this.tail)) {
      this.stopped = true;
      console.error('Real-auth stopped: Clerk SDK/service failure. Raw details discarded.');
      process.kill(process.pid, 'SIGINT');
    }
  }
  onStdOut(chunk: string | Buffer) { this.inspect(chunk); }
  onStdErr(chunk: string | Buffer) { this.inspect(chunk); }
  onError(error: TestError) {
    this.inspect(error.message ?? '');
    console.error('Real-auth setup/runner failed. Raw details discarded.');
  }
  onTestEnd(test: TestCase, result: TestResult) {
    for (const error of result.errors) this.inspect(error.message ?? '');
    console.log(`Real-auth: ${test.title} — ${result.status}`);
  }
  onEnd(result: FullResult) { console.log(`Real-auth runner: ${result.status}; test bodies attempted: ${this.attempts}`); }
}
