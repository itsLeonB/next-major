import { rm } from 'node:fs/promises';

export async function disposeD1(
  proxy: { dispose(): Promise<void> } | undefined,
  directory: string | undefined,
) {
  try {
    await proxy?.dispose();
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}
