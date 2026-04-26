import { sanitizeText } from './sanitizer';
import { applyHighlights } from './overlay';

const SUSPICIOUS_KEYWORDS = [
    // Italian
    'solo pochi', 'rimast', 'sconto scad', 'termina tra', 'affrettati',
    'p.iva', 'p.i.', 'partita iva', 'vat', 'sede legale',
    'offerta a tempo', 'scade in', 'scorte esaurite',
    // English
    'only left', 'limited time', 'hurry', 'expires in', 'today only',
    'act now', 'selling fast', 'almost gone', 'last chance', 'don\'t miss',
    'add to cart', 'buy now', 'free trial', 'no thanks'
];

const containsSuspiciousKeyword = (text: string): boolean => {
    if (!text) return false;
    const lowerText = text.toLowerCase();
    if (SUSPICIOUS_KEYWORDS.some(keyword => lowerText.includes(keyword))) {
        return true;
    }
    const pIvaRegex = /\b\d{11}\b/;
    if (pIvaRegex.test(text)) {
        return true;
    }
    return false;
};

const isEcommerceSite = (): boolean => {
    const url = window.location.href.toLowerCase();
    const ecomKeywords = ['checkout', 'cart', 'carrello', 'shop', 'store', 'basket', 'prodotto', 'product', 'amazon', 'ebay', 'etsy', 'aliexpress', 'buy', 'order', 'pricing'];
    if (ecomKeywords.some(kw => url.includes(kw))) return true;

    const ogType = document.querySelector('meta[property="og:type"]');
    if (ogType && ogType.getAttribute('content')?.includes('product')) return true;

    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (let i = 0; i < scripts.length; i++) {
        if (scripts[i].textContent?.includes('"@type":"Product"') || scripts[i].textContent?.includes('"@type": "Product"')) {
            return true;
        }
    }

    // Check for common e-commerce elements in the DOM
    const priceIndicators = document.querySelectorAll('[class*="price"], [class*="cart"], [class*="checkout"], [data-price], [itemprop="price"]');
    if (priceIndicators.length > 0) return true;

    return false;
};

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let collectedTexts = new Set<string>();
let activeObserver: MutationObserver | null = null;

// Always-on listener: active regardless of enabled state or site type
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'HIGHLIGHT_ELEMENTS') {
        applyHighlights(message.payload);
    }
    if (message.type === 'TRIGGER_DEEP_SCAN') {
        triggerDeepScan();
    }
    if (message.type === 'TRIGGER_BASE_SCAN') {
        triggerBaseScan(true);
    }
});

const processBatch = () => {
    if (collectedTexts.size === 0) return;

    const validTexts = Array.from(collectedTexts)
        .map(text => sanitizeText(text))
        .filter(t => t.length > 0);

    const uniqueTexts = Array.from(new Set(validTexts));
    collectedTexts.clear();

    if (uniqueTexts.length > 0) {
        chrome.runtime.sendMessage({
            type: 'ANALYZE_DOM_SNIPPETS',
            payload: uniqueTexts,
            scanType: 'auto'
        }).catch(() => { });
    }
};

const startObserver = () => {
    if (activeObserver) {
        activeObserver.disconnect();
        activeObserver = null;
    }

    activeObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const el = node as HTMLElement;
                        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH'].includes(el.tagName)) return;
                        const textContent = el.innerText || el.textContent;
                        if (textContent && containsSuspiciousKeyword(textContent)) {
                            collectedTexts.add(textContent);
                        }
                    } else if (node.nodeType === Node.TEXT_NODE) {
                        const text = node.textContent;
                        if (text && containsSuspiciousKeyword(text)) {
                            collectedTexts.add(text);
                        }
                    }
                });
            } else if (mutation.type === 'characterData') {
                const text = mutation.target.textContent;
                if (text && containsSuspiciousKeyword(text)) {
                    collectedTexts.add(text);
                }
            }
        });

        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(processBatch, 500);
    });

    activeObserver.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });

    console.log('[Dark Pattern Detector] Mutation Observer started.');
};

export const startScouting = async () => {
    const storageData = await chrome.storage.local.get(['extensionEnabled']);
    const isEnabled = storageData.extensionEnabled !== false;

    if (!isEnabled) {
        console.log('[Dark Pattern Detector] Extension disabled.');
        return;
    }

    // Always start observer and run initial sweep (auto mode, respects e-commerce check)
    triggerBaseScan(false);
};

const triggerBaseScan = (forced: boolean = false) => {
    console.log(`[Dark Pattern Detector] Refresh Analysis triggered. Forced: ${forced}`);

    if (!forced && !isEcommerceSite()) {
        console.log('[Dark Pattern Detector] Non-ecommerce site. Auto-scan inactive.');
        return;
    }

    // Start the Mutation Observer for real-time monitoring
    startObserver();

    // Keyword-based sweep: only sends suspicious text to the AI
    const textNodes = Array.from(document.querySelectorAll('button, a, p, span, h1, h2, h3, h4, div'))
        .map(el => (el as HTMLElement).innerText)
        .filter(text => text && text.trim().length > 3);

    const suspiciousTexts = textNodes.filter(text => containsSuspiciousKeyword(text));

    if (suspiciousTexts.length > 0) {
        const sanitized = Array.from(new Set(suspiciousTexts.map(t => sanitizeText(t))));
        chrome.runtime.sendMessage({
            type: 'ANALYZE_DOM_SNIPPETS',
            payload: sanitized,
            forceRefresh: forced,
            scanType: 'refresh'
        }).catch(() => { });
    } else if (forced) {
        // No keywords found but user forced: send a small sample of page text
        const allText = Array.from(new Set(textNodes.map(t => sanitizeText(t)))).slice(0, 15);
        if (allText.length > 0) {
            chrome.runtime.sendMessage({
                type: 'ANALYZE_DOM_SNIPPETS',
                payload: allText,
                forceRefresh: true,
                scanType: 'refresh'
            }).catch(() => { });
        }
    } else {
        console.log('[Dark Pattern Detector] Auto-scan: no suspicious keywords found on this page.');
    }
};

const triggerDeepScan = () => {
    console.log('[Dark Pattern Detector] Deep Scan triggered.');

    // Deep Scan: ALL visible interactive + text elements, no keyword filter
    const textNodes = Array.from(document.querySelectorAll('button, a, input, form, label, select, p, span, h1, h2, h3, h4, h5, h6, div, li, td, th, figcaption'))
        .map(el => (el as HTMLElement).innerText)
        .filter(text => text && text.trim().length > 3 && text.trim().length < 500);

    // Deduplicate, truncate each to 200 chars, max 40 snippets (to stay within token limits)
    const sanitized = Array.from(new Set(textNodes.map(t => sanitizeText(t))))
        .map(t => t.length > 200 ? t.substring(0, 200) + '...' : t)
        .slice(0, 40);

    if (sanitized.length > 0) {
        chrome.runtime.sendMessage({
            type: 'DEEP_SCAN',
            payload: sanitized,
            scanType: 'deep'
        }).catch(() => { });
    } else {
        console.log('[Dark Pattern Detector] Deep Scan: no text found on page.');
    }
};
