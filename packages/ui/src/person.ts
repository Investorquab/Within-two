/**
 * A drawn person who breathes, for the web page and for the app's demo. Wherever it appears, the
 * screen says it is a drawing.
 */
const WALL = '#c6d3e1';
const SKIN = '#a56c4b';
const SHADE = '#8a563a';
/** The jumper and its folds. */
const OATMEAL: Jumper = ['#d9d3c6', '#b9b2a2'];
export const MOSS: Jumper = ['#8f9b7a', '#6f7b5c'];
export type Jumper = readonly [wool: string, fold: string];

const svg = (inside: string, view = '-389 -60 1778 1000') =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="${view}">${inside}</svg>`)}`;

const BLUR =
  '<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>';

const NECK = 'M404,60C404,150 402,200 396,236C430,330 570,330 604,236C598,200 596,150 596,60Z';

const HEAD = svg(`<defs>${BLUR}<clipPath id="n"><path d="${NECK}"/></clipPath></defs>
  <path d="${NECK}" fill="${SKIN}"/>
  <g clip-path="url(#n)"><path d="M404,110C440,190 560,190 596,110L598,170C560,236 440,236 402,170Z" fill="${SHADE}" opacity=".75" filter="url(#b)"/></g>
  <path d="M330,-300C326,10 392,150 500,150C608,150 674,10 670,-300Z" fill="${SKIN}"/>
  <path d="M452,36C480,52 520,52 548,36" fill="none" stroke="${SHADE}" stroke-width="9" stroke-linecap="round"/>`);

const top = ([wool, fold]: Jumper) =>
  svg(`<defs>${BLUR}
  <linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".2"/></linearGradient>
  <pattern id="k" width="10" height="9" patternUnits="userSpaceOnUse"><path d="M0 0L5 5L10 0" fill="none" stroke="#000" stroke-opacity=".07" stroke-width="2"/></pattern>
  <clipPath id="c"><path d="M-800,1400L-800,860C-420,520 60,340 318,272C352,262 382,246 396,214C430,300 570,300 604,214C618,246 648,262 682,272C940,340 1420,520 1800,860L1800,1400Z"/></clipPath></defs>
  <g clip-path="url(#c)"><rect x="-800" y="200" width="2600" height="1200" fill="${wool}"/>
  <g filter="url(#b)" fill="none" stroke="${fold}" stroke-linecap="round"><path d="M262,330C214,470 196,700 214,1100" stroke-width="34"/><path d="M738,330C786,470 804,700 786,1100" stroke-width="40"/><path d="M330,560C430,625 560,622 676,548" stroke-width="22" opacity=".7"/><path d="M300,760C430,820 590,812 720,740" stroke-width="26" opacity=".7"/><path d="M420,420C460,470 540,470 590,418" stroke-width="16" opacity=".6"/></g>
  <rect x="-800" y="200" width="2600" height="1200" fill="url(#k)"/><rect x="-800" y="200" width="2600" height="1200" fill="url(#l)"/></g>
  <path d="M394,212C428,306 572,306 606,212" fill="none" stroke="${fold}" stroke-width="30"/>`);

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The drawing did not load'));
    image.src = src;
  });

/** Draws the person at one moment. `chest` runs from 0 (breathed out) to 1 (breathed in). */
export type DrawPerson = (canvas: HTMLCanvasElement, chest: number) => void;

export async function loadPerson(jumper = OATMEAL): Promise<DrawPerson> {
  const [head, body] = await Promise.all([load(HEAD), load(top(jumper))]);
  return (canvas, chest) => {
    const { width: w, height: h } = canvas;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    pen.fillStyle = WALL;
    pen.fillRect(0, 0, w, h);
    pen.drawImage(head, 0, 0 - chest * h * 0.004, w, h);
    // The top grows from the waist: up at the shoulders, and a little wider.
    const taller = 1 + chest * 0.034;
    const wider = 1 + chest * 0.016;
    pen.drawImage(body, (w - w * wider) / 2, h - h * taller, w * wider, h * taller);
  };
}

/** How full the chest is at a moment, for breaths whose tops are at the given seconds. */
export function chestAt(tops: number[], at: number): number {
  const i = tops.findIndex((top) => top > at);
  const right = i === -1 ? (tops.at(-1) ?? 0) + 4 : (tops[i] as number);
  const left = i === -1 ? (tops.at(-1) ?? 0) : (tops[i - 1] ?? right - 4);
  return (1 + Math.cos((2 * Math.PI * (at - left)) / (right - left))) / 2;
}
