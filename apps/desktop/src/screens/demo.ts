import { chestAt, type DrawPerson, loadPerson } from '@within-two/ui';
import type { Clock, Listener, Source, Trouble } from './source.ts';
import { HELP } from './words.ts';

/** Seconds someone who walked off stays away. */
const AWAY = 20;

/**
 * A drawing that breathes and a made-up signal, so every screen can be seen without a camera, a key
 * or a connection. The screens always say so. It also plays the things that go wrong, for the tests.
 */
export class DemoSource implements Source {
  #tops: number[] = [];
  #gap = 3.55;
  #from: number;
  #sentTo: number;
  #ratedTo: number;
  /** When they walked off, until they are back. */
  #left: number | null = null;
  #stopped = false;
  #timers: ReturnType<typeof setInterval>[] = [];
  #stream: MediaStream | null = null;

  constructor(
    private readonly clock: Clock,
    private readonly scene = '',
  ) {
    this.#from = clock.now();
    this.#sentTo = this.#from;
    this.#ratedTo = this.#from;
  }

  async start(listener: Listener): Promise<void> {
    const trouble = this.scene.replace('-', ' ');
    if (Object.hasOwn(HELP, trouble)) {
      listener.trouble(trouble as Trouble);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const draw: DrawPerson = await loadPerson();
    if (this.#stopped) return;
    draw(canvas, 0);
    this.#from = this.#sentTo = this.#ratedTo = this.clock.now();
    this.#tops = [this.#from + 1.5];
    this.#stream = canvas.captureStream(30);
    listener.picture(this.#stream);
    this.#timers = [
      setInterval(() => draw(canvas, chestAt(this.#tops, this.clock.now())), 33),
      setInterval(() => this.#send(listener), 100),
    ];
  }

  async stop(): Promise<void> {
    this.#stopped = true;
    for (const timer of this.#timers) clearInterval(timer);
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    this.#timers = [];
    this.#stream = null;
  }

  /** The person in the demo breathes more slowly once they've been told, like most people in the studies. */
  minute(index: number): void {
    if (index === 1) this.#gap = 4.25;
    if (this.scene === 'leaves') this.#left = this.clock.now();
  }

  #send(listener: Listener): void {
    const now = this.clock.now();
    while ((this.#tops.at(-1) as number) < now + 8) {
      // Real breathing is never even. This wanders in a fixed way, so a demo always plays out the same.
      const n = this.#tops.length;
      const wander = 0.35 * Math.sin(n * 2.1) + 0.2 * Math.sin(n * 0.7);
      this.#tops.push((this.#tops.at(-1) as number) + this.#gap + wander);
    }
    if (this.#left !== null && now - this.#left > AWAY) this.#left = null;
    if (this.#left !== null) {
      listener.framing('no face');
      this.#sentTo = this.#ratedTo = now;
      return;
    }
    listener.framing(this.scene === 'dark' ? 'too dark' : 'ok');

    const upperTrace = [];
    for (let at = this.#sentTo + 1 / 30; at <= now; at += 1 / 30) {
      upperTrace.push({ timestamp: at * 1e6, value: 2 * chestAt(this.#tops, at) - 1 });
      this.#sentTo = at;
    }
    const rate = [];
    for (let at = this.#ratedTo + 1; at <= now; at += 1) {
      const seen = this.#tops.filter((top) => top > at - 30 && top <= at);
      const value = (60 * (seen.length - 1)) / ((seen.at(-1) ?? 1) - (seen[0] ?? 0) || 1);
      const settled = at - this.#from > 30;
      const confidence = !settled ? 0 : this.scene === 'unsure' ? 52 : 88;
      rate.push({ timestamp: at * 1e6, value, confidence });
      this.#ratedTo = at;
    }
    listener.breathing({ upperTrace, rate });
  }
}
