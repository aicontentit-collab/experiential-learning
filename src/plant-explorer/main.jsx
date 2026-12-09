import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { isLockedPlayerSession } from '../utils/LeaderboardClient.js';

if (isLockedPlayerSession()) {
  document.documentElement.classList.add('locked-session');
  try {
    window.history.pushState({ plantLock: true }, '');
    window.addEventListener('popstate', () => {
      try {
        window.history.pushState({ plantLock: true }, '');
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
