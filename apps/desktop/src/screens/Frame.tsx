import { Logo } from '@within-two/ui';
import { type ReactNode, useEffect } from 'react';
import { DEMO, type Demo } from './words.ts';

interface Props {
  children: ReactNode;
  /** The buttons at the top right. */
  actions?: ReactNode;
  /** Goes home. Left out during a session, where the way out is Stop. */
  onHome?: () => void;
  /** Goes back to the last screen, with the link at the top right or Esc. */
  onBack?: () => void;
  /** Whether this is the demo, and what it plays on this screen, if anything. */
  demo?: Demo | boolean | null;
}

/** The window: a header, and whatever is on screen. */
export function Frame({ children, actions, onHome, onBack, demo }: Props) {
  useEffect(() => {
    if (!onBack) return;
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [onBack]);
  const name = (
    <>
      <Logo size={26} />
      Within Two
    </>
  );
  return (
    <div className="frame">
      <header className="top">
        {onHome ? (
          <button type="button" className="name" onClick={onHome}>
            {name}
          </button>
        ) : (
          <span className="name">{name}</span>
        )}
        {demo && (
          <p className="demo">
            <b>Demo.</b> {demo !== true && DEMO[demo]} No camera, and nothing is sent.
          </p>
        )}
        <nav className="actions">
          {actions}
          {onBack && (
            <button type="button" className="link" onClick={onBack}>
              Back
            </button>
          )}
        </nav>
      </header>
      {children}
    </div>
  );
}
