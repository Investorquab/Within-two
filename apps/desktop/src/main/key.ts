import fs from 'node:fs';
import type { KeySaved } from './shared.ts';

/** The part of Electron's safeStorage this needs. */
export interface Safe {
  isEncryptionAvailable(): boolean;
  encryptString(text: string): Buffer;
  decryptString(sealed: Buffer): string;
  getSelectedStorageBackend?(): string;
}

/**
 * Keeps the Presage key encrypted with the operating system's own store. Where there is none, the
 * key is only held until the app closes: it is never written down in the clear.
 */
export class KeyStore {
  #held: string | null = null;

  constructor(
    private readonly file: string,
    private readonly safe: Safe,
  ) {}

  save(text: string): KeySaved {
    const key = text.trim().replace(/^["']|["']$/g, '');
    if (!/^[\x21-\x7e]{8,300}$/.test(key)) return 'not a key';
    this.#held = key;
    if (!this.#canSeal()) return 'for now';
    try {
      fs.writeFileSync(this.file, this.safe.encryptString(key), { mode: 0o600 });
      return 'saved';
    } catch {
      return 'for now';
    }
  }

  read(): string | null {
    if (this.#held) return this.#held;
    if (!this.#canSeal() || !fs.existsSync(this.file)) return null;
    try {
      this.#held = this.safe.decryptString(fs.readFileSync(this.file));
    } catch {
      // Sealed for another Windows user, or damaged. Asking again is the only way forward.
    }
    return this.#held;
  }

  forget(): void {
    this.#held = null;
    fs.rmSync(this.file, { force: true });
  }

  /** On Linux without a keyring, Electron falls back to a fixed password, which protects nothing. */
  #canSeal(): boolean {
    return this.safe.isEncryptionAvailable() && this.safe.getSelectedStorageBackend?.() !== 'basic_text';
  }
}
