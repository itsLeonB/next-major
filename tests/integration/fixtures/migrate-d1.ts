export function migrateD1(path: string, extra: string[] = []) {
  return Bun.spawnSync(['bunx', 'wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', path, '--force', ...extra]);
}
