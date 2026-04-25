import React from 'react';
import { AnalysisResult } from '../api/openrouter';

interface NeuralCardProps {
    finding: {
        url?: string;
        domain?: string;
        timestamp: number;
        findings: AnalysisResult[];
        snippetsAnalyzed: string[];
    };
    onHighlight: (snippets: string[]) => void;
}

export const NeuralCard: React.FC<NeuralCardProps> = ({ finding, onHighlight }) => {
    // Only display actual violations
    const violations = finding.findings.filter(f => f.violation_detected);
    
    if (violations.length === 0) return null;

    return (
        <div className="flex flex-col gap-4">
            {violations.map((violation, idx) => {
                const { severity_score, pattern_category, explanation_it, remediation_advice, legal_reference, highlight_target } = violation;

                // Color coding based on severity (1-5)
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
                                <h3 className="text-brand-ink font-extrabold tracking-wider uppercase text-xs truncate" title={finding.url || "Unknown Page"}>
                                    {finding.domain || "Audit Report"}
                                </h3>
                                <div className={`mt-1 inline-block px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide uppercase self-start backdrop-blur-md ${badgeColor}`}>
                                    {pattern_category}
                                </div>
                            </div>
                            <div className="flex flex-col items-end w-1/4">
                                <span className="text-[10px] text-brand-ink/45 font-mono uppercase tracking-wider mb-1">Severity</span>
                                <div className={`font-mono font-black text-xl ${isHighSeverity ? 'text-rose-700' : 'text-amber-700'}`}>
                                    {severity_score}<span className="text-sm opacity-45">/5</span>
                                </div>
                            </div>
                        </div>

                        {/* Educational Mode section */}
                        <div className="bg-white/34 p-3 rounded-lg border border-white/55 relative shadow-[inset_0_1px_0_rgba(255,255,255,0.56)]">
                            <p className="text-sm text-brand-ink/80 leading-relaxed font-sans mb-2">
                                {explanation_it}
                            </p>
                            {remediation_advice && (
                                <div className="mt-2 pt-2 border-t border-brand-ink/10">
                                    <span className="text-[10px] uppercase font-bold text-brand-cyan tracking-wider block mb-1">Consiglio</span>
                                    <p className="text-xs text-brand-ink/70 leading-relaxed italic">
                                        {remediation_advice}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-between items-center mt-2">
                            <span className="text-[10px] text-brand-ink/50 font-mono tracking-widest uppercase">
                                Riferimento: {legal_reference}
                            </span>
                            <button
                                onClick={() => onHighlight(highlight_target ? [highlight_target] : finding.snippetsAnalyzed)}
                                disabled={!highlight_target && finding.snippetsAnalyzed.length === 0}
                                className="glass-button disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/70 text-brand-ink text-xs font-bold py-1.5 px-3 rounded transition-all tracking-widest"
                            >
                                Mostra in pagina
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
