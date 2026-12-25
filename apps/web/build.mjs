// Builds the pages, then writes each one's words into its HTML so it reads without any script.
import fs from 'node:fs';
import { build } from 'vite';

const here = import.meta.dirname;
const configFile = `${here}/vite.config.ts`;
const out = `${here}/dist`;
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
const { LINKS, prerender } = await import(`${out}/.prerender/prerender.js`);
// Other sites want the full address of a link's picture.
for (const page of ['index', 'film', 'judges', 'terms', '404']) {
  const file = `${out}/${page}.html`;
  const html = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, html.replace('<!--page-->', () => prerender(page)).replaceAll('%SITE%', LINKS.site));
}
fs.rmSync(`${out}/.prerender`, { recursive: true });
// Everybody whose work is on these pages, with their licence, as those ask for.
const root = `${here}/../..`;
const licences = [
  ['Within Two', 'LICENSE'],
  ['React', 'node_modules/react/LICENSE'],
  ['Overpass, the lettering', 'node_modules/@fontsource/overpass/LICENSE'],
  ['The two recorded SmartSpectra sessions', 'packages/core/recording/LICENSE.txt'],
].map(([what, file]) => `${what}\n\n${fs.readFileSync(`${root}/${file}`, 'utf8').trim()}\n`);
fs.writeFileSync(`${out}/licences.txt`, licences.join(`\n${'-'.repeat(80)}\n\n`));
