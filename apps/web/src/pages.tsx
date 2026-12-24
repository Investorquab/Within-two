import { Terms } from '@within-two/ui';
import type { ReactNode } from 'react';
import { Film } from './Film.tsx';
import { Home } from './Home.tsx';
import { Judges } from './Judges.tsx';
import { Shell } from './Shell.tsx';

const TermsPage = () => (
  <Shell>
    <main className="page">
      <h1>Terms and privacy</h1>
      <Terms link={({ to, children }) => <a href={to}>{children}</a>} />
    </main>
  </Shell>
);

const Missing = () => (
  <Shell>
    <main className="page">
      <h1>There's no page here</h1>
      <p className="lead">
        <a href="/">Count my breathing</a> is the one you probably want.
      </p>
    </main>
  </Shell>
);

/** Each page by the name of its file. */
export const PAGES: Record<string, () => ReactNode> = {
  index: Home,
  film: Film,
  judges: Judges,
  terms: TermsPage,
  404: Missing,
};
