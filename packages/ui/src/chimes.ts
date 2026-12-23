/** A small bell made in code: a few tones that ring and fade. */
const TONES = [
  [1047, 0.34],
  [2093, 0.12],
  [3140, 0.05],
] as const;

export interface Chimes {
  /** Once to start, twice to end. */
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
  return {
    ring(times) {
      try {
        audio ??= new AudioContext();
        void audio.resume();
        for (let i = 0; i < times; i++) strike(audio, audio.currentTime + 0.02 + i * 0.32);
      } catch {
        // No sound card. The dial flashes as well, so the moment isn't lost.
      }
    },
    close() {
      void audio?.close();
      audio = null;
    },
  };
}
