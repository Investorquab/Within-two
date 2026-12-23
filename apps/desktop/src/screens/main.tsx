import '@within-two/ui/style.css';
import './style.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

const about = await window.withinTwo.getAbout();
createRoot(document.getElementById('root') as HTMLElement).render(<App about={about} />);
