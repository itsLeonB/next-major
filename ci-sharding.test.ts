import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

type Suite = { specs: { id: string }[]; suites?: Suite[] };

function list(config: string, shard?: string) {
  const result = Bun.spawnSync([
    'node',
    'node_modules/@playwright/test/cli.js',
    'test',
    '--config',
    config,
    '--list',
    '--reporter=json',
    ...(shard ? [`--shard=${shard}`] : []),
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  const report = JSON.parse(result.stdout.toString());
  expect(report.config.workers).toBe(1);
  expect(report.config.fullyParallel).toBe(false);
  const ids = (suites: Suite[]): string[] =>
    suites.flatMap((suite) => [...suite.specs.map((spec) => spec.id), ...ids(suite.suites || [])]);
  return ids(report.suites);
}

for (const [name, config, count] of [
  ['test:public', 'playwright.config.ts', 4],
  ['test:features', 'playwright.features.config.ts', 8],
] as const)
  test(`${name} CI shards run every test exactly once with one worker per isolated runner`, () => {
    const workflow = parse(readFileSync('.github/workflows/test.yml', 'utf8'));
    const jobs = workflow.jobs.test.strategy.matrix.include.filter(
      (job: { name: string }) => job.name === name,
    );
    expect(jobs.map((job: { shard: string }) => job.shard)).toEqual(
      Array.from({ length: count }, (_, i) => `${i + 1}/${count}`),
    );
    const all = list(config);
    expect(all.length).toBeGreaterThan(0);
    const sharded = jobs.flatMap((job: { browser: boolean; shard: string }) => {
      expect(job.browser).toBe(true);
      const selected = list(config, job.shard);
      expect(selected.length).toBeGreaterThan(0);
      return selected;
    });
    expect(sharded.length).toBe(new Set(sharded).size);
    expect(sharded.sort()).toEqual(all.sort());
    expect(workflow.jobs.test.steps.at(-1).run).toBe(
      "bun run ${{ matrix.name }} ${{ matrix.shard && format('--shard={0}', matrix.shard) || '' }}",
    );
  }, 30_000);
