import { sanitizeText } from './sanitizer';

// Parole chiave tipiche per Scarsità, Urgenza, o info fiduciarie
const SUSPICIOUS_KEYWORDS = [
    'solo pochi',
    'rimast',      // rimasti, rimaste
    'sconto scad', // scade, scade tra
    'termina tra',
    'affrettati',
    'p.iva',
    'p.i.',
    'partita iva',
    'vat',
    'sede legale',
    'offerta a tempo',
    'scade in',
    'scorte esaurite'
];

const containsSuspiciousKeyword = (text: string): boolean => {
    if (!text) return false;
    const lowerText = text.toLowerCase();

    // Check for specific keywords
    if (SUSPICIOUS_KEYWORDS.some(keyword => lowerText.includes(keyword))) {
        return true;
    }

    // Regex per potenziale Partita IVA (11 cifre consecutive nel testo)
    const pIvaRegex = /\b\d{11}\b/;
    if (pIvaRegex.test(text)) {
        return true;
    }

    return false;
};

const isEcommerceSite = (): boolean => {
    // Basic heuristic: check URL and meta tags for e-commerce indicators
    const url = window.location.href.toLowerCase();
    const ecomKeywords = ['checkout', 'cart', 'carrello', 'shop', 'store', 'basket', 'prodotto', 'product'];

    if (ecomKeywords.some(kw => url.includes(kw))) {
        return true;
    }

    // Check meta tags (e.g., Open Graph type)
    const ogType = document.querySelector('meta[property="og:type"]');
    if (ogType && ogType.getAttribute('content')?.includes('product')) {
        return true;
    }

    // Check schema.org JSON-LD
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (let i = 0; i < scripts.length; i++) {
        if (scripts[i].textContent?.includes('"@type":"Product"') || scripts[i].textContent?.includes('"@type": "Product"')) {
            return true;
        }
    }

    return false;
};

export const startScouting = async () => {
    // Check if extension is enabled
    const storageData = await chrome.storage.local.get(['extensionEnabled']);
    const isEnabled = storageData.extensionEnabled !== false; // Default true

    if (!isEnabled) {
        console.log('[Wired Frame] Extension is disabled. Scout inactive.');
        return;
    }

    if (!isEcommerceSite()) {
        console.log('[Wired Frame] Non-ecommerce site detected. Scout inactive to save resources.');
        return;
    }

    console.log('[Wired Frame] E-commerce site detected. Scout active.');
    let isProcessing = false;

    const observer = new MutationObserver((mutations) => {
        if (isProcessing) return;

        let relevantTexts: string[] = [];

        mutations.forEach((mutation) => {
            // Gestiamo l'aggiunta di nuovi nodi nel DOM o i cambiamenti di testo
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const el = node as HTMLElement;
                        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH'].includes(el.tagName)) return;

                        // Prendiamo il testo interno
                        const textContent = el.innerText || el.textContent;
                        if (textContent && containsSuspiciousKeyword(textContent)) {
                            relevantTexts.push(textContent);
                        }
                    } else if (node.nodeType === Node.TEXT_NODE) {
                        const text = node.textContent;
                        if (text && containsSuspiciousKeyword(text)) {
                            relevantTexts.push(text);
                        }
                    }
                });
            } else if (mutation.type === 'characterData') {
                const text = mutation.target.textContent;
                if (text && containsSuspiciousKeyword(text)) {
                    relevantTexts.push(text);
                }
            }
        });

        if (relevantTexts.length > 0) {
            isProcessing = true;

            // Sanitizzazione 
            const validTexts = relevantTexts
                .map(text => sanitizeText(text))
                .filter(t => t.length > 0);

            // Eliminiamo i duplicati nel singolo batch
            const uniqueTexts = Array.from(new Set(validTexts));

            if (uniqueTexts.length > 0) {
                // Inviamo i frammenti al Service Worker (background script)
                chrome.runtime.sendMessage({
                    type: 'ANALYZE_DOM_SNIPPETS',
                    payload: uniqueTexts
                }).catch(err => {
                    // Ignoriamo gli errori di port closed quando il SW è inattivo o nel dev mode senza listener
                    console.debug('[Wired Frame] Background worker unready or inactive:', err);
                });
            }

            // Debounce minimo
            setTimeout(() => { isProcessing = false; }, 300);
        }
    });

    // Osserviamo body e sottoalbero
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });

    // Eseguiamo anche uno sweep iniziale per i siti (CSR o SSR) già renderizzati al caricamento
    const sweepInitialDOM = () => {
        const textNodes = Array.from(document.querySelectorAll('p, span, h1, h2, h3, h4, h5, h6, div'))
            .map(el => (el as HTMLElement).innerText)
            .filter(text => containsSuspiciousKeyword(text));

        if (textNodes.length > 0) {
            const sanitizedInitial = Array.from(new Set(textNodes.map(t => sanitizeText(t))));
            chrome.runtime.sendMessage({
                type: 'ANALYZE_DOM_SNIPPETS',
                payload: sanitizedInitial
            }).catch(e => console.debug('[Wired Frame] Background non raggiungibile:', e));
        }
    };

    sweepInitialDOM();
};
