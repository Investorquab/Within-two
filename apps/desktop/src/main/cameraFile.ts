import fs from 'node:fs';

/** Longer than any camera's name. */
const LONGEST = 200;

/** The name of the camera picked in Settings. The page can't remember it, because it keeps nothing itself. */
export class CameraFile {
  constructor(private readonly file: string) {}

  read(): string | null {
    try {
      return fs.readFileSync(this.file, 'utf8').slice(0, LONGEST) || null;
    } catch {
      return null;
    }
  }

  /** On a full disk, the choice lasts until the app closes. */
  save(name: unknown): void {
    try {
      if (typeof name === 'string' && name) fs.writeFileSync(this.file, name.slice(0, LONGEST));
      else fs.rmSync(this.file, { force: true });
    } catch {}
  }
}
