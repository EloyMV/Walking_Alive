import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AccessibilityProvider } from './context/AccessibilityContext';
import AccessibilityPanel from './components/AccessibilityPanel';
import { readAccessibility, applyAccessibility } from './utils/accessibility.js';
import { AuthProvider } from './context/AuthContext';
import './styles.css';
import './components.css';
import './auth.css';
import './shop.css';
import './dashboard.css';
import './IA/assistants.css';
import './accessibility.css';
import './landscape.css';

applyAccessibility(readAccessibility());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AccessibilityProvider>
          <App />
          <AccessibilityPanel />
        </AccessibilityProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
