import path from 'node:path';
import { app, type BrowserWindow, ipcMain } from 'electron';
import { easeCalls } from './calls.ts';
import { guarded, type PortMessage } from './guard.ts';

const LIBRARY: Record<string, string> = {
  win32: 'smartspectra_capi.dll',
  linux: 'libsmartspectra_capi.so',
  darwin: 'libsmartspectra_capi.dylib',
};

/**
 * Sets a variable where C libraries look for it. On Windows they read a copy that was made before any
 * of this code ran, so it has to be set there as well.
 */
function setForLibraries(name: string, value: string): void {
  process.env[name] = value;
  if (process.platform !== 'win32') return;
  const { load } = require('koffi') as typeof import('koffi');
  load('ucrtbase.dll').func('int _putenv_s(const char *name, const char *value)')(name, value);
}

let sessionsOver = async () => {};
/** Waits until the SDK has ended every session, but no longer than five seconds. */
export async function sdkAtRest(): Promise<void> {
  const late = new Promise((done) => setTimeout(done, 5000, 'late'));
  if ((await Promise.race([sessionsOver(), late])) === 'late') console.error("SmartSpectra: didn't stop");
}

/** Connects a window to the SmartSpectra SDK. Returns why it couldn't, or null when it's ready. */
export function connectSdk(win: BrowserWindow, readKey: () => string | null): string | null {
  if (app.isPackaged) {
    // Native libraries can't be loaded from inside the app's archive, so the installer puts them beside it.
    process.env.SMARTSPECTRA_CAPI_PATH = path.join(
      process.resourcesPath,
      'smartspectra',
      LIBRARY[process.platform] ?? '',
    );
  }
  try {
    // Left alone, Presage's library writes log files named after the computer and the person using it. The
    // SDK has a setting for that, but the part that serves Electron drops it, so ask the library itself.
    setForLibraries('GLOG_logtostderr', '1');
    sessionsOver = easeCalls(require('koffi'));
    const { bindSmartSpectraIpc } =
      require('@smartspectra/node-sdk/main') as typeof import('@smartspectra/node-sdk/main');
    // Listeners run in the order they were added, so this one sees the port before the SDK does.
    ipcMain.on('smartspectra:attach', (event) => {
      const [port] = event.ports;
      if (!port) return;
      const on = port.on.bind(port) as (
        name: string,
        listener: (message: PortMessage) => void,
      ) => typeof port;
      port.on = ((name: string, listener: (message: PortMessage) => void) =>
        on(name, (message) => {
          // The other event, "close", comes without a message. The SDK ends the session then.
          if (name !== 'message') return listener(message);
          const allowed = guarded(message, readKey());
          if (allowed) listener(allowed);
        })) as typeof port.on;
    });
    let problem: string | null = null;
    bindSmartSpectraIpc(win, {
      logger: (level, text) => {
        if (level !== 'info') console.error(`SmartSpectra: ${text}`);
        if (/preconfigure failed/.test(text)) problem = text;
      },
    });
    return problem;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
