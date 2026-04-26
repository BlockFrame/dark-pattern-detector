import { AnalysisResult } from '../api/openrouter';

const injectStyles = () => {
    if (document.getElementById('dpd-highlight-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'dpd-highlight-styles';
    style.textContent = `
        .dpd-highlight {
            position: relative;
            cursor: help;
            transition: all 0.3s ease;
            box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.8);
            border-radius: 4px;
            background-color: rgba(239, 68, 68, 0.12) !important;
            outline: none;
        }
        .dpd-highlight.severity-low {
            box-shadow: 0 0 0 3px rgba(234, 179, 8, 0.8);
            background-color: rgba(234, 179, 8, 0.12) !important;
        }
        .dpd-highlight-flash {
            animation: dpd-flash 1s ease-out;
        }
        @keyframes dpd-flash {
            0% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.6); }
            100% { box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.8); }
        }
    `;
    document.head.appendChild(style);
};

export const createTooltip = (element: HTMLElement, result: AnalysisResult) => {
    if (element.hasAttribute('data-dpd-tooltip')) return;
    element.setAttribute('data-dpd-tooltip', 'true');

    element.classList.add('dpd-highlight');
    if (result.severity_score <= 2) {
        element.classList.add('severity-low');
    }

    // Flash animation
    element.classList.add('dpd-highlight-flash');
    setTimeout(() => element.classList.remove('dpd-highlight-flash'), 1000);

    const tooltipHost = document.createElement('div');
    tooltipHost.style.position = 'absolute';
    tooltipHost.style.zIndex = '999999';
    document.body.appendChild(tooltipHost);

    const shadowRoot = tooltipHost.attachShadow({ mode: 'open' });
    
    shadowRoot.innerHTML = `
        <style>
            .tooltip {
                visibility: hidden;
                opacity: 0;
                width: 280px;
                background: rgba(15, 23, 42, 0.92);
                backdrop-filter: blur(16px);
                color: #e2e8f0;
                text-align: left;
                border-radius: 10px;
                padding: 14px;
                position: absolute;
                z-index: 1000;
                bottom: 125%;
                left: 50%;
                transform: translateX(-50%);
                transition: opacity 0.25s, visibility 0.25s;
                border: 1px solid rgba(255, 255, 255, 0.12);
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
                font-family: system-ui, -apple-system, sans-serif;
                font-size: 13px;
                line-height: 1.5;
            }
            .tooltip::after {
                content: "";
                position: absolute;
                top: 100%;
                left: 50%;
                margin-left: -6px;
                border-width: 6px;
                border-style: solid;
                border-color: rgba(15, 23, 42, 0.92) transparent transparent transparent;
            }
            .title {
                font-weight: 700;
                color: ${result.severity_score > 2 ? '#ef4444' : '#eab308'};
                margin-bottom: 6px;
                display: block;
                font-size: 14px;
            }
            .explanation {
                display: block;
                margin-bottom: 6px;
            }
            .norm {
                font-size: 11px;
                color: #94a3b8;
                display: block;
                margin-top: 6px;
                font-family: monospace;
                padding-top: 6px;
                border-top: 1px solid rgba(255,255,255,0.1);
            }
        </style>
        <div class="tooltip" id="tip">
            <span class="title">⚠️ ${result.pattern_category} (${result.severity_score}/5)</span>
            <span class="explanation">${result.explanation_it}</span>
            <span class="norm">📋 ${result.legal_reference}</span>
        </div>
    `;

    const tip = shadowRoot.getElementById('tip') as HTMLElement;

    const updatePosition = () => {
        const rect = element.getBoundingClientRect();
        tooltipHost.style.left = `${rect.left + window.scrollX + rect.width / 2}px`;
        tooltipHost.style.top = `${rect.top + window.scrollY}px`;
    };

    element.addEventListener('mouseenter', () => {
        updatePosition();
        tip.style.visibility = 'visible';
        tip.style.opacity = '1';
    });

    element.addEventListener('mouseleave', () => {
        tip.style.visibility = 'hidden';
        tip.style.opacity = '0';
    });
};

/**
 * Normalize text for fuzzy matching: lowercase, collapse whitespace, strip emoji/symbols.
 */
const normalizeText = (text: string): string => {
    return text
        .toLowerCase()
        .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}⏰🔥⚡💰🎉✨★☆]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
};

export const applyHighlights = (findings: AnalysisResult[]) => {
    injectStyles();
    
    let matchCount = 0;

    // Strategy 1: Walk text nodes for exact or fuzzy substring match
    const walkDOM = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            const content = node.textContent || '';
            const normalizedContent = normalizeText(content);
            
            findings.forEach(finding => {
                if (!finding.violation_detected || !finding.highlight_target) return;
                
                const target = finding.highlight_target;
                const normalizedTarget = normalizeText(target);
                
                // Try exact match first, then normalized match
                if (content.includes(target) || normalizedContent.includes(normalizedTarget)) {
                    const parent = node.parentElement;
                    if (parent && !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) {
                        createTooltip(parent, finding);
                        matchCount++;
                    }
                }
            });
        } else {
            const el = node as HTMLElement;
            if (!el.tagName || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG'].includes(el.tagName)) return;
            node.childNodes.forEach(walkDOM);
        }
    };

    walkDOM(document.body);

    // Strategy 2: If text node walk didn't find matches, try innerText on elements directly
    if (matchCount === 0) {
        const allElements = document.querySelectorAll('button, a, p, span, h1, h2, h3, h4, h5, h6, div, li, label, td, th, figcaption');
        
        findings.forEach(finding => {
            if (!finding.violation_detected || !finding.highlight_target) return;
            
            const normalizedTarget = normalizeText(finding.highlight_target);
            // Also try with just the first 20 chars for partial matching
            const shortTarget = normalizedTarget.substring(0, 20);
            
            allElements.forEach(el => {
                const htmlEl = el as HTMLElement;
                if (htmlEl.hasAttribute('data-dpd-tooltip')) return;
                
                const elText = normalizeText(htmlEl.innerText || '');
                
                if (elText.includes(normalizedTarget) || 
                    (shortTarget.length >= 10 && elText.includes(shortTarget))) {
                    createTooltip(htmlEl, finding);
                    matchCount++;
                }
            });
        });
    }

    // Strategy 3: Scroll to the first highlighted element
    const firstHighlight = document.querySelector('.dpd-highlight');
    if (firstHighlight) {
        firstHighlight.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    console.log(`[Dark Pattern Detector] Highlight applied: ${matchCount} elements matched.`);
};
