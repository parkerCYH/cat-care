import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { isGuestMode } from './lib/guestMode';
import './index.css';

window.localStorage.removeItem('cat-care-auth');

async function start() {
  if (isGuestMode) {
    const { startGuestMode } = await import('./guest/guest');
    startGuestMode();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
