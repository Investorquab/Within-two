// Turns a film of someone breathing into a clip for the web page.
//
//   PRESAGE_KEY=... node scripts/mark.ts film.mp4 --name first --seconds 20 --out clips
//
// Presage watches the whole film and finds the breaths. The clip is the stretch that begins and ends most
// clearly between two breaths, cut off below the chin, without sound. --after 40 only looks beyond the first
// 40 seconds. What Presage said about the breathing, and where the chin was, is kept next to the film, so
// cutting again doesn't ask it twice.
//
// It needs ffmpeg. GitHub runs it in .github/workflows/mark.yml, so the key never leaves GitHub.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  decodeMetrics,
  MetricType,
  ProcessingStatus,
  SmartSpectraSDK,
  SmartSpectraErrorCode as Trouble,
} from '@smartspectra/node-sdk';
import { type BreathingMessage, type Signal, SignalLog } from '@within-two/core';
import { belowChin, chooseCut, type Face, whereabouts } from './cut.ts';

const FPS = 30;
/** Presage reports these about a single frame. Every other error ends the session. */
const PASSING: number[] = [
  Trouble.kFrameConversionFailed,
  Trouble.kNonMonotonicTimestamp,
  Trouble.kTimestampGap,
];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string', default: 'clip' },
    seconds: { type: 'string', default: '20' },
    after: { type: 'string', default: '0' },
    out: { type: 'string', default: 'clips' },
  },
});
const film = positionals[0];
const seconds = Number(options.seconds);
if (!film || !(seconds > 0) || !/^[\w-]+$/.test(options.name)) {
  throw new Error(
    'Usage: node scripts/mark.ts film.mp4 --name first --seconds 20 [--after 40] [--out clips]',
  );
}

interface Seen {
  signal: Signal;
  faces: Face[];
}

const ffmpeg = (...args: string[]) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const out = (ending: string) => path.join(options.out, `${options.name}${ending}`);

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-mark-'));
try {
  fs.mkdirSync(options.out, { recursive: true });
  // Phones film at an uneven speed and sideways. This makes it even and upright, so a second in the
  // signal is the same second in the clip.
  const even = path.join(work, 'even.mp4');
  const steady = `fps=${FPS},scale='min(1920,iw)':-2,format=yuv420p`;
  ffmpeg('-i', film, '-vf', steady, '-an', '-map_metadata', '-1', '-crf', '14', '-preset', 'veryfast', even);
  const { width, height, length } = measure(even);

  const kept = `${film}.signal.json`;
  const seen: Seen = fs.existsSync(kept)
    ? JSON.parse(fs.readFileSync(kept, 'utf8'))
    : await watch(even, length);
  fs.writeFileSync(kept, JSON.stringify(seen));

  const cut = chooseCut(seen.signal, seconds, Number(options.after));
  if (!cut) throw new Error(`No ${seconds} seconds that the camera was sure of. It has to be filmed again.`);
  const { start, breaths, rate } = cut;
  const during = seen.faces.filter(({ at }) => at > start - 1 && at < start + seconds + 1);
  const { x, y, size } = belowChin(during, { width, height });

  const shape = `crop=${size}:${size}:${x}:${y},scale='min(720,iw)':-2`;
  const stretch = ['-ss', start.toFixed(3), '-i', even, '-t', String(seconds)];
  const web = ['-crf', '23', '-preset', 'slow', '-movflags', '+faststart'];
  ffmpeg(...stretch, '-vf', shape, '-an', '-map_metadata', '-1', ...web, out('.mp4'));
  ffmpeg('-i', out('.mp4'), '-frames:v', '1', '-q:v', '4', out('.jpg'));
  const measured = {
    rate: round(rate),
    sdk: SmartSpectraSDK.version,
    on: new Date().toISOString().slice(0, 10),
  };
  fs.writeFileSync(
    out('.json'),
    `${JSON.stringify({ seconds, tops: breaths.map(round), measured }, null, 2)}\n`,
  );
  console.log(`${breaths.length} breaths in ${seconds} seconds, from second ${round(start)} of the film.`);
  console.log(`Presage's own rate there: ${round(rate)} a minute. Tops at ${breaths.map(round).join(', ')}.`);
  console.log(`Shown: ${size} by ${size} pixels out of ${width} by ${height}, from row ${y} down.`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

function round(x: number): number {
  return Math.round(x * 100) / 100;
}

function measure(file: string): { width: number; height: number; length: number } {
  const entries = 'stream=width,height:format=duration';
  const args = ['-v', 'error', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'json', file];
  const { streams, format } = JSON.parse(execFileSync('ffprobe', args, { encoding: 'utf8' }));
  return { ...streams[0], length: Number(format.duration) };
}

/** Has Presage watch a film, no faster than it was filmed, and writes down what it says. */
async function watch(file: string, length: number): Promise<Seen> {
  const apiKey = process.env.PRESAGE_KEY;
  if (!apiKey) throw new Error('Set PRESAGE_KEY to your Presage key.');
  const log = new SignalLog();
  const faces: Face[] = [];
  const sdk = new SmartSpectraSDK({
    apiKey,
    enableTelemetry: false,
    requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE, MetricType.FACE_LANDMARKS],
  });
  sdk.on('metrics', (buffer, stamp) => {
    const { breathing, face } = decodeMetrics(buffer) as {
      breathing?: BreathingMessage | null;
      face?: {
        landmarks?: { timestamp?: unknown; value?: { x?: number; y?: number }[] | null }[] | null;
      } | null;
    };
    log.add(breathing, stamp / 1e6);
    for (const { timestamp, value } of face?.landmarks ?? []) {
      const points = (value ?? []).map(({ x = 0, y = 0 }) => ({ x, y }));
      const where = whereabouts(Number(timestamp ?? stamp) / 1e6, points);
      if (where) faces.push(where);
    }
  });
  const hints = new Map<string, number>();
  sdk.on('validationStatus', (_code, _stamp, hint) => hints.set(hint, (hints.get(hint) ?? 0) + 1));
  const over = new Promise<void>((done, fail) => {
    let running = false;
    sdk.on('processingStatus', (status) => {
      if (status === ProcessingStatus.kRunning) running = true;
      else if (running && status === ProcessingStatus.kIdle) done();
    });
    sdk.on('error', (code, message) => {
      if (!PASSING.includes(code)) fail(new Error(`Presage stopped with error ${code}: ${message}`));
    });
    const patience = 2 * length + 60;
    setTimeout(
      () => fail(new Error(`Presage took longer than ${Math.round(patience)} seconds.`)),
      patience * 1000,
    ).unref();
  });
  try {
    sdk.useFile(file, { interframeDelayMs: Math.floor(1000 / FPS) });
    sdk.start();
    await over;
  } finally {
    await sdk.destroy();
  }
  console.log(`Presage watched ${Math.round(length)} seconds:`, Object.fromEntries(hints));
  return { signal: { trace: log.trace, rates: log.rates }, faces };
}
