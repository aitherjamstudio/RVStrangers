import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Capture PWA install prompt globally so SettingsView can trigger installation
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as any).__rvInstallPrompt = e;
  window.dispatchEvent(new Event('rv-install-available'));
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    navigator.serviceWorker.register(`${baseUrl}sw.js`).catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
