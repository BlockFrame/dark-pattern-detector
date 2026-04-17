import { useEffect, useState } from 'react';
import { NeuralCard } from './NeuralCard';

export const SidePanel = () => {
    const [history, setHistory] = useState<any[]>([]);
    const [isEnabled, setIsEnabled] = useState(true);
    const [isLoading, setIsLoading] = useState(false);

    const loadHistory = () => {
        chrome.storage.local.get(['detectionHistory']).then((res) => {
            if (Array.isArray(res.detectionHistory)) {
                // Mostriamo i più recenti in alto
                setHistory(res.detectionHistory.reverse());
            }
        });
    };

    useEffect(() => {
        loadHistory();

        // Load toggle state
        chrome.storage.local.get(['extensionEnabled']).then((res) => {
            setIsEnabled(res.extensionEnabled !== false); // default true
        });

        // Ascoltiamo nuovi update dal background
        const messageListener = (msg: any) => {
            if (msg.type === 'NEW_FINDINGS_AVAILABLE') {
                setIsLoading(false);
                loadHistory();
            } else if (msg.type === 'ANALYSIS_STARTED') {
                setIsLoading(true);
            } else if (msg.type === 'ANALYSIS_FAILED') {
                setIsLoading(false);
            }
        };
        chrome.runtime.onMessage.addListener(messageListener);

        return () => {
            chrome.runtime.onMessage.removeListener(messageListener);
        };
    }, []);

    const toggleExtension = () => {
        const newState = !isEnabled;
        setIsEnabled(newState);
        chrome.storage.local.set({ extensionEnabled: newState });
    };

    const handleHighlight = async (snippets: string[]) => {
        // Troviamo la tab attiva della finestra corrente
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (tab?.id) {
            // Iniettiamo un piccolo script per evidenziare i frammenti trovati
            chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: (snippetsToHighlight) => {
                    // Ricerca basica rudimentale nel DOM per evidenziare text nodes
                    const createHighlight = (node: Node) => {
                        // In un'estensione complessa qui si userebbe mark.js o si farebbe un replace sicuro 
                        // sui text nodes senza distruggere i listener.
                        // Per MVP: Creiamo un contorno o cambiamo lo sfondo dell'elemento padre.

                        const parent = node.parentElement;
                        if (parent) {
                            // Stile "Neural Glass" iniettato nella pagina host
                            parent.style.border = '2px solid #00F2FF';
                            parent.style.boxShadow = '0 0 15px rgba(0,242,255,0.5)';
                            parent.style.backgroundColor = 'rgba(0,242,255,0.1)';
                            parent.style.transition = 'all 0.3s ease';

                            // Scrolla in vista
                            parent.scrollIntoView({ behavior: 'smooth', block: 'center' });

                            // Rimuovi highlight dopo 5 secondi
                            setTimeout(() => {
                                parent.style.border = '';
                                parent.style.boxShadow = '';
                                parent.style.backgroundColor = '';
                            }, 5000);
                        }
                    };

                    const walkDOM = (node: Node) => {
                        if (node.nodeType === Node.TEXT_NODE) {
                            const content = node.textContent;
                            if (content && snippetsToHighlight.some(s => content.includes(s))) {
                                createHighlight(node);
                            }
                        } else {
                            if (['SCRIPT', 'STYLE'].includes((node as HTMLElement).tagName)) return;
                            node.childNodes.forEach(walkDOM);
                        }
                    };

                    walkDOM(document.body);
                },
                args: [snippets]
            });
        }
    };

    return (
        <div className="p-4 bg-brand-obsidian min-h-screen">
            <header className="mb-6 flex flex-col items-center border-b border-brand-cyan/20 pb-4 relative">
                <h1 className="text-2xl font-black tracking-widest text-[#00F2FF] text-glow uppercase">Wired Frame</h1>
                <p className="text-xs text-brand-cyan/70 tracking-widest mt-1">Dark Pattern Detector</p>

                <div className="absolute right-0 top-2 flex items-center">
                    <button
                        onClick={toggleExtension}
                        className={`w-10 h-5 rounded-full p-1 transition-colors duration-300 ease-in-out flex items-center ${isEnabled ? 'bg-brand-cyan shadow-[0_0_10px_rgba(0,242,255,0.4)]' : 'bg-gray-600'}`}
                    >
                        <div className={`w-3 h-3 bg-brand-obsidian rounded-full transform transition-transform duration-300 ${isEnabled ? 'translate-x-5' : 'translate-x-0'}`}></div>
                    </button>
                </div>
            </header>

            {!isEnabled ? (
                <div className="text-center text-red-500 font-bold tracking-widest uppercase text-sm mt-10 p-6 rounded-xl border border-red-500/20 bg-red-500/10">
                    [ Detector Offline ]
                </div>
            ) : (
                <div className="space-y-4">
                    {isLoading && (
                        <div className="neural-glass p-6 rounded-xl text-center border-brand-cyan/50 animate-pulse relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-cyan to-transparent animate-[slide_2s_linear_infinite]"></div>
                            <p className="text-brand-cyan font-mono text-sm tracking-widest">ANALYSIS IN PROGRESS...</p>
                        </div>
                    )}

                    {history.length === 0 && !isLoading ? (
                        <div className="text-center text-gray-500 text-sm mt-10 neural-glass p-6 rounded-xl">
                            Sistemi di rilevamento attivi.<br />Nessuna anomalia riscontrata finora.
                        </div>
                    ) : (
                        history.map((h, i) => (
                            <NeuralCard key={i} finding={h} onHighlight={handleHighlight} />
                        ))
                    )}
                </div>
            )}

            <footer className="mt-8 pt-4 border-t border-brand-cyan/20 flex flex-col items-center gap-2">
                <p className="text-[10px] text-gray-500 text-center uppercase tracking-widest max-w-xs leading-relaxed">
                    ⚠ Disclaimer: Report generato da IA.<br />Verifica sempre le policy ufficiali del sito.
                </p>
                <a
                    href="https://github.com/WiredFrame/dark-pattern-detector/issues/new?title=[Feedback]:%20&body=Please%20describe%20your%20feedback%20or%20the%20false%20positive/negative%20you%20encountered...%0A%0AURL:%20&labels=feedback"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-brand-cyan/70 hover:text-brand-cyan transition-colors underline decoration-brand-cyan/30 underline-offset-4 mt-2"
                >
                    Report False Positive
                </a>
            </footer>
        </div>
    );
};
