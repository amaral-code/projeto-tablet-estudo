import '@fontsource/lalezar/latin-400.css';
import '@fontsource/lalezar/latin-ext-400.css';
import '@fontsource-variable/cairo/index.css';
import './style.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme } from './theme';

applyTheme();
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
createRoot(document.getElementById('root')!).render(<App />);
