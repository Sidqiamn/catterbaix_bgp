import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import KalkulatorApp from './KalkulatorApp.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <KalkulatorApp />
  </StrictMode>
);
