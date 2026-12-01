import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { LanguageProvider } from './context/LanguageContext';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Mise à jour automatique : dès qu'une nouvelle version est publiée,
// la page se recharge pour éviter de rester sur une ancienne version en cache.
registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </React.StrictMode>
);
