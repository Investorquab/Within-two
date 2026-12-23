import '@within-two/ui/style.css';
import './style.css';
import { hydrateRoot } from 'react-dom/client';
import { PAGES } from './pages.tsx';

const root = document.getElementById('root') as HTMLElement;
const Page = PAGES[root.dataset.page ?? ''];
if (Page) hydrateRoot(root, <Page />);
