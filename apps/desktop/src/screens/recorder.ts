/** One minute of video, held in memory. */
export interface Take {
  url: string;
  /** Seconds of video before the minute begins. */
  lead: number;
}

const TYPES = ['video/webm;codecs=vp8', 'video/webm'];

/** Records each minute into memory. Nothing is ever written to a file. */
export class Recorder {
  readonly takes: (Take | null)[] = [];
  #running: MediaRecorder | null = null;
  #index = 0;

  start(stream: MediaStream, index: number): void {
    this.#end();
    this.drop(index);
    this.#index = index;
    try {
      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
      const parts: Blob[] = [];
      const pressed = performance.now();
      let began = pressed;
      recorder.onstart = () => {
        began = performance.now();
      };
      recorder.ondataavailable = (event) => parts.push(event.data);
      recorder.onstop = () => {
        // Dropped while it was still running: let the pieces go.
        if (this.#running !== recorder) return;
        this.#running = null;
        this.takes[index] = {
          url: URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })),
          lead: (pressed - began) / 1000,
        };
      };
      recorder.start(1000);
      this.#running = recorder;
    } catch {
      // No video this time. The breaths are still marked on the dial.
      this.#running = null;
    }
  }

  stop(): void {
    if (this.#running?.state === 'recording') this.#running.stop();
  }

  drop(index: number): void {
    if (this.#index === index) this.#end();
    const take = this.takes[index];
    if (take) URL.revokeObjectURL(take.url);
    this.takes[index] = null;
  }

  dropAll(): void {
    this.#end();
    this.takes.forEach((_, index) => {
      this.drop(index);
    });
    this.takes.length = 0;
  }

  #end(): void {
    const recorder = this.#running;
    this.#running = null;
    if (recorder?.state === 'recording') recorder.stop();
  }
}
