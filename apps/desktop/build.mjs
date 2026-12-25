// Builds the three parts of the app: main process, preload and screens.
import react from '@vitejs/plugin-react';
import { build as bundle } from 'esbuild';
import { build as screens } from 'vite';

const here = import.meta.dirname;
const node = { bundle: true, platform: 'node', format: 'cjs', target: 'node22', logLevel: 'warning' };

await bundle({
  ...node,
  entryPoints: [`${here}/src/main/index.ts`],
  outfile: `${here}/dist/main.cjs`,
  external: ['electron', 'koffi', '@smartspectra/*'],
});
// A sandboxed preload can only load Electron, so the SDK's own bridge is bundled into it.
await bundle({
  ...node,
  entryPoints: [`${here}/src/main/preload.ts`],
  outfile: `${here}/dist/preload.cjs`,
  external: ['electron'],
});
await screens({
  configFile: false,
  root: `${here}/src/screens`,
  plugins: [react()],
  logLevel: 'warn',
  build: {
    outDir: `${here}/dist/screens`,
    emptyOutDir: true,
    target: 'chrome140',
    assetsInlineLimit: 0,
    // It's read from the disk, so one large file is no slower than several.
    chunkSizeWarningLimit: 1000,
  },
});
