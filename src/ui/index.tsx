import React from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { SidePanel } from './SidePanel';

const rootElement = document.getElementById('root');
if (rootElement) {
    const root = createRoot(rootElement);
    root.render(
        <React.StrictMode>
            <SidePanel />
        </React.StrictMode>
    );
}
