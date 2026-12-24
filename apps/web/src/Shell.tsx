import { Logo } from '@within-two/ui';
import type { ReactNode } from 'react';
import { LINKS } from './links.ts';

/** The header and footer every page shares. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top">
        <a className="name" href="/">
          <Logo size={30} />
          Within Two
        </a>
        <nav aria-label="Pages">
          <a className="wide-only" href="/#app">
            How it works
          </a>
          {/* The app is for a PC, so a phone only gets the link it can use. */}
          <a className="wide-only" href="/#get">
            Get the app
          </a>
          <a href="/film">Film</a>
          <a href="/judges">For judges</a>
        </nav>
      </header>
      {children}
      <footer className="foot">
        <p>Practice, not medical advice. For adults who have said yes.</p>
        <nav aria-label="More">
          <a href="/film">Film</a>
          <a href="/judges">For judges</a>
          <a href="/terms">Terms and privacy</a>
          <a href={LINKS.code}>Code</a>
          <a href={LINKS.issues}>Report a problem</a>
        </nav>
        <p>
          Made by Investorquab for the <a href={LINKS.challenge}>Presage SmartSpectra challenge on DEV</a>.
          Presage didn't make it and doesn't endorse it.
        </p>
      </footer>
    </>
  );
}
