import React from 'react';
import { AnalysisResult } from '../api/openrouter';

interface NeuralCardProps {
    finding: {
        url?: string;
        domain?: string;
        timestamp: number;
        findings: AnalysisResult[];
        snippetsAnalyzed: string[];
        scanType?: string;
    };
    onHighlight: (findings: AnalysisResult[]) => void;
}

const scanTypeLabel = (scanType?: string): { text: string; color: string } => {
    switch (scanType) {
        case 'deep':
            return { text: 'DEEP SCAN', color: 'bg-purple-400/20 text-purple-600 dark:text-purple-300 border-purple-400/40' };
        case 'refresh':
            return { text: 'REFRESH', color: 'bg-blue-400/20 text-blue-600 dark:text-blue-300 border-blue-400/40' };
        case 'auto':
            return { text: 'AUTO', color: 'bg-emerald-400/20 text-emerald-600 dark:text-emerald-300 border-emerald-400/40' };
        default:
            return { text: 'SCAN', color: 'bg-gray-400/20 text-gray-600 dark:text-gray-300 border-gray-400/40' };
    }
};

export const NeuralCard: React.FC<NeuralCardProps> = ({ finding, onHighlight }) => {
    const violations = finding.findings.filter(f => f.violation_detected);
    
    if (violations.length === 0) return null;

    const stLabel = scanTypeLabel(finding.scanType);

    return (
        <div className="flex flex-col gap-4">
            {violations.map((violation, idx) => {
                const { severity_score, pattern_category, explanation_it, remediation_advice, legal_reference, highlight_target } = violation;

                const isHighSeverity = severity_score > 3;
                
                const badgeColor = isHighSeverity 
                    ? 'bg-rose-400/20 text-rose-700 border-rose-400/50' 
                    : 'bg-amber-300/30 text-amber-700 border-amber-300/60';

                return (
                    <div key={idx} className="neural-glass rounded-lg p-5 transition-all duration-300 hover:neural-glass-active flex flex-col gap-3 relative overflow-hidden">
                        {isHighSeverity && (
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-rose-500 to-transparent opacity-60"></div>
                        )}

                        <div className="flex justify-between items-start mb-2">
                            <div className="flex flex-col gap-1 w-3/4">
                                <h3 className="text-brand-ink dark:text-white font-extrabold tracking-wider uppercase text-xs truncate" title={finding.url || "Unknown Page"}>
                                    {finding.domain || "Audit Report"}
                                    <span className="ml-2 font-normal text-[10px] opacity-60 normal-case tracking-normal">{new Date(finding.timestamp).toLocaleString()}</span>
                                </h3>
                                <div className="flex gap-1.5 items-center mt-1">
                                    <div className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide uppercase backdrop-blur-md ${badgeColor}`}>
                                        {pattern_category}
                                    </div>
                                    <div className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-bold tracking-wider uppercase ${stLabel.color}`}>
                                        {stLabel.text}
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col items-end w-1/4">
                                <span className="text-[10px] text-brand-ink/45 dark:text-white/45 font-mono uppercase tracking-wider mb-1">{chrome.i18n.getMessage("severity")}</span>
                                <div className={`font-mono font-black text-xl ${isHighSeverity ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                    {severity_score}<span className="text-sm opacity-45">/5</span>
                                </div>
                            </div>
                        </div>

                        {/* Educational Mode section */}
                        <div className="bg-white/34 dark:bg-white/10 p-3 rounded-lg border border-white/55 dark:border-white/20 relative shadow-[inset_0_1px_0_rgba(255,255,255,0.56)] dark:shadow-none">
                            <span className="text-[10px] uppercase font-bold text-brand-ink/50 dark:text-white/50 tracking-wider block mb-1">{chrome.i18n.getMessage("whatToKnow")}</span>
                            <p className="text-sm text-brand-ink/80 dark:text-white/80 leading-relaxed font-sans mb-2">
                                {explanation_it}
                            </p>
                            {remediation_advice && (
                                <div className="mt-2 pt-2 border-t border-brand-ink/10 dark:border-white/10">
                                    <span className="text-[10px] uppercase font-bold text-brand-cyan tracking-wider block mb-1">{chrome.i18n.getMessage("howToDefend")}</span>
                                    <p className="text-xs text-brand-ink/70 dark:text-white/70 leading-relaxed italic">
                                        {remediation_advice}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-between items-center mt-2">
                            <span className="text-[10px] text-brand-ink/50 dark:text-white/50 font-mono tracking-widest uppercase">
                                {chrome.i18n.getMessage("legalReference")}: {legal_reference}
                            </span>
                            <button
                                onClick={() => onHighlight(highlight_target ? [violation] : violations)}
                                disabled={!highlight_target && violations.length === 0}
                                className="glass-button disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/70 dark:hover:bg-white/20 text-brand-ink dark:text-white text-xs font-bold py-1.5 px-3 rounded transition-all tracking-widest"
                            >
                                {chrome.i18n.getMessage("highlightAgain")}
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
