import { startScouting } from './scout';

console.log('[Wired Frame]: Content Script Initialized');

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        startScouting().catch(e => console.error('[Wired Frame] Scout error:', e));
    });
} else {
    startScouting().catch(e => console.error('[Wired Frame] Scout error:', e));
}
