import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { keyActions, ui, type KeyAction } from '../data/profile';
import { goTo } from '../lib/goTo';
import { change, useSettings } from '../lib/settings';

const entries: KeyAction[] = Object.values(keyActions);
const switches = ['shortcuts', 'motion'] as const;

/** Every place the keypad leads to, as plain links, and the visitor's own settings. */
export function Menu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const settings = useSettings();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('.menu-panel a')?.focus();
    const away = new AbortController();
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    }, { signal: away.signal });
    addEventListener('pointerdown', (e) => {
      if (root.current?.contains(e.target as Node)) return;
      setOpen(false);
      setTimeout(() => { if (document.activeElement === document.body) button.current?.focus(); }); // unless the click chose something else
    }, { signal: away.signal });
    return () => away.abort();
  }, [open]);

  function left(e: FocusEvent) {
    if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false);
  }

  function visit(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a new tab or window
    e.preventDefault();
    setOpen(false);
    goTo(id);
  }

  return (
    <nav className="menu" ref={root} aria-label={ui.menu} onBlur={left}>
      <button ref={button} type="button" className="menu-button" aria-expanded={open} aria-controls="menu-panel" onClick={() => setOpen(!open)}>{ui.menu}</button>
      <div id="menu-panel" className="menu-panel" hidden={!open}>
        <ul>
          {entries.map((entry) => {
            const id = entry.kind === 'replay' ? 'home' : entry.kind === 'section' ? entry.to : undefined;
            return (
              <li key={entry.name}>
                {entry.kind === 'link' ? <a href={entry.href} target="_blank" rel="noreferrer">{entry.name}</a>
                  : id ? <a href={`#${id}`} onClick={(e) => visit(e, id)}>{entry.name}</a>
                    : <span>{entry.name} <small>{ui.soon}</small></span>}
              </li>
            );
          })}
        </ul>
        <ul>
          {switches.map((name) => (
            <li key={name}>
              <button type="button" role="switch" aria-checked={settings[name]} onClick={() => change(name, !settings[name])}>
                {ui[name]} <small aria-hidden="true">{settings[name] ? ui.on : ui.off}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
