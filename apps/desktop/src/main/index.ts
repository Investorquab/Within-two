import path from 'node:path';
import {
  app,
  BrowserWindow,
  type IpcMainInvokeEvent,
  ipcMain,
  Menu,
  powerSaveBlocker,
  protocol,
  safeStorage,
  screen,
  session,
  shell,
} from 'electron';
import { CameraFile } from './cameraFile.ts';
import { KeptFile } from './keptFile.ts';
import { KeyStore } from './key.ts';
import { HOME, servePage } from './pages.ts';
import { connectSdk, sdkAtRest } from './sdk.ts';
import { type About, ON_A_MAC, PLACES } from './shared.ts';

const demo = process.argv.includes('--demo');
/** What follows `--name=` on the command line. Only the demo listens. */
const option = (name: string) =>
  demo ? process.argv.find((word) => word.startsWith(`--${name}=`))?.slice(name.length + 3) : undefined;
const speed = Math.min(60, Math.max(1, Number(option('speed')) || 1));
const scene = option('scene') ?? '';

app.setName('Within Two');
// Two copies would fight over the camera.
if (!app.requestSingleInstanceLock()) app.quit();
if (process.platform !== 'darwin') Menu.setApplicationMenu(null);

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);

app.whenReady().then(async () => {
  // Without "persist:" in its name, a session has no folder. In one that has, Chromium moves big recordings
  // into a file when memory runs short, and the person on camera was promised that this never happens.
  const memory = session.fromPartition('memory');
  // Left alone, Electron fetches a spelling dictionary from Google the first time it starts. Turning
  // the checker off is too late to stop that; having no languages isn't, if it comes before anything else.
  for (const each of [session.defaultSession, memory]) each.setSpellCheckerLanguages([]);

  const folder = app.getPath('userData');
  const key = new KeyStore(path.join(folder, 'presage-key'), safeStorage);
  const kept = new KeptFile(path.join(folder, 'kept-counts.json'));
  const camera = new CameraFile(path.join(folder, 'camera.txt'));

  memory.protocol.handle('app', (request) => servePage(request.url, path.join(__dirname, 'screens')));

  // The camera picture is the only thing a page may ask for, and only our own page.
  const ours = (url: string | undefined) => url?.startsWith(HOME) ?? false;
  memory.setPermissionCheckHandler(
    (_page, permission, origin, details) =>
      permission === 'media' && ours(origin) && details.mediaType !== 'audio',
  );
  memory.setPermissionRequestHandler((_page, permission, answer, details) => {
    const types = 'mediaTypes' in details ? (details.mediaTypes ?? []) : [];
    answer(permission === 'media' && ours(details.requestingUrl) && types.join() === 'video');
  });

  // The page has no business on the network. The SDK does its own talking, from this process.
  memory.webRequest.onBeforeRequest((request, answer) => {
    answer({ cancel: !/^(app|blob|data|devtools):/.test(request.url) });
  });
  // WebRTC goes around that check. Below it's told to use nothing but a proxy, and this one isn't there.
  await memory.setProxy({
    proxyRules: 'http://127.0.0.1:1',
    proxyBypassRules: '<-loopback>',
  });

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const win = new BrowserWindow({
    width: Math.min(1360, width),
    height: Math.min(860, height),
    minWidth: 960,
    minHeight: 560,
    show: false,
    backgroundColor: '#a8c6e8',
    title: 'Within Two',
    webPreferences: {
      session: memory,
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required',
      spellcheck: false,
      // A minute is a minute, even if something else is in front of the window.
      backgroundThrottling: false,
    },
  });
  const about: Omit<About, 'camera'> = {
    version: app.getVersion(),
    platform: process.platform,
    demo,
    speed,
    scene,
    sdkProblem: demo ? null : connectSdk(win, () => key.read()),
  };

  const answer = (name: string, reply: (value: unknown) => unknown) =>
    ipcMain.handle(name, (event: IpcMainInvokeEvent, value: unknown) => {
      if (event.senderFrame !== win.webContents.mainFrame || !ours(event.senderFrame?.url)) {
        throw new Error('Not from our page');
      }
      return reply(value);
    });
  answer('about', () => ({ ...about, camera: camera.read() }));
  answer('has key', () => key.read() !== null);
  answer('save key', (text) => key.save(String(text)));
  answer('forget key', () => key.forget());
  answer('kept', () => kept.list());
  answer('keep', (entry) => kept.add(entry));
  answer('forget kept', () => kept.clear());
  answer('pick camera', (name) => camera.save(name));
  answer('open', (place) => {
    if (place === 'camera settings' && process.platform === 'darwin') return shell.openExternal(ON_A_MAC);
    const url = Object.hasOwn(PLACES, String(place)) ? PLACES[place as keyof typeof PLACES] : null;
    if (url) return shell.openExternal(url);
  });
  let blocker: number | null = null;
  const stayAwake = (on: boolean) => {
    if (blocker !== null) powerSaveBlocker.stop(blocker);
    blocker = on ? powerSaveBlocker.start('prevent-display-sleep') : null;
  };
  answer('stay awake', (on) => stayAwake(on === true));

  // The window only ever shows our own page.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');

  // A page that crashes leaves a dead window. Start it again, unless that is what just made it crash.
  let restarted = 0;
  win.webContents.on('render-process-gone', () => {
    stayAwake(false);
    if (win.isDestroyed() || Date.now() - restarted < 5000) return;
    restarted = Date.now();
    win.reload();
  });
  win.once('ready-to-show', () => win.show());
  app.on('second-instance', () => {
    if (win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  void win.loadURL(`${HOME}index.html`);
});

app.on('window-all-closed', () => app.quit());

// Closing the window in the middle of a session ends that session, and the app has to stay until it's over.
let over = false;
app.on('will-quit', (event) => {
  if (over) return;
  event.preventDefault();
  // Whoever starts the app again in the meantime gets a new one.
  app.releaseSingleInstanceLock();
  void sdkAtRest().then(() => {
    over = true;
    // A turn later, because Electron may not be done yet with calling this one off.
    setImmediate(() => app.quit());
  });
});
