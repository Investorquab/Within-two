import { loadPerson } from '@within-two/ui';

/** What stands in for a camera. */
export interface Film {
  stream: MediaStream;
  stop(): void;
}

/** The drawn person, filmed. `chest` says how far their chest has moved right now. */
export async function filmDrawing(chest: () => number): Promise<Film> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const draw = await loadPerson();
  draw(canvas, 0);
  const stream = canvas.captureStream(30);
  const timer = setInterval(() => draw(canvas, chest()), 33);
  return {
    stream,
    stop: () => {
      clearInterval(timer);
      for (const track of stream.getTracks()) track.stop();
    },
  };
}
