import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import { initAuth } from './lib/auth';
import './lib/i18n';
import './styles/tokens.css';
import './styles/global.css';

void initAuth();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
