// Asks for the web page the way a stranger would. Until its release they have to be sent to a login.
// After it they have to get every page, with the headers that keep it safe.
import fs from 'node:fs';
import path from 'node:path';
import { LINKS, RELEASED } from '../apps/web/src/links.ts';

const problems: string[] = [];
const check = (what: string, right: boolean) => {
  console.log(`${right ? 'ok ' : 'NOT'}  ${what}`);
  if (!right) problems.push(what);
};
const ask = (address: string) => fetch(address, { redirect: 'manual' });

// Other addresses that show the same page.
const addresses = [LINKS.site, ...process.argv.slice(2)];
for (const address of RELEASED ? [] : addresses) {
  const answer = await ask(address);
  const to = answer.headers.get('location') ?? '';
  const body = await answer.text();
  check(
    `${address} asks for a login (${answer.status} ${to.split('?')[0]})`,
    (answer.status === 401 || to.startsWith('https://vercel.com/')) && !body.includes('Count my breathing'),
  );
}

if (RELEASED) {
  const settings = path.resolve(import.meta.dirname, '../apps/web/vercel.json');
  const [{ headers }] = JSON.parse(fs.readFileSync(settings, 'utf8')).headers;
  const pages = { '/': 'Count my breathing', '/judges': 'For judges', '/terms': 'Terms and privacy' };
  for (const [page, title] of Object.entries(pages)) {
    const answer = await ask(new URL(page, LINKS.site).href);
    check(`${page} answers`, answer.status === 200 && (await answer.text()).includes(`<h1>${title}</h1>`));
    for (const { key, value } of headers) check(`${page} sends ${key}`, answer.headers.get(key) === value);
  }
  for (const link of [LINKS.code, LINKS.installer]) {
    check(`${link} can be opened`, (await fetch(link, { method: 'HEAD' })).ok);
  }
}
process.exitCode = problems.length ? 1 : 0;
