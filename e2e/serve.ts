// Serves the built web page the way Vercel does: the same headers, and addresses without ".html".
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

interface Rule {
  source: string;
  headers: { key: string; value: string }[];
}
const { headers: rules }: { headers: Rule[] } = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../apps/web/vercel.json'), 'utf8'),
);
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.vtt': 'text/vtt',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** Serves the built page in a folder, on any free port unless told which. */
export async function serve(folder: string, port = 0) {
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(`http://localhost${request.url}`);
    for (const { source, headers } of rules) {
      if (!new RegExp(`^${source}$`).test(pathname)) continue;
      for (const { key, value } of headers) response.setHeader(key, value);
    }
    const asked = path.join(folder, path.normalize(decodeURIComponent(pathname)));
    const file = [asked, `${asked}.html`, path.join(asked, 'index.html')].find(
      (name) => name.startsWith(folder) && fs.statSync(name, { throwIfNoEntry: false })?.isFile(),
    );
    const found = file ?? path.join(folder, '404.html');
    const { size } = fs.statSync(found);
    // A browser asks for a film piece by piece.
    const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '') ?? [];
    const start = Number(from ?? 0);
    const end = to ? Math.min(Number(to), size - 1) : size - 1;
    response.statusCode = file ? (from ? 206 : 200) : 404;
    if (from) response.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Content-Length', end - start + 1);
    response.setHeader('Content-Type', TYPES[path.extname(found)] ?? 'application/octet-stream');
    fs.createReadStream(found, { start, end }).pipe(response);
  });
  await new Promise<void>((ready) => server.listen(port, '127.0.0.1', ready));
  const { port: open } = server.address() as AddressInfo;
  return {
    address: `http://127.0.0.1:${open}/`,
    close: () => new Promise((done) => server.close(done).closeAllConnections()),
  };
}

if (import.meta.main) {
  const { address } = await serve(path.resolve(import.meta.dirname, '../apps/web/dist'), 4173);
  console.log(address);
}
