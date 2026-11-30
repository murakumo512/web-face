import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { SiteConfigProvider } from './context/SiteConfigContext.jsx';
import './index.css';

// Keep focused inputs visible above the soft keyboard on mobile / Android WebView
if (typeof window !== 'undefined') {
  window.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 260);
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SiteConfigProvider>
      <App />
    </SiteConfigProvider>
  </React.StrictMode>
);
