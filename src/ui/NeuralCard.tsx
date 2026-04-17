import React from 'react';
import { AnalysisResult } from '../api/openrouter';

interface NeuralCardProps {
    finding: {
        url?: string;
        timestamp: number;
        findings: AnalysisResult[];
        snippetsAnalyzed: string[];
    };
    onHighlight: (snippets: string[]) => void;
}

export const NeuralCard: React.FC<NeuralCardProps> = ({ finding, onHighlight }) => {
    // Prende il primo report dell'array (ora c'è solo un report per tab)
    const report = finding.findings[0];
    if (!report) return null;

    const { risk_level, ethical_score, summary_report, detected_patterns, highlight_targets } = report;

    // Determina colori in base al rischio
    const isSafe = risk_level === 'Safe';
    const isScam = risk_level === 'Scam' || risk_level === 'High Risk';

    const badgeColor = isSafe ? 'bg-green-500/20 text-green-400 border-green-500/50' :
        isScam ? 'bg-red-500/20 text-red-400 border-red-500/50' :
            'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';

    const scoreColor = ethical_score >= 80 ? 'text-green-400' : (ethical_score > 40 ? 'text-yellow-400' : 'text-red-400');

    return (
        <div className="neural-glass rounded-xl p-5 mb-4 transition-all hover:neural-glass-active flex flex-col gap-4 relative overflow-hidden">
            {isScam && (
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-50"></div>
            )}

            <div className="flex justify-between items-start">
                <div className="flex flex-col gap-1 w-2/3">
                    <h3 className="text-brand-cyan font-bold tracking-widest uppercase text-xs truncate" title={finding.url || "Unknown Page"}>
                        {finding.url ? new URL(finding.url).hostname : "Audit Report"}
                    </h3>
                    {finding.url && (
                        <p className="text-[10px] text-brand-cyan/50 font-mono truncate mb-1">
                            {finding.url}
                        </p>
                    )}
                    <div className={`mt-1 inline-block px-3 py-1 rounded-full border text-xs font-bold tracking-wide uppercase self-start ${badgeColor}`}>
                        {risk_level}
                    </div>
                </div>
                <div className="flex flex-col items-end w-1/3">
                    <span className="text-[10px] text-gray-400 font-mono uppercase tracking-wider mb-1">Ethical Score</span>
                    <div className={`font-mono font-black text-2xl ${scoreColor} drop-shadow-[0_0_8px_currentColor]`}>
                        {ethical_score}<span className="text-sm opacity-50">/100</span>
                    </div>
                </div>
            </div>

            <div className="bg-black/40 p-4 rounded-lg border border-white/5 relative">
                <p className="text-sm text-gray-300 leading-relaxed font-sans">
                    {summary_report || "Analisi completata con successo."}
                </p>
            </div>

            {detected_patterns && detected_patterns.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1">
                    {detected_patterns.map((pattern, idx) => (
                        <span key={idx} className="text-[10px] font-semibold text-gray-400 bg-white/5 px-2 py-1 rounded border border-white/10 uppercase tracking-wider">
                            {pattern}
                        </span>
                    ))}
                </div>
            )}

            <div className="mt-2 flex justify-end">
                <button
                    onClick={() => onHighlight(highlight_targets?.length ? highlight_targets : finding.snippetsAnalyzed)}
                    disabled={isSafe && (!highlight_targets || highlight_targets.length === 0)}
                    className="bg-brand-cyan/10 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-brand-cyan/20 text-brand-cyan text-xs font-bold py-2 px-4 rounded border border-brand-cyan/30 transition-all shadow-[0_0_10px_rgba(0,242,255,0.1)] hover:shadow-[0_0_15px_rgba(0,242,255,0.3)] tracking-widest"
                >
                    [ HIGHLIGHT ]
                </button>
            </div>
        </div>
    );
};
