import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export class LocalArtifactStore {
  constructor(private readonly root: () => string) {}

  private path(key: string): string {
    const root = resolve(this.root());
    const target = resolve(root, key);
    if (!target.startsWith(root + sep)) throw new Error('Artifact key escapes the storage root.');
    return target;
  }

  async put(key: string, content: Buffer) {
    const target = this.path(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
    return { bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') };
  }

  remove(key: string): Promise<void> {
    return rm(this.path(key), { force: true });
  }

  get(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }
}
