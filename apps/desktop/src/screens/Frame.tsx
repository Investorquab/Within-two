import { Logo } from '@within-two/ui';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** The buttons at the top right. */
  actions?: ReactNode;
  /** Goes home. Left out during a session, where the way out is Stop. */
  onHome?: () => void;
  demo?: boolean;
}

/** The window: a header, and whatever is on screen. */
export function Frame({ children, actions, onHome, demo }: Props) {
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
        <nav className="actions">{actions}</nav>
      </header>
      {children}
    </div>
  );
}
