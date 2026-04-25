import { AnalysisResult } from '../api/openrouter';

const injectStyles = () => {
    // Avoid multiple injections
    if (document.getElementById('wired-frame-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'wired-frame-styles';
    style.textContent = `
        .wired-frame-highlight {
            position: relative;
            cursor: help;
            transition: all 0.3s ease;
            box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.8);
            border-radius: 4px;
            background-color: rgba(239, 68, 68, 0.1);
        }
        .wired-frame-highlight.severity-low {
            box-shadow: 0 0 0 2px rgba(234, 179, 8, 0.8);
            background-color: rgba(234, 179, 8, 0.1);
        }
    `;
    document.head.appendChild(style);
};

export const createTooltip = (element: HTMLElement, result: AnalysisResult) => {
    // Check if tooltip already exists
    if (element.hasAttribute('data-wired-tooltip-injected')) return;
    element.setAttribute('data-wired-tooltip-injected', 'true');

    // Add Highlight class
    element.classList.add('wired-frame-highlight');
    if (result.severity_score <= 2) {
        element.classList.add('severity-low');
    }

    // Create Tooltip container inside a Shadow DOM
    const tooltipHost = document.createElement('div');
    tooltipHost.style.position = 'absolute';
    tooltipHost.style.zIndex = '999999';
    // We append the host close to the element.
    document.body.appendChild(tooltipHost);

    const shadowRoot = tooltipHost.attachShadow({ mode: 'open' });
    
    // Glassmorphism styling isolated
    shadowRoot.innerHTML = `
        <style>
            .tooltip {
                visibility: hidden;
                opacity: 0;
                width: 250px;
                background: rgba(15, 23, 42, 0.85);
                backdrop-filter: blur(12px);
                color: #e2e8f0;
                text-align: left;
                border-radius: 8px;
                padding: 12px;
                position: absolute;
                z-index: 1000;
                bottom: 125%;
                left: 50%;
                transform: translateX(-50%);
                transition: opacity 0.3s, visibility 0.3s;
                border: 1px solid rgba(255, 255, 255, 0.1);
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
                font-family: system-ui, -apple-system, sans-serif;
                font-size: 13px;
                line-height: 1.4;
            }
            .tooltip::after {
                content: "";
                position: absolute;
                top: 100%;
                left: 50%;
                margin-left: -5px;
                border-width: 5px;
                border-style: solid;
                border-color: rgba(15, 23, 42, 0.85) transparent transparent transparent;
            }
            .title {
                font-weight: 700;
                color: ${result.severity_score > 2 ? '#ef4444' : '#eab308'};
                margin-bottom: 4px;
                display: block;
            }
            .norm {
                font-size: 11px;
                color: #94a3b8;
                display: block;
                margin-top: 6px;
                font-family: monospace;
            }
        </style>
        <div class="tooltip" id="tip">
            <span class="title">⚠️ ${result.pattern_category}</span>
            <span>${result.explanation_it}</span>
            <span class="norm">${result.legal_reference}</span>
        </div>
    `;

    const tip = shadowRoot.getElementById('tip') as HTMLElement;

    // Positioning and Hover Logic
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

export const applyHighlights = (findings: AnalysisResult[]) => {
    injectStyles();
    
    // Find text nodes matching highlight targets
    const walkDOM = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            const content = node.textContent || '';
            
            findings.forEach(finding => {
                if (!finding.violation_detected || !finding.highlight_target) return;
                
                if (content.includes(finding.highlight_target)) {
                    const parent = node.parentElement;
                    if (parent && !['SCRIPT', 'STYLE'].includes(parent.tagName)) {
                        createTooltip(parent, finding);
                    }
                }
            });
        } else {
            if (['SCRIPT', 'STYLE'].includes((node as HTMLElement).tagName)) return;
            node.childNodes.forEach(walkDOM);
        }
    };

    walkDOM(document.body);
};
