import '@within-two/ui/style.css';
import './style.css';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { PAGES } from './pages.tsx';

const root = document.getElementById('root') as HTMLElement;
const Page = PAGES[root.dataset.page ?? ''];
if (Page) {
  // The built page arrives with all its words in it. The development server sends it empty.
  if (root.firstElementChild) hydrateRoot(root, <Page />);
  else createRoot(root).render(<Page />);
}
