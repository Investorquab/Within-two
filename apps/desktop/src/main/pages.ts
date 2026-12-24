import fs from 'node:fs/promises';
import path from 'node:path';

export const HOME = 'app://within-two/';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** Nothing from outside the app, and no connections: the SDK talks to Presage from the main process. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  'media-src blob:',
  // The SDK may start a worker it makes itself, and asks for this in its README.
  'worker-src blob:',
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** Serves the built screens, and only those. */
export async function servePage(url: string, folder: string): Promise<Response> {
  try {
    const { host, pathname } = new URL(url);
    const file = path.resolve(folder, `.${path.posix.normalize(decodeURIComponent(pathname))}`);
    const type = TYPES[path.extname(file)];
    const inside = file.startsWith(path.resolve(folder) + path.sep);
    if (host !== 'within-two' || !inside || !type) return missing();
    return new Response(new Uint8Array(await fs.readFile(file)), {
      headers: {
        'content-type': type,
        'content-security-policy': POLICY,
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
      },
    });
  } catch {
    return missing();
  }
}

const missing = () => new Response('Not found', { status: 404 });
