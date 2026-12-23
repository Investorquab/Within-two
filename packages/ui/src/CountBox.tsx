import { isWholeCount } from '@within-two/core';
import { useId } from 'react';

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
  /** Called when Enter is pressed on a number that makes sense. */
  onEnter?: () => void;
  /** Says what's wrong, once there is something wrong to say. */
  problem?: string;
  autoFocus?: boolean;
}

/** One large number, typed or stepped. */
export function CountBox({ label, value, onChange, onEnter, problem, autoFocus }: Props) {
  const id = useId();
  const step = (by: number) => onChange(String(Math.min(60, Math.max(1, (Number(value) || 0) + by))));
  return (
    <div className="count">
      <label htmlFor={id}>{label}</label>
      <div className="count-box">
        <button type="button" onClick={() => step(-1)} aria-label="One fewer">
          −
        </button>
        <input
          id={id}
          value={value}
          placeholder="0"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          // biome-ignore lint/a11y/noAutofocus: the number is the only thing to do on this screen
          autoFocus={autoFocus}
          aria-invalid={!!problem}
          aria-describedby={`${id}-problem`}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') step(1);
            else if (e.key === 'ArrowDown') step(-1);
            else if (e.key === 'Enter' && isWholeCount(Number(value))) onEnter?.();
            else return;
            e.preventDefault();
          }}
        />
        <button type="button" onClick={() => step(1)} aria-label="One more">
          +
        </button>
      </div>
      <p id={`${id}-problem`} className="count-problem" role="status">
        {problem}
      </p>
    </div>
  );
}
