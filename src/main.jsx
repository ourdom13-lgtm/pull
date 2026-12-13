import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource-variable/kantumruy-pro';
import '@fontsource/archivo-black/latin-400.css';
import '@fontsource/koulen/400.css';
import '@fontsource/space-mono/latin-700.css';
import './styles.css';
import App from './App.jsx';
import { I18nProvider, detectLang } from './i18n.jsx';

// Set the language before anything is drawn, so the first paint already uses the right fonts.
document.documentElement.lang = detectLang();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>,
);
