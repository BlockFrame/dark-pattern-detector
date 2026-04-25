import { sanitizeText } from './sanitizer';
import { applyHighlights } from './overlay';

const SUSPICIOUS_KEYWORDS = [
    'solo pochi', 'rimast', 'sconto scad', 'termina tra', 'affrettati',
    'p.iva', 'p.i.', 'partita iva', 'vat', 'sede legale',
    'offerta a tempo', 'scade in', 'scorte esaurite'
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
    const ecomKeywords = ['checkout', 'cart', 'carrello', 'shop', 'store', 'basket', 'prodotto', 'product'];
    if (ecomKeywords.some(kw => url.includes(kw))) return true;

    const ogType = document.querySelector('meta[property="og:type"]');
    if (ogType && ogType.getAttribute('content')?.includes('product')) return true;

    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (let i = 0; i < scripts.length; i++) {
        if (scripts[i].textContent?.includes('"@type":"Product"') || scripts[i].textContent?.includes('"@type": "Product"')) {
            return true;
        }
    }
    return false;
};

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let collectedTexts = new Set<string>();

export const startScouting = async () => {
    const storageData = await chrome.storage.local.get(['extensionEnabled']);
    const isEnabled = storageData.extensionEnabled !== false;

    if (!isEnabled) {
        console.log('[Wired Frame] Extension disabled.');
        return;
    }

    if (!isEcommerceSite()) {
        console.log('[Wired Frame] Non-ecommerce site. Inactive.');
        return;
    }

    // Listen for highlight commands from background or UI
    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'HIGHLIGHT_ELEMENTS') {
            applyHighlights(message.payload);
        }
        if (message.type === 'TRIGGER_DEEP_SCAN') {
            triggerDeepScan();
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
                payload: uniqueTexts
            }).catch(() => {});
        }
    };

    const observer = new MutationObserver((mutations) => {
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

        // Debounce 500ms as per BRD
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(processBatch, 500);
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });

    // Initial sweep
    const sweepInitialDOM = () => {
        const textNodes = Array.from(document.querySelectorAll('button, a, p, span, h1, h2, h3, h4, div'))
            .map(el => (el as HTMLElement).innerText)
            .filter(text => containsSuspiciousKeyword(text));

        if (textNodes.length > 0) {
            const sanitizedInitial = Array.from(new Set(textNodes.map(t => sanitizeText(t))));
            chrome.runtime.sendMessage({
                type: 'ANALYZE_DOM_SNIPPETS',
                payload: sanitizedInitial
            }).catch(() => {});
        }
    };

    sweepInitialDOM();
};

const triggerDeepScan = () => {
    // Deep Scan grabs all visible interactive and text elements regardless of suspicious keywords
    const textNodes = Array.from(document.querySelectorAll('button, a, input, form, p, span, h1, h2, h3, h4, div'))
        .map(el => (el as HTMLElement).innerText)
        .filter(text => text && text.trim().length > 3);

    const sanitized = Array.from(new Set(textNodes.map(t => sanitizeText(t)))).slice(0, 50); // limit to top 50 to avoid payload bloat

    if (sanitized.length > 0) {
        chrome.runtime.sendMessage({
            type: 'DEEP_SCAN',
            payload: sanitized
        }).catch(() => {});
    }
};
