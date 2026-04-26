import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import { NeuralCard } from './NeuralCard';
import { AnalysisResult } from '../api/openrouter';

const hasChromeExtensionApi = () =>
    typeof chrome !== 'undefined' &&
    Boolean(chrome.storage?.local && chrome.runtime?.onMessage);

export const SidePanel = () => {
    const [history, setHistory] = useState<any[]>([]);
    const [isEnabled, setIsEnabled] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [trustScore, setTrustScore] = useState<number | null>(null);
    const [currentDomain, setCurrentDomain] = useState<string>('');
    const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
    const [debugMsg, setDebugMsg] = useState<string>('');

    const loadData = () => {
        if (!hasChromeExtensionApi()) return;

        chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
            if (tab && tab.url) {
                try {
                    const hostname = new URL(tab.url).hostname;
                    setCurrentDomain(hostname);
                    
                    // Request trust score
                    chrome.runtime.sendMessage({ type: 'GET_TRUST_SCORE', url: tab.url }).catch(() => {});
                } catch (e) {}
            }
        });

        chrome.storage.local.get(['detectionHistory']).then((res) => {
            if (Array.isArray(res.detectionHistory)) {
                setHistory(res.detectionHistory.reverse());
            }
        });
    };

    useEffect(() => {
        loadData();

        if (!hasChromeExtensionApi()) return;

        chrome.storage.local.get(['extensionEnabled', 'darkMode']).then((res) => {
            setIsEnabled(res.extensionEnabled !== false);
            setIsDarkMode(res.darkMode === true);
            if (res.darkMode === true) {
                document.documentElement.classList.add('dark');
            }
        });

        // Update domain whenever the active tab changes
        const handleTabActivated = () => loadData();
        const handleTabUpdated = (_tabId: number, changeInfo: { status?: string }) => {
            if (changeInfo.status === 'complete') loadData();
        };
        chrome.tabs.onActivated.addListener(handleTabActivated);
        chrome.tabs.onUpdated.addListener(handleTabUpdated);

        const messageListener = (msg: any) => {
            if (msg.type === 'NEW_FINDINGS_AVAILABLE') {
                setIsLoading(false);
                setDebugMsg(msg.debug || 'Analysis complete!');
                loadData();
            } else if (msg.type === 'ANALYSIS_STARTED') {
                setIsLoading(true);
                setDebugMsg('Analysis started. Waiting for AI...');
            } else if (msg.type === 'ANALYSIS_FAILED') {
                setIsLoading(false);
                setDebugMsg(msg.debug || 'Analysis failed. Check Service Worker logs.');
            } else if (msg.type === 'TRUST_SCORE_UPDATED') {
                setTrustScore(msg.payload);
            }
        };
        chrome.runtime.onMessage.addListener(messageListener);

        return () => {
            chrome.runtime.onMessage.removeListener(messageListener);
            chrome.tabs.onActivated.removeListener(handleTabActivated);
            chrome.tabs.onUpdated.removeListener(handleTabUpdated);
        };
    }, []);

    const toggleExtension = () => {
        const newState = !isEnabled;
        setIsEnabled(newState);
        if (!hasChromeExtensionApi()) return;
        chrome.storage.local.set({ extensionEnabled: newState });
    };

    const toggleDarkMode = () => {
        const newDark = !isDarkMode;
        setIsDarkMode(newDark);
        if (newDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        if (!hasChromeExtensionApi()) return;
        chrome.storage.local.set({ darkMode: newDark });
    };

    const handleDeepScan = async () => {
        if (!hasChromeExtensionApi() || !chrome.tabs) {
            setDebugMsg('No Chrome Extension API found');
            return;
        }
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
            setDebugMsg('No active tab found');
            return;
        }

        // Refresh current domain display
        if (tab.url) {
            try { setCurrentDomain(new URL(tab.url).hostname); } catch (_) {}
        }

        setIsLoading(true);
        setDebugMsg('Deep Scan in progress...');

        chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_DEEP_SCAN' }).catch(() => {
            setDebugMsg('Content script not found. Please refresh the page first.');
            setIsLoading(false);
        });
    };

    const generateWhistleblowerReport = () => {
        if (history.length === 0) return;
        
        const doc = new jsPDF();
        let yPos = 20;
        const pageHeight = doc.internal.pageSize.height;
        
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text('DARK PATTERN AUDIT REPORT', 20, yPos);
        yPos += 10;
        
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text(`Generated by Dark Pattern Detector`, 20, yPos);
        yPos += 10;
        
        doc.text(`Domain: ${currentDomain}`, 20, yPos);
        yPos += 7;
        doc.text(`Trust Score: ${trustScore}/100`, 20, yPos);
        yPos += 7;
        doc.text(`Date: ${new Date().toLocaleString()}`, 20, yPos);
        yPos += 15;
        
        doc.line(20, yPos, 190, yPos);
        yPos += 10;
        
        const domainHistory = history.filter(h => h.domain === currentDomain);
        if (domainHistory.length === 0) {
            doc.text(chrome.i18n.getMessage("reportNoViolations"), 20, yPos);
        } else {
            domainHistory.forEach((h, i) => {
                if (yPos > pageHeight - 30) { doc.addPage(); yPos = 20; }
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.text(`--- Audit ${i + 1} ---`, 20, yPos);
                yPos += 8;
                
                doc.setFontSize(10);
                doc.setFont('helvetica', 'normal');
                const urlLines = doc.splitTextToSize(`URL: ${h.url}`, 170);
                doc.text(urlLines, 20, yPos);
                yPos += (urlLines.length * 5) + 5;
                
                h.findings.forEach((v: any, j: number) => {
                    if (v.violation_detected) {
                        if (yPos > pageHeight - 40) { doc.addPage(); yPos = 20; }
                        
                        doc.setFont('helvetica', 'bold');
                        doc.text(`Violation ${j + 1}: ${v.pattern_category}`, 20, yPos);
                        yPos += 5;
                        
                        doc.setFont('helvetica', 'normal');
                        doc.text(`Severity: ${v.severity_score}/5`, 25, yPos);
                        yPos += 5;
                        
                        const legalLines = doc.splitTextToSize(`Legal Reference: ${v.legal_reference}`, 165);
                        doc.text(legalLines, 25, yPos);
                        yPos += (legalLines.length * 5);
                        
                        const textLines = doc.splitTextToSize(`Found Text: "${v.highlight_target}"`, 165);
                        doc.text(textLines, 25, yPos);
                        yPos += (textLines.length * 5);
                        
                        const expLines = doc.splitTextToSize(`Explanation: ${v.explanation_it}`, 165);
                        doc.text(expLines, 25, yPos);
                        yPos += (expLines.length * 5) + 5;
                    }
                });
            });
        }
        
        doc.save(`dark-pattern-report-${currentDomain}.pdf`);
    };

    const handleHighlight = async (findings: AnalysisResult[]) => {
        if (!hasChromeExtensionApi() || !chrome.tabs) return;
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
            chrome.tabs.sendMessage(tab.id, {
                type: 'HIGHLIGHT_ELEMENTS',
                payload: findings
            }).catch(() => {});
        }
    };

    return (
        <div className="app-shell p-4">
            <header className="neural-glass mb-5 flex flex-col items-start rounded-lg p-4 relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-cyan via-brand-coral to-brand-mint opacity-80"></div>
                
                <div className="flex justify-between w-full items-start">
                    <div>
                        <p className="glass-pill mb-3 rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-brand-ink/70 dark:text-white/70">
                            {chrome.i18n.getMessage("panelTitle")}
                        </p>
                        <h1 className="text-lg font-black tracking-wide text-brand-ink dark:text-white text-glow uppercase leading-tight">Dark Pattern Detector</h1>
                        <div className="flex gap-3 mt-3">
                            <a href="#" className="flex items-center justify-center p-1.5 rounded-full bg-brand-ink/5 dark:bg-white/5 hover:bg-brand-cyan/20 text-brand-ink/60 dark:text-white/60 hover:text-brand-cyan transition-all border border-brand-ink/10 dark:border-white/10" aria-label="Discord">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" width="14" height="14" fill="currentColor">
                                    <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.2,46,96.12,53,91.08,65.69,84.69,65.69Z"/>
                                </svg>
                            </a>
                            <a href="#" className="flex items-center justify-center p-1.5 rounded-full bg-brand-ink/5 dark:bg-white/5 hover:bg-brand-cyan/20 text-brand-ink/60 dark:text-white/60 hover:text-brand-cyan transition-all border border-brand-ink/10 dark:border-white/10" aria-label="LinkedIn">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                                </svg>
                            </a>
                        </div>
                        <p className="mt-2 max-w-[200px] text-xs leading-relaxed text-brand-ink/65 dark:text-white/65 truncate" title={currentDomain}>
                            {currentDomain || chrome.i18n.getMessage("noActiveDomain")}
                        </p>
                    </div>
                    
                    <div className="flex flex-col items-end gap-3">
                        <div className="flex gap-2">
                            <button
                                onClick={toggleDarkMode}
                                aria-label="Toggle Dark Mode"
                                className="h-6 w-6 rounded-full p-1 border flex items-center justify-center bg-brand-ink/10 dark:bg-white/10 border-brand-ink/20 dark:border-white/20 transition-all text-[10px]"
                            >
                                {isDarkMode ? '🌙' : '☀️'}
                            </button>
                            <button
                                onClick={toggleExtension}
                                aria-label={isEnabled ? chrome.i18n.getMessage("deactivateDetector") : chrome.i18n.getMessage("activateDetector")}
                                className={`h-6 w-11 rounded-full p-1 transition-all duration-300 ease-in-out flex items-center border ${isEnabled ? 'bg-brand-cyan/70 border-white/70 shadow-[0_8px_22px_rgba(0,215,199,0.34)]' : 'bg-white/35 dark:bg-white/10 border-white/60 dark:border-white/20'}`}
                            >
                                <div className={`h-4 w-4 bg-white rounded-full transform transition-transform duration-300 shadow-md ${isEnabled ? 'translate-x-5' : 'translate-x-0'}`}></div>
                            </button>
                        </div>

                        <div className="flex flex-col items-end">
                            <span className="text-[10px] uppercase font-bold text-brand-ink/50 dark:text-white/50 tracking-widest">{chrome.i18n.getMessage("trustScore")}</span>
                            <span className={`font-mono font-black text-2xl ${trustScore === null ? 'text-brand-ink/40 dark:text-white/40' : trustScore > 70 ? 'text-emerald-500' : trustScore > 40 ? 'text-amber-500' : 'text-rose-500'}`}>
                                {trustScore === null ? chrome.i18n.getMessage("trustScoreUnrated") : trustScore}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 mt-4 w-full">
                    <button 
                        onClick={handleDeepScan}
                        disabled={!isEnabled || isLoading}
                        className="flex-1 glass-button text-brand-ink dark:text-white text-xs font-bold py-2 rounded transition-all tracking-widest disabled:opacity-50"
                    >
                        {chrome.i18n.getMessage("deepScan")}
                    </button>
                    <button 
                        onClick={generateWhistleblowerReport}
                        disabled={history.length === 0}
                        className="flex-1 bg-brand-ink dark:bg-brand-cyan text-white dark:text-brand-ink text-xs font-bold py-2 rounded transition-all tracking-widest disabled:opacity-50 hover:bg-brand-ink/80 dark:hover:bg-brand-cyan/80"
                    >
                        {chrome.i18n.getMessage("reportPdfTxt")}
                    </button>
                </div>
            </header>

            {!isEnabled ? (
                <div className="neural-glass mt-10 rounded-lg p-6 text-center text-sm font-bold uppercase tracking-widest text-brand-coral">
                    {chrome.i18n.getMessage("detectorOffline")}
                </div>
            ) : (
                <div className="space-y-4">
                    {isLoading && (
                        <div className="neural-glass p-5 rounded-lg relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-brand-cyan to-transparent animate-[slide_1.5s_linear_infinite]"></div>
                            <div className="flex items-center gap-3">
                                <svg className="animate-spin text-brand-cyan flex-shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" strokeLinecap="round"/>
                                </svg>
                                <div className="flex flex-col text-left">
                                    <p className="text-brand-ink dark:text-white font-bold text-xs tracking-widest uppercase">{chrome.i18n.getMessage("analysisInProgress")}</p>
                                    {currentDomain && <p className="text-brand-ink/50 dark:text-white/50 text-[10px] mt-0.5 font-mono">{currentDomain}</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    {history.length === 0 && !isLoading ? (
                        <div className="text-center text-brand-ink/60 dark:text-white/60 text-sm mt-10 neural-glass p-6 rounded-lg leading-relaxed whitespace-pre-line">
                            {chrome.i18n.getMessage("systemsActiveNoAnomalies")}
                        </div>
                    ) : (
                        history.filter(h => h.domain === currentDomain).map((h, i) => (
                            <div key={i}>
                                {h.summary && (
                                    <div className={`text-left text-sm mt-4 neural-glass p-5 rounded-lg leading-relaxed ${h.findings.length > 0 ? 'text-brand-ink/90 dark:text-white/90' : 'text-brand-ink/80 dark:text-white/80'}`}>
                                        <div className="font-bold mb-2 uppercase tracking-widest text-xs flex justify-between items-center">
                                            <span className="flex items-center gap-2">
                                                <span className={h.findings.length > 0 ? 'text-rose-500' : 'text-brand-cyan'}>
                                                    {h.findings.length > 0 
                                                        ? `⚠️ ${h.findings.length} Anomali${h.findings.length === 1 ? 'a' : 'e'} Rilevat${h.findings.length === 1 ? 'a' : 'e'}`
                                                        : 'Report AI: Nessuna Anomalia'}
                                                </span>
                                                {h.scanType && (
                                                    <span className={`text-[9px] px-1.5 py-0.5 rounded border font-bold tracking-wider ${
                                                        h.scanType === 'deep' ? 'bg-purple-400/20 text-purple-600 dark:text-purple-300 border-purple-400/40' :
                                                        'bg-emerald-400/20 text-emerald-600 dark:text-emerald-300 border-emerald-400/40'
                                                    }`}>{h.scanType === 'deep' ? 'DEEP SCAN' : 'AUTO'}</span>
                                                )}
                                            </span>
                                            <span className="font-normal text-[10px] opacity-60 text-brand-ink dark:text-white normal-case tracking-normal">{new Date(h.timestamp).toLocaleString()}</span>
                                        </div>
                                        <p className="text-sm leading-relaxed">{h.summary}</p>
                                    </div>
                                )}
                                <NeuralCard finding={h} onHighlight={handleHighlight} />
                            </div>
                        ))
                    )}
                    
                    {history.filter(h => h.domain === currentDomain).length === 0 && history.length > 0 && !isLoading && (
                         <div className="text-center text-brand-ink/60 dark:text-white/60 text-sm mt-10 neural-glass p-6 rounded-lg leading-relaxed whitespace-pre-line">
                         {chrome.i18n.getMessage("noAnomaliesOtherData")}
                     </div>
                    )}
                    
                    {debugMsg && (
                        <div className="mt-4 p-2 text-xs font-mono bg-black/80 text-green-400 rounded">
                            {debugMsg}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
