import { memo, type ReactNode } from 'react';

/** A point on the dial: `r` from the centre, `at` seconds round from the top. */
const point = (r: number, at: number): string => {
  const turn = (at / 60) * 2 * Math.PI;
  return `${(r * Math.sin(turn)).toFixed(2)},${(-r * Math.cos(turn)).toFixed(2)}`;
};

const SECONDS = Array.from({ length: 60 }, (_, i) => i);
const NUMBERS = Array.from({ length: 12 }, (_, i) => (i + 1) * 5);

export interface DialProps {
  /** What a person who can't see the dial should know. */
  label: string;
  /** Where the red hand points, in seconds. No hand when left out. */
  at?: number;
  /** Seconds at which there is a mark on the rim, one for each breath. */
  marks?: number[];
  /** Seconds at which the learner pressed a button. A dot each, further in than the marks. */
  presses?: number[];
  /** The chest's movement, as seconds and heights from 0 to 1. It is drawn where the numbers were. */
  wave?: [at: number, height: number][];
  /** Only what comes before this second is drawn. */
  shownTo?: number;
  /** Shades the first 15 seconds. */
  shortcut?: boolean;
  /** Draws a line along the part of the minute that is counted. */
  until?: number;
  /** Turns the hour and minute hands on, as parts of a full turn. */
  time?: { hour: number; minute: number };
  /** Lights the rim for a moment, so a chime can be seen too. */
  flash?: boolean;
  /** Whatever sits in the middle: the picture, a number, a few words. */
  children?: ReactNode;
}

/**
 * The nurse's fob watch. The same drawing is the clock, the picture frame, the result and the
 * player. It hangs with the strap at the bottom, the way it looks to the person wearing it.
 */
export function Dial(props: DialProps) {
  const { label, at, marks, presses, wave, shownTo = 60, shortcut, until, time, flash, children } = props;
  const line = wave?.filter(([second]) => second <= shownTo) ?? [];
  return (
    <div className={flash ? 'dial dial-flash' : 'dial'}>
      <Face quiet={!!marks} numbers={!wave} shortcut={!!shortcut} until={until} />
      {children !== undefined && <div className="dial-middle">{children}</div>}
      <svg className="dial-top" viewBox="-320 -320 640 640" role="img" aria-label={label}>
        {time && (
          <g stroke="var(--ink)" strokeLinecap="round">
            <path d="M0,24V-112" strokeWidth="15" transform={`rotate(${time.hour * 360})`} />
            <path d="M0,30V-184" strokeWidth="10" transform={`rotate(${time.minute * 360})`} />
            <circle r="13" fill="var(--ink)" stroke="none" />
          </g>
        )}
        {line.length > 1 && (
          <path
            className="dial-wave"
            d={`M${line.map(([second, height]) => point(222 + 26 * height, second)).join('L')}`}
          />
        )}
        {marks
          ?.filter((mark) => mark <= shownTo)
          .map((mark) => (
            <path key={mark} className="dial-mark" d={`M${point(256, mark)}L${point(301, mark)}`} />
          ))}
        {presses
          ?.filter((press) => press <= shownTo)
          .map((press) => (
            <circle key={press} className="dial-press" transform={`rotate(${press * 6})`} cy="-206" r="8" />
          ))}
        {at !== undefined && (
          <g transform={`rotate(${at * 6})`}>
            <path d="M0,-206V-293" stroke="var(--hand)" strokeWidth="7" />
            <circle cy="-206" r="11" fill="var(--hand)" />
          </g>
        )}
      </svg>
    </div>
  );
}

interface FaceProps {
  quiet: boolean;
  numbers: boolean;
  shortcut: boolean;
  until?: number;
}

/** The parts that never move. */
const Face = memo(({ quiet, numbers, shortcut, until }: FaceProps) => (
  <svg className="dial-face" viewBox="-320 -320 640 640" aria-hidden="true">
    <g className="dial-strap">
      <rect x="-66" y="250" width="132" height="2000" fill="var(--ink)" />
      <path d="M-40,330h80M-40,352h80M-40,374h80" stroke="#2b4270" strokeWidth="7" strokeLinecap="round" />
    </g>
    <rect x="296" y="-24" width="30" height="48" rx="7" fill="#8fa3bc" />
    <path d="M318,-24v48M310,-24v48" stroke="#6f86a3" strokeWidth="2" />
    <circle className="dial-case" r="304" strokeWidth="3" />
    <circle r="284" fill="var(--dial)" stroke="#b5c4d6" strokeWidth="2" />
    {shortcut && (
      <path
        d={`M${point(282, 0)}A282,282 0 0 1 ${point(282, 15)}L${point(216, 15)}A216,216 0 0 0 ${point(216, 0)}Z`}
        fill="var(--band)"
      />
    )}
    {until !== undefined && (
      <path
        d={`M${point(282, 0)}A282,282 0 ${until > 30 ? 1 : 0} 1 ${point(282, until)}`}
        fill="none"
        stroke="var(--hand)"
        strokeWidth="6"
      />
    )}
    <g stroke="var(--ink)" opacity={quiet ? 0.35 : 1}>
      {SECONDS.map((s) => (
        <path key={s} d={`M${point(s % 5 ? 268 : 262, s)}L${point(278, s)}`} strokeWidth={s % 5 ? 1.6 : 4} />
      ))}
    </g>
    <g className="dial-numbers" opacity={quiet ? 0.55 : 1}>
      {(numbers ? NUMBERS : []).map((n) => {
        const [x, y] = point(240, n).split(',') as [string, string];
        return (
          <text key={n} x={x} y={Number(y) + 9} textAnchor="middle">
            {n}
          </text>
        );
      })}
    </g>
  </svg>
));
