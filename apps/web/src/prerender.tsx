import { renderToString } from 'react-dom/server';
import { PAGES } from './pages.tsx';

export { LINKS } from './links.ts';

/** The page as plain HTML, so it can be read before (or without) any script. */
export const prerender = (name: string): string => {
  const Page = PAGES[name];
  if (!Page) throw new Error(`No page called ${name}`);
  return renderToString(<Page />);
};
