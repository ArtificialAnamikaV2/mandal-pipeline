import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './mandal/App';
import { StaffApp } from './mandal/staff/StaffApp';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root container #root not found');
}

// staff.<domain> par, ya kahin bhi /staff par, staff dashboard khulta hai.
const isStaff =
  window.location.hostname.startsWith('staff.') || /^\/staff\/?$/.test(window.location.pathname);

createRoot(rootEl).render(
  <StrictMode>
    {isStaff ? <StaffApp /> : <App />}
  </StrictMode>,
);
