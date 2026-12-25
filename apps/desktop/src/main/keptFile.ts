import fs from 'node:fs';
import { type Kept, readKept } from '@within-two/core';

const MOST = 200;

/** The kept counts, as a small file of days and numbers. */
export class KeptFile {
  constructor(private readonly file: string) {}

  list(): Kept[] {
    try {
      const all: unknown = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return Array.isArray(all) ? all.map(readKept).filter((k) => k !== null) : [];
    } catch {
      return [];
    }
  }

  /** Says whether it was kept. A full disk is reason enough for it not to be. */
  add(entry: unknown): boolean {
    const kept = readKept(entry);
    if (!kept) return false;
    const all = [...this.list(), kept].slice(-MOST);
    try {
      // Written beside the old file first, so a crash halfway can't lose what was there.
      fs.writeFileSync(`${this.file}.new`, JSON.stringify(all));
      fs.renameSync(`${this.file}.new`, this.file);
      return true;
    } catch {
      // The screen says that nothing was kept. Then it can't stay beside the old file either.
      try {
        fs.rmSync(`${this.file}.new`, { force: true });
      } catch {}
      return false;
    }
  }

  clear(): void {
    // Left there if the app ever stopped halfway through saving. It goes first: if it can't, the counts
    // are still on the screen, and so is the button.
    fs.rmSync(`${this.file}.new`, { force: true });
    fs.rmSync(this.file, { force: true });
  }
}
