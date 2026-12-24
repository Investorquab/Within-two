import { useId } from 'react';

/** The number in the box, that many up or down. */
export const stepped = (text: string, by: number): string =>
  String(Math.min(60, Math.max(1, (Math.floor(Number(text)) || 0) + by)));

interface Props {
  label: string;
  value: string;
  onChange: (text: string) => void;
  onEnter?: () => void;
  /** Says what's wrong, once there is something wrong to say. */
  problem?: string;
  autoFocus?: boolean;
}

/** The number in the box, or null for anything but a plain whole one. "2.5" isn't 25, and "-3" isn't 3. */
export const wholeNumber = (text: string): number | null => (/^\d+$/.test(text.trim()) ? Number(text) : null);

/** The equals sign is where the plus is, without Shift. */
const STEPS: Record<string, number> = { ArrowUp: 1, '+': 1, '=': 1, ArrowDown: -1, '-': -1 };

/** One large number, typed or stepped. */
export function CountBox({ label, value, onChange, onEnter, problem, autoFocus }: Props) {
  const id = useId();
  const step = (by: number) => onChange(stepped(value, by));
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
          maxLength={3}
          // biome-ignore lint/a11y/noAutofocus: the number is the only thing to do on this screen
          autoFocus={autoFocus}
          aria-invalid={!!problem}
          aria-describedby={`${id}-problem`}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            const by = STEPS[e.key];
            // Ctrl and + makes the page larger.
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (by) step(by);
            else if (e.key === 'Enter') onEnter?.();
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
