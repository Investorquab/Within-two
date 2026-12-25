// The SDK's own bridge: it carries camera frames to the main process and signals back.
import '@smartspectra/node-sdk/preload';
import { contextBridge, ipcRenderer } from 'electron';
import type { Bridge } from './shared.ts';

const bridge: Bridge = {
  getAbout: () => ipcRenderer.invoke('about'),
  hasKey: () => ipcRenderer.invoke('has key'),
  saveKey: (text) => ipcRenderer.invoke('save key', text),
  forgetKey: () => ipcRenderer.invoke('forget key'),
  kept: () => ipcRenderer.invoke('kept'),
  keep: (entry) => ipcRenderer.invoke('keep', entry),
  forgetKept: () => ipcRenderer.invoke('forget kept'),
  pickCamera: (name) => ipcRenderer.invoke('pick camera', name),
  open: (place) => ipcRenderer.invoke('open', place),
  stayAwake: (on) => ipcRenderer.invoke('stay awake', on),
};
contextBridge.exposeInMainWorld('withinTwo', bridge);
