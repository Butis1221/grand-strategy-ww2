import { createRoot } from 'react-dom/client';
import '@fontsource/oswald/400.css';
import '@fontsource/oswald/600.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/roboto-slab/400.css';
import '@fontsource/roboto-slab/700.css';
import './styles.css';
import { App } from './ui/App';
import { useStore } from './store';

// handy for debugging from the browser console
(window as unknown as { gs: typeof useStore }).gs = useStore;

const root=createRoot(document.getElementById('root')!);
if(import.meta.env.DEV&&location.search.includes('audiolab'))void import('./audio/Lab').then(({Lab})=>root.render(<Lab/>));
else root.render(<App/>);
