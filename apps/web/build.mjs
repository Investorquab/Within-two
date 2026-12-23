// Builds the pages, then writes each one's words into its HTML so it reads without any script.
import fs from 'node:fs';
import { build } from 'vite';

const here = import.meta.dirname;
const configFile = `${here}/vite.config.ts`;
const out = process.env.OUT ?? `${here}/dist`;
// Other sites want the full address of a link's picture.
const site = process.env.SITE ?? 'https://within-two.vercel.app';
await build({ configFile, logLevel: 'warn' });
await build({
  configFile,
  logLevel: 'warn',
  build: {
    ssr: `${here}/src/prerender.tsx`,
    outDir: `${out}/.prerender`,
    rolldownOptions: { input: `${here}/src/prerender.tsx` },
  },
  ssr: { noExternal: true },
});
const { prerender } = await import(`${out}/.prerender/prerender.js`);
for (const page of ['index', 'judges', 'terms', '404']) {
  const file = `${out}/${page}.html`;
  const html = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, html.replace('<!--page-->', () => prerender(page)).replaceAll('%SITE%', site));
}
fs.rmSync(`${out}/.prerender`, { recursive: true });
