import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';

/** The page as HTML, for the build. Search engines and AI tools can read it without running any code. */
export const prerender = () => renderToString(<StrictMode><App /></StrictMode>);
