import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GuestLoadError } from './components/GuestLoadError';
import { isGuestMode } from './lib/guestMode';
import './index.css';

window.localStorage.removeItem('cat-care-auth');

async function loadGuestMode() {
  const { startGuestMode } = await import('./guest/guest');
  startGuestMode();
}

async function start() {
  const ready = !isGuestMode || (await loadGuestMode().then(() => true, () => false));

  createRoot(document.getElementById('root')!).render(<StrictMode>{ready ? <App /> : <GuestLoadError />}</StrictMode>);
}

void start();
