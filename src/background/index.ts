/// <reference types="vite/client" />
import { analyzeTextWithAI } from '../api/openrouter';

// In background scripts with Vite, import.meta.env is replaced at build time.
// Note: In a real production Chrome extension, you should avoid hardcoding secrets in .env 
// that gets bundled, but we include it as a developer/fallback mechanism as requested.
const FALLBACK_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || '';
const DEFAULT_MODEL_ID = import.meta.env.VITE_MODEL_ID || 'openrouter/free';

console.log('🚀 [Wired Frame SW] Service Worker booted successfully! API/Model configured.');

/**
 * Helper listener for extension installation/updates
 */
chrome.runtime.onInstalled.addListener(() => {
    console.log('[Wired Frame] Background Service Worker onInstalled fired.');

    // Set up the Side Panel behavior to open when action icon is clicked
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(e => console.error(e));
});

/**
 * Listener for messages from Content Scripts or the Side Panel
 */
chrome.runtime.onMessage.addListener((message, sender) => {
    if (message.type === 'ANALYZE_DOM_SNIPPETS') {
        const snippets = message.payload as string[];

        console.log(`[Wired Frame SW] Received ${snippets.length} snippets for analysis from tab ${sender.tab?.id}.`);

        // Handle async logic using an IIFE so we can return true for asynchronous sendResponse if we were using it.
        // In this case, we prefer storing the results or broadcasting them.
        (async () => {
            try {
                // Retrieve API Key from storage (set by user in Side Panel/Options)
                const storageData = await chrome.storage.local.get(['openRouterApiKey']);
                const apiKey = storageData.openRouterApiKey || FALLBACK_API_KEY;

                if (!apiKey || apiKey === 'your_api_key_here') {
                    console.warn('[Wired Frame SW] OpenRouter API Key not configured. Skipping analysis.');
                    return;
                }

                // Notify UI that analysis is starting
                chrome.runtime.sendMessage({ type: 'ANALYSIS_STARTED' }).catch(() => { });

                const result = await analyzeTextWithAI(snippets, apiKey, DEFAULT_MODEL_ID);

                if (result) {
                    console.log('[Wired Frame SW] Audit Report generated:', result);
                    // Store finding in storage so UI (side panel) can pick it up

                    await chrome.storage.local.get({ detectionHistory: [] }).then(async (data) => {
                        const historyArray = (data.detectionHistory as any[]) || [];
                        const newHistory = [
                            ...historyArray,
                            {
                                url: sender.tab?.url,
                                timestamp: Date.now(),
                                findings: [result], // Keep as array in storage to satisfy UI prop for now, or just send results
                                snippetsAnalyzed: snippets
                            }
                        ];
                        // Keep last 50 entries
                        if (newHistory.length > 50) newHistory.shift();
                        await chrome.storage.local.set({ detectionHistory: newHistory });
                    });

                    // Optional: send message back to active tab or side panel to update UI in real time
                    chrome.runtime.sendMessage({
                        type: 'NEW_FINDINGS_AVAILABLE',
                        payload: result
                    }).catch(() => { /* ignore if side panel is closed */ });
                }

            } catch (error) {
                console.error('[Wired Frame SW] Analysis process error:', error);
                chrome.runtime.sendMessage({ type: 'ANALYSIS_FAILED' }).catch(() => { });
            }
        })();

        // Since we don't strictly need to send a response back directly to the background script's caller,
        // we return false. Data flows via storage and broadcasts instead.
        return false;
    }
});
