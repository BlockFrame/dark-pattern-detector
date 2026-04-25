export interface AnalysisResult {
    violation_detected: boolean;
    pattern_category: string;
    severity_score: number;
    legal_reference: string;
    explanation_en: string;
    explanation_it: string;
    remediation_advice: string;
    highlight_target: string;
}

const SYSTEM_PROMPT = `Role: Senior Web Regulatory Compliance Expert (GDPR/DSA/EDPB).
Context: You are analyzing a web element's text to identify deceptive design patterns (Dark Patterns).
Rules: 
1. Evaluate based on EDPB Guidelines 3/2022 and DSA Art. 25.
2. Identify patterns like: Overloading, Skipping, Stirring, Hindering, Fickle, Left in the dark, Confirmshaming, Forced Action, Visual Interference, Nagging, or False Urgency.
3. Be objective. If no pattern is found, set violation_detected to false and leave fields empty.
4. Output must be valid JSON array containing one object per snippet analyzed.

Output Format: Strict JSON Array of objects.
[
  {
    "violation_detected": boolean,
    "pattern_category": "string (e.g. Overloading, Skipping, Stirring, Hindering, Fickle, Left in the dark)",
    "severity_score": number (1-5, 0 if no violation),
    "legal_reference": "string (e.g. DSA Art. 25, GDPR Art. 7)",
    "explanation_en": "string",
    "explanation_it": "string (localized message for the user)",
    "remediation_advice": "string",
    "highlight_target": "string (exact snippet text you analyzed)"
  }
]`;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const analyzeTextWithAI = async (
    textPayload: string[],
    apiKey: string,
    modelId: string = 'openrouter/auto'
): Promise<AnalysisResult[]> => {
    if (!apiKey) {
        throw new Error('OpenRouter API Key is missing.');
    }

    const promptText = `Analyze the following snippets extracted from a webpage:\n\n${textPayload.map((t, i) => `[Snippet ${i + 1}]: ${t}`).join('\n')}`;

    let retries = 3;
    let backoffTime = 1000;

    while (retries > 0) {
        try {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://github.com/WiredFrame',
                    'X-Title': 'Wired Frame - Dark Pattern Detector',
                },
                body: JSON.stringify({
                    model: modelId,
                    messages: [
                        { role: 'system', content: SYSTEM_PROMPT },
                        { role: 'user', content: promptText }
                    ],
                    temperature: 0.1
                })
            });

            if (response.status === 429) {
                retries--;
                if (retries === 0) throw new Error('Rate limit exceeded. Try again later.');
                await delay(backoffTime);
                backoffTime *= 2; // Exponential backoff
                continue;
            }

            if (!response.ok) {
                throw new Error(`API Error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            const content = data.choices?.[0]?.message?.content;

            if (!content) {
                throw new Error('Invalid response format from OpenRouter');
            }

            const jsonMatch = content.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            const jsonString = jsonMatch ? jsonMatch[0] : content.replace(/```json/gi, '').replace(/```/g, '').trim();

            const parsedData = JSON.parse(jsonString);
            return Array.isArray(parsedData) ? parsedData : [parsedData];
            
        } catch (error: any) {
            if (retries === 1) {
                console.error('[Wired Frame] AI Analysis failed:', error);
                throw error;
            }
            retries--;
            await delay(backoffTime);
            backoffTime *= 2;
        }
    }
    return [];
};
