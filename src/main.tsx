import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// PLACEHOLDER entry (M1-T1 scaffold). The app shell task (M1-T7) owns this
// file next and replaces this with the router mount, theme provider and SW
// update prompt. BrowserRouter basename will be "/GenAI-quest/" (§3).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1>GenAI Quest</h1>
      <p>Scaffold is live. The quest shell arrives in M1-T7.</p>
    </main>
  </StrictMode>,
);
