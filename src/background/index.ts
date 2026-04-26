/// <reference types="vite/client" />
import { analyzeTextWithAI, AnalysisResult } from '../api/openrouter';

const FALLBACK_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || '';
const DEFAULT_MODEL_ID = import.meta.env.VITE_MODEL_ID || 'openrouter/auto';

console.log('🚀 [Dark Pattern Detector SW] Service Worker booted.');

// 24 hours TTL for Cache
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

chrome.runtime.onInstalled.addListener(() => {
    console.log('[Dark Pattern Detector] onInstalled fired.');
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(e => console.error(e));
});

/**
 * Trust Score calculation:
 * - Starts at 100 (clean page)
 * - Each violation deducts points based on severity:
 *   severity 1-2: -5 pts (minor issues)
 *   severity 3:   -10 pts (moderate)
 *   severity 4:   -15 pts (serious)
 *   severity 5:   -20 pts (critical manipulation)
 * - Minimum score: 0
 */
const calculateTrustScore = (findings: any[]): number => {
    let score = 100;
    findings.forEach(entry => {
        entry.findings.forEach((result: AnalysisResult) => {
            if (result.violation_detected) {
                const s = result.severity_score;
                if (s <= 2) score -= 5;
                else if (s === 3) score -= 10;
                else if (s === 4) score -= 15;
                else score -= 20;
            }
        });
    });
    return Math.max(0, score);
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
        const forceRefresh = message.forceRefresh === true;
        const scanType = message.scanType || (isDeepScan ? 'deep' : 'refresh');
        const url = sender.tab?.url || message.url || '';
        const hostname = getHostname(url);
        const skipCache = isDeepScan || forceRefresh;

        console.log(`[Dark Pattern Detector SW] Received ${snippets.length} snippets. DeepScan: ${isDeepScan}, ForceRefresh: ${forceRefresh}`);

        // Notify UI immediately that analysis has started
        chrome.runtime.sendMessage({ type: 'ANALYSIS_STARTED' }).catch(() => { });

        (async () => {
            try {
                const storageData = await chrome.storage.local.get(['openRouterApiKey', 'analysisCache', 'detectionHistory']);
                const apiKey = storageData.openRouterApiKey || FALLBACK_API_KEY;

                if (!apiKey || apiKey === 'your_api_key_here') {
                    console.warn('[Dark Pattern Detector SW] API Key not configured.');
                    chrome.runtime.sendMessage({ type: 'ANALYSIS_FAILED', debug: 'API Key not configured.' }).catch(() => {});
                    return;
                }

                let analysisCache = (storageData.analysisCache || {}) as Record<string, { timestamp: number, result: any }>;
                let detectionHistory = (storageData.detectionHistory || []) as any[];
                const now = Date.now();

                // Clean up expired cache entries
                Object.keys(analysisCache).forEach(key => {
                    if (now - analysisCache[key].timestamp > CACHE_TTL_MS) {
                        delete analysisCache[key];
                    }
                });

                // If forceRefresh, clear cache for this hostname first
                if (forceRefresh) {
                    Object.keys(analysisCache).forEach(key => {
                        if (key.startsWith(`cache_${hostname}_`)) {
                            delete analysisCache[key];
                        }
                    });
                    console.log(`[Dark Pattern Detector SW] Cache cleared for ${hostname}`);
                }

                // Filter snippets using cache (skip filter if deep scan or force refresh)
                const snippetsToAnalyze = skipCache ? snippets : snippets.filter(snippet => {
                    const cacheKey = `cache_${hostname}_${snippet}`;
                    return !analysisCache[cacheKey];
                });

                if (snippetsToAnalyze.length === 0) {
                    console.log('[Dark Pattern Detector SW] All snippets cached. Skipping AI call.');
                    chrome.runtime.sendMessage({ 
                        type: 'NEW_FINDINGS_AVAILABLE',
                        debug: 'All snippets already analyzed (cache hit).'
                    }).catch(() => {});
                    return;
                }

                const responseObj = await analyzeTextWithAI(snippetsToAnalyze, apiKey, DEFAULT_MODEL_ID);
                const results = responseObj.violations;
                const pageSummary = responseObj.page_analysis_summary;

                const validFindings = (results || []).filter(r => r.violation_detected);
                
                // Update Cache
                snippetsToAnalyze.forEach((snippet) => {
                    const cacheKey = `cache_${hostname}_${snippet}`;
                    const matchingResult = results.find(r => r.highlight_target && (snippet.includes(r.highlight_target) || r.highlight_target.includes(snippet)));
                    analysisCache[cacheKey] = {
                        timestamp: now,
                        result: matchingResult || { violation_detected: false }
                    };
                });
                
                detectionHistory.push({
                    url: url,
                    domain: hostname,
                    timestamp: now,
                    findings: validFindings,
                    snippetsAnalyzed: snippetsToAnalyze,
                    summary: pageSummary,
                    scanType: scanType
                });
                
                if (detectionHistory.length > 50) detectionHistory.shift();

                await chrome.storage.local.set({ analysisCache, detectionHistory });

                if (validFindings.length > 0 && sender.tab?.id) {
                    chrome.tabs.sendMessage(sender.tab.id, {
                        type: 'HIGHLIGHT_ELEMENTS',
                        payload: validFindings
                    }).catch(() => {});
                }

                chrome.runtime.sendMessage({
                    type: 'NEW_FINDINGS_AVAILABLE',
                    debug: `Done. ${snippetsToAnalyze.length} snippets → ${validFindings.length} violations.`
                }).catch(() => {});

                // Immediately recalculate and push trust score for this domain
                const allDomainFindings = detectionHistory.filter(h => h.domain === hostname);
                const newTrustScore = calculateTrustScore(allDomainFindings);
                chrome.runtime.sendMessage({
                    type: 'TRUST_SCORE_UPDATED',
                    payload: newTrustScore
                }).catch(() => {});

            } catch (error: any) {
                console.error('[Dark Pattern Detector SW] Error:', error);
                chrome.runtime.sendMessage({ 
                    type: 'ANALYSIS_FAILED',
                    debug: `Analysis failed: ${error.message}`
                }).catch(() => { });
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
