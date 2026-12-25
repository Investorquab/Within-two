/** A small bell made in code: a few tones that ring and fade. */
const TONES = [
  [1047, 0.34],
  [2093, 0.12],
  [3140, 0.05],
] as const;

export interface Chimes {
  /** Call it from a click: some browsers only allow sound that begins with one. */
  wake(): void;
  /** Twice when a minute is over. Once when one begins, or in the app when one was thrown away. */
  ring(times: 1 | 2): void;
  close(): void;
}

export function makeChimes(): Chimes {
  let audio: AudioContext | null = null;
  const strike = (context: AudioContext, at: number) => {
    for (const [hz, loud] of TONES) {
      const tone = context.createOscillator();
      const fade = context.createGain();
      tone.frequency.value = hz;
      fade.gain.setValueAtTime(0, at);
      fade.gain.linearRampToValueAtTime(loud, at + 0.008);
      fade.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
      tone.connect(fade).connect(context.destination);
      tone.start(at);
      tone.stop(at + 1.15);
    }
  };
  const wake = () => {
    try {
      audio ??= new AudioContext();
      void audio.resume();
    } catch {
      // No sound card. The dial flashes as well, so the moment isn't lost.
    }
    return audio;
  };
  return {
    wake,
    ring(times) {
      const context = wake();
      for (let i = 0; context && i < times; i++) strike(context, context.currentTime + 0.02 + i * 0.32);
    },
    close() {
      void audio?.close();
      audio = null;
    },
  };
}
