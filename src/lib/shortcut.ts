import { settings } from './settings';

/** Whether a key press is meant as a shortcut: not switched off, not held down, not a browser command, nobody is typing and no dialog is open. */
export function isShortcut(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return false;
  if (document.querySelector('dialog[open]')) return false;
  return settings.shortcuts && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
}
