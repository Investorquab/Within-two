import { Terms } from '@within-two/ui';
import type { ReactNode } from 'react';
import type { Place } from '../main/shared.ts';

/** Terms and privacy, as a page of their own or opened from the card. */
export const AllTerms = ({ children }: { children?: ReactNode }) => (
  <main className="page page-reading">
    <h1>Terms and privacy</h1>
    {children}
    <Terms link={ExternalLink} />
  </main>
);

/** The app can only open pages it knows by name, so links in the terms are matched to those. */
function ExternalLink({ to, children }: { to: string; children: ReactNode }) {
  const place: Place = to.includes('privacy')
    ? 'presage privacy'
    : to.includes('terms')
      ? 'presage terms'
      : 'issues';
  return (
    <button type="button" className="link link-inline" onClick={() => void window.withinTwo.open(place)}>
      {children}
    </button>
  );
}
