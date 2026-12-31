import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource/anton/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource-variable/instrument-sans';
import './style.css';
import { App } from './App';

const root = document.getElementById('root')!;
const page = <StrictMode><App /></StrictMode>;
// The build has already written the page into the HTML, and React takes it over. In development it starts empty.
if (root.firstElementChild) hydrateRoot(root, page);
else createRoot(root).render(page);
