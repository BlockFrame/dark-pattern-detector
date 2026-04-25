/// <reference types="vite/client" />
import { analyzeTextWithAI, AnalysisResult } from '../api/openrouter';

const FALLBACK_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || '';
const DEFAULT_MODEL_ID = import.meta.env.VITE_MODEL_ID || 'openrouter/auto';

console.log('🚀 [Wired Frame SW] Service Worker booted successfully! API/Model configured.');

// 24 hours TTL for Cache
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

chrome.runtime.onInstalled.addListener(() => {
    console.log('[Wired Frame] Background Service Worker onInstalled fired.');
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(e => console.error(e));
});

const calculateTrustScore = (findings: any[]): number => {
    let score = 100;
    findings.forEach(entry => {
        entry.findings.forEach((result: AnalysisResult) => {
            if (result.violation_detected) {
                // Deduct 10 points per severity level
                score -= (result.severity_score * 10);
            }
        });
    });
    return Math.max(1, score);
};

const getHostname = (urlStr: string) => {
    try {
        return new URL(urlStr).hostname;
    } catch (e) {
        return 'unknown';
    }
};

chrome.runtime.onMessage.addListener((message, sender) => {
    if (message.type === 'ANALYZE_DOM_SNIPPETS' || message.type === 'DEEP_SCAN') {
        const snippets = message.payload as string[];
        const isDeepScan = message.type === 'DEEP_SCAN';
        const url = sender.tab?.url || message.url || '';
        const hostname = getHostname(url);

        console.log(`[Wired Frame SW] Received ${snippets.length} snippets for analysis. DeepScan: ${isDeepScan}`);

        (async () => {
            try {
                const storageData = await chrome.storage.local.get(['openRouterApiKey', 'analysisCache', 'detectionHistory']);
                const apiKey = storageData.openRouterApiKey || FALLBACK_API_KEY;

                if (!apiKey || apiKey === 'your_api_key_here') {
                    console.warn('[Wired Frame SW] OpenRouter API Key not configured. Skipping analysis.');
                    return;
                }

                let analysisCache = (storageData.analysisCache || {}) as Record<string, { timestamp: number, result: any }>;
                let detectionHistory = (storageData.detectionHistory || []) as any[];
                const now = Date.now();

                // Clean up expired cache
                Object.keys(analysisCache).forEach(key => {
                    if (now - analysisCache[key].timestamp > CACHE_TTL_MS) {
                        delete analysisCache[key];
                    }
                });

                // Filter snippets using Cache if not Deep Scan
                const snippetsToAnalyze = isDeepScan ? snippets : snippets.filter(snippet => {
                    const cacheKey = `cache_${hostname}_${snippet}`;
                    return !analysisCache[cacheKey];
                });

                if (snippetsToAnalyze.length === 0) {
                    console.log('[Wired Frame SW] All snippets cached. Skipping AI call.');
                    // Still notify UI if Deep Scan was manually requested
                    if (isDeepScan) {
                        chrome.runtime.sendMessage({ type: 'NEW_FINDINGS_AVAILABLE' }).catch(() => {});
                    }
                    return;
                }

                chrome.runtime.sendMessage({ type: 'ANALYSIS_STARTED' }).catch(() => { });

                const results = await analyzeTextWithAI(snippetsToAnalyze, apiKey, DEFAULT_MODEL_ID);

                if (results && results.length > 0) {
                    const validFindings = results.filter(r => r.violation_detected);
                    
                    // Update Cache
                    snippetsToAnalyze.forEach((snippet, i) => {
                        const cacheKey = `cache_${hostname}_${snippet}`;
                        analysisCache[cacheKey] = {
                            timestamp: now,
                            result: results[i] || null
                        };
                    });
                    
                    // Store violations in history
                    if (validFindings.length > 0) {
                        detectionHistory.push({
                            url: url,
                            domain: hostname,
                            timestamp: now,
                            findings: validFindings,
                            snippetsAnalyzed: snippetsToAnalyze
                        });
                        
                        // Keep last 50 domain history entries
                        if (detectionHistory.length > 50) detectionHistory.shift();
                    }

                    await chrome.storage.local.set({ 
                        analysisCache, 
                        detectionHistory 
                    });

                    // Broadcast real-time highlighting task to Content Script
                    if (validFindings.length > 0 && sender.tab?.id) {
                        chrome.tabs.sendMessage(sender.tab.id, {
                            type: 'HIGHLIGHT_ELEMENTS',
                            payload: validFindings
                        }).catch(() => {});
                    }

                    chrome.runtime.sendMessage({
                        type: 'NEW_FINDINGS_AVAILABLE'
                    }).catch(() => {});
                }

            } catch (error) {
                console.error('[Wired Frame SW] Analysis process error:', error);
                chrome.runtime.sendMessage({ type: 'ANALYSIS_FAILED' }).catch(() => { });
            }
        })();

        return false;
    }
    
    if (message.type === 'GET_TRUST_SCORE') {
        const url = message.url || sender.tab?.url || '';
        const hostname = getHostname(url);
        
        (async () => {
            const storageData = await chrome.storage.local.get(['detectionHistory']);
            const history = (storageData.detectionHistory || []) as any[];
            // Filter findings for this specific domain
            const domainFindings = history.filter((h: any) => h.domain === hostname);
            const trustScore = calculateTrustScore(domainFindings);
            
            chrome.runtime.sendMessage({
                type: 'TRUST_SCORE_UPDATED',
                payload: trustScore
            }).catch(() => {});
        })();
        return false;
    }
});
