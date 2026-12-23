import { Logo } from '@within-two/ui';
import { type ReactNode, useEffect } from 'react';

interface Props {
  children: ReactNode;
  /** The buttons at the top right. */
  actions?: ReactNode;
  /** Goes home. Left out during a session, where the way out is Stop. */
  onHome?: () => void;
  /** Goes back to the last screen, with the link at the top right or Esc. */
  onBack?: () => void;
  demo?: boolean;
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
            <b>Demo.</b> A drawing and a made-up signal. No camera, and nothing is sent.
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
