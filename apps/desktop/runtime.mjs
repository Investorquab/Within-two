// Copies Microsoft's C++ runtime into build/runtime, for the PCs that don't have it already. The
// SmartSpectra SDK needs it. Run on Windows with Visual Studio's C++ tools before making the installer.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const vswhere = path.join(process.env['ProgramFiles(x86)'], 'Microsoft Visual Studio/Installer/vswhere.exe');
const found = execFileSync(
  vswhere,
  ['-latest', '-products', '*', '-find', 'VC\\Redist\\MSVC\\*\\x64\\Microsoft.VC*.CRT\\*.dll'],
  { encoding: 'utf8' },
);
const files = found.split(/\r?\n/).filter(Boolean).sort();
const newest = path.dirname(files.at(-1) ?? '');
const into = path.join(import.meta.dirname, 'build/runtime');

fs.rmSync(into, { recursive: true, force: true });
fs.mkdirSync(into, { recursive: true });
for (const file of files.filter((each) => path.dirname(each) === newest)) {
  fs.copyFileSync(file, path.join(into, path.basename(file)));
}
const names = fs.readdirSync(into);
for (const needed of ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'concrt140.dll']) {
  if (!names.includes(needed)) throw new Error(`${needed} is missing from ${newest}`);
}
console.log(`${newest}\n  ${names.join('\n  ')}`);
