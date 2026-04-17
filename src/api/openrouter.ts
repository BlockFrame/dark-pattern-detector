export interface AnalysisResult {
    risk_level: 'Safe' | 'Low Risk' | 'High Risk' | 'Scam' | 'Unknown';
    ethical_score: number;
    summary_report: string;
    detected_patterns: string[];
    highlight_targets: string[];
}

const SYSTEM_PROMPT = `You are an Ethical Auditor and DSA compliance expert. Analyze the following text snippets extracted from a webpage. Your goal is to determine if the page is reliable, or if it uses Dark Patterns (fake scarcity, countdown timers, confirmshaming) or omits mandatory legal data (e.g. missing VAT/P.IVA in the footer).
Write a Descriptive Report (summary_report) ALWAYS IN ENGLISH. It must be clear, synthetic, and understandable for a non-technical user. If you identify scammy, unclear, or manipulative practices, you must explicitly explain WHAT you found and WHY it is dangerous or non-compliant (max 4 sentences).
Respond EXCLUSIVELY with a single valid JSON object following this exact structure:
{
  "risk_level": "Safe" | "Low Risk" | "High Risk" | "Scam",
  "ethical_score": <number from 0 to 100, where 100 is perfect and 0 is an absolute scam>,
  "summary_report": "<Your descriptive report ALWAYS IN ENGLISH, explaining what and why, max 4 sentences>",
  "detected_patterns": ["<Pattern Name 1>", "<Pattern Name 2>"], // empty array if none
  "highlight_targets": ["<exact short phrase to highlight on the site>"] // empty array if none
}`;

export const analyzeTextWithAI = async (
    textPayload: string[],
    apiKey: string,
    modelId: string = 'openrouter/free'
): Promise<AnalysisResult> => {
    if (!apiKey) {
        throw new Error('OpenRouter API Key is missing.');
    }

    const promptText = `Analyze the following snippets extracted from a webpage:\n\n${textPayload.map((t, i) => `[Snippet ${i + 1}]: ${t}`).join('\n')}`;

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://github.com/WiredFrame', // Required by OpenRouter
                'X-Title': 'Wired Frame - Dark Pattern Detector', // Required by OpenRouter
            },
            body: JSON.stringify({
                model: modelId,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: promptText }
                ],
                // Temperature low for more deterministic/analytical responses
                temperature: 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('Invalid response format from OpenRouter');
        }

        // Try to parse JSON output. Models sometimes wrap json in markdown or add conversational fluff
        // Find the first '[' or '{' and the last ']' or '}'
        const jsonMatch = content.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
        const jsonString = jsonMatch ? jsonMatch[0] : content.replace(/```json/gi, '').replace(/```/g, '').trim();

        const parsedData = JSON.parse(jsonString);

        // Support either single object or array of objects depending on how AI answered
        const item = Array.isArray(parsedData) ? parsedData[0] : parsedData;

        return {
            risk_level: item.risk_level || 'Unknown',
            ethical_score: typeof item.ethical_score === 'number' ? item.ethical_score : 50,
            summary_report: item.summary_report || 'Impossibile generare report.',
            detected_patterns: item.detected_patterns || [],
            highlight_targets: item.highlight_targets || []
        };
    } catch (error) {
        console.error('[Wired Frame] AI Analysis failed:', error);
        throw error;
    }
};
