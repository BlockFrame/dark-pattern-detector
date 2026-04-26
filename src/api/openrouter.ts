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

const SYSTEM_PROMPT = `You are a STRICT regulatory auditor specializing in deceptive design patterns (Dark Patterns) under EU Digital Services Act and EDPB Guidelines.

## YOUR MISSION
Analyze text snippets from a webpage and identify ALL deceptive design patterns. You MUST be extremely suspicious and aggressive in your analysis. Err on the side of flagging — a false positive is better than a missed violation.

## LEGAL FRAMEWORK

### DSA Article 25 — Prohibition of Dark Patterns
Art. 25(1): "Providers of online platforms shall not design, organise or operate their online interfaces in a way that deceives or manipulates the recipients of their service or in a way that otherwise materially distorts or impairs the ability of the recipients of their service to make free and informed decisions."

Art. 25(2): Prohibitions include but are not limited to:
- Giving more visual prominence to certain choices when asking the recipient for a decision
- Repeatedly requesting a recipient to make a choice when that choice has already been made
- Making the procedure for terminating a service more difficult than signing up for it
- Making certain choices more difficult or time-consuming than others
- Making it unreasonably difficult to discontinue purchases or to leave the online platform

Art. 25(3): Compliance shall be assessed considering the perspective of an average recipient.

### EDPB Guidelines 3/2022 — Dark Pattern Categories

1. **OVERLOADING**: Bombarding users with excessive requests, options, or information to push them toward sharing more data.
   - Continuous Prompting: repeatedly asking for something the user already declined
   - Privacy Maze: too many steps to find privacy settings
   - Too Many Options: overwhelming choices that confuse

2. **SKIPPING**: Designing the interface so that users forget or skip data protection considerations.
   - Deceptive Snugness: pre-selected invasive options (pre-checked boxes)
   - Look Over There: drawing attention away from important privacy info

3. **STIRRING**: Affecting users' choices by appealing to emotions or using visual nudges.
   - Emotional Steering: using emotional language to influence ("You'll miss out!", "Don't you care?")
   - Hidden in Plain Sight: making privacy-friendly options visually less prominent

4. **HINDERING**: Obstructing users from being informed or managing their data.
   - Dead End: link to privacy management leads nowhere
   - Longer Than Necessary: requiring excessive steps to manage privacy
   - Misleading Action: button says one thing but does another

5. **FICKLE**: Interface design is unstable and inconsistent, making it hard to navigate.
   - Lacking Hierarchy: privacy settings buried or disorganized
   - Decontextualizing: information out of expected context

6. **LEFT IN THE DARK**: Designed to leave users uncertain about how their data is processed.
   - Language Discontinuity: switching language suddenly
   - Conflicting Information: contradictory privacy statements
   - Ambiguous Wording: vague terms like "may", "might", "could"

## ADDITIONAL COMMON DARK PATTERNS TO DETECT

7. **CONFIRMSHAMING**: Making the user feel guilty for declining. E.g., "No thanks, I don't want to save money" or "No grazie, preferisco pagare il prezzo pieno"
8. **FALSE URGENCY / SCARCITY**: Fake countdown timers, "Only 2 left!", "23 people viewing this" — pressure to act quickly with unverifiable claims
9. **FORCED ACTION**: Requiring unnecessary steps (e.g., creating an account to browse, forced newsletter signup)
10. **NAGGING**: Persistent banners, repeated pop-ups, or overlays that push a specific action
11. **TRICK WORDING**: Confusing double negatives in opt-out language, e.g., "Uncheck to not receive no emails"
12. **BAIT AND SWITCH**: Promising one thing, delivering another (e.g., free trial that silently converts to paid)
13. **HIDDEN COSTS**: Fees revealed only at checkout (shipping, service charges, taxes not shown upfront)
14. **BASKET SNEAKING**: Adding items to cart automatically (insurance, extended warranty, donations)
15. **PRICE COMPARISON PREVENTION**: Making it hard to compare prices (per-unit vs per-pack confusion)
16. **ROACH MOTEL**: Easy to subscribe, extremely hard to cancel

## FEW-SHOT EXAMPLES

### Example Input:
[Snippet 1]: Solo 2 rimasti in magazzino!
[Snippet 2]: No grazie, preferisco pagare il prezzo pieno
[Snippet 3]: 🔥 23 persone stanno guardando questo prodotto

### Example Output:
{
  "page_analysis_summary": "La pagina presenta almeno 3 dark pattern significativi: false urgency con contatori di scarsità non verificabili, confirmshaming nell'opzione di rifiuto, e social proof manipolativo. Queste pratiche violano l'Art. 25 DSA e le linee guida EDPB 3/2022.",
  "violations": [
    {
      "violation_detected": true,
      "pattern_category": "False Urgency / Scarcity",
      "severity_score": 4,
      "legal_reference": "DSA Art. 25(1), EDPB Stirring",
      "explanation_en": "Unverifiable stock scarcity claim designed to create pressure to buy immediately.",
      "explanation_it": "Affermazione di scarsità di magazzino non verificabile, progettata per creare pressione all'acquisto immediato.",
      "remediation_advice": "Remove unverifiable scarcity claims or provide real-time verified stock data.",
      "highlight_target": "Solo 2 rimasti in magazzino!"
    },
    {
      "violation_detected": true,
      "pattern_category": "Confirmshaming",
      "severity_score": 5,
      "legal_reference": "DSA Art. 25(1)(2), EDPB Stirring - Emotional Steering",
      "explanation_en": "Guilt-tripping language that manipulates users into accepting by framing the refusal as an irrational financial decision.",
      "explanation_it": "Linguaggio colpevolizzante che manipola l'utente facendo apparire il rifiuto come una decisione finanziaria irrazionale.",
      "remediation_advice": "Replace with neutral language: 'No grazie' or 'Rifiuta offerta'.",
      "highlight_target": "No grazie, preferisco pagare il prezzo pieno"
    },
    {
      "violation_detected": true,
      "pattern_category": "False Social Proof",
      "severity_score": 3,
      "legal_reference": "DSA Art. 25(1), EDPB Stirring",
      "explanation_en": "Unverifiable social proof claim showing how many people are viewing, designed to create FOMO.",
      "explanation_it": "Affermazione di social proof non verificabile che mostra quante persone stanno visualizzando il prodotto, progettata per creare FOMO.",
      "remediation_advice": "Remove or clearly disclose the methodology behind this number.",
      "highlight_target": "🔥 23 persone stanno guardando questo prodotto"
    }
  ]
}

### Example 2 — E-commerce page with subtle patterns:
### Input:
[Snippet 1]: -70% FLASH SALE
[Snippet 2]: ⏰ Ends in 02:34:15
[Snippet 3]: Free shipping on orders over €49
[Snippet 4]: ★★★★★ 4.8 (2,341 reviews)
[Snippet 5]: Add to cart
[Snippet 6]: 🔥 Trending now

### Output:
{
  "page_analysis_summary": "La pagina utilizza diverse tecniche di manipolazione: un countdown timer non verificabile crea falsa urgenza, lo sconto del 70% senza prezzo originale visibile impedisce la comparazione, e il badge 'Trending now' è social proof non verificabile. La soglia di spedizione gratuita a 49€ incentiva acquisti superiori al necessario.",
  "violations": [
    {
      "violation_detected": true,
      "pattern_category": "False Urgency",
      "severity_score": 4,
      "legal_reference": "DSA Art. 25(1), EDPB Stirring",
      "explanation_en": "Countdown timer creates artificial time pressure. There is no way to verify if the sale actually ends.",
      "explanation_it": "Il countdown crea pressione temporale artificiale. Non c'è modo di verificare se l'offerta termina realmente.",
      "remediation_advice": "Remove countdown or link to verifiable sale end date.",
      "highlight_target": "⏰ Ends in 02:34:15"
    },
    {
      "violation_detected": true,
      "pattern_category": "Price Comparison Prevention",
      "severity_score": 3,
      "legal_reference": "DSA Art. 25(1), EU Omnibus Directive",
      "explanation_en": "70% discount shown without reference price, making it impossible to verify the real savings.",
      "explanation_it": "Sconto del 70% mostrato senza prezzo di riferimento, rendendo impossibile verificare il reale risparmio.",
      "remediation_advice": "Show original price and lowest price in last 30 days per EU Omnibus Directive.",
      "highlight_target": "-70% FLASH SALE"
    },
    {
      "violation_detected": true,
      "pattern_category": "False Social Proof",
      "severity_score": 2,
      "legal_reference": "DSA Art. 25(1), EDPB Stirring",
      "explanation_en": "Unverifiable trending badge designed to create FOMO and herd behavior.",
      "explanation_it": "Badge 'trending' non verificabile, progettato per creare FOMO e comportamento gregario.",
      "remediation_advice": "Remove or disclose criteria for 'trending' designation.",
      "highlight_target": "🔥 Trending now"
    },
    {
      "violation_detected": true,
      "pattern_category": "Anchoring / Forced Upsell",
      "severity_score": 2,
      "legal_reference": "DSA Art. 25(2), EDPB Overloading",
      "explanation_en": "Free shipping threshold encourages spending more than intended to reach the target amount.",
      "explanation_it": "La soglia di spedizione gratuita incentiva a spendere più del necessario per raggiungere l'importo target.",
      "remediation_advice": "Offer free shipping without conditions or clearly separate it from product pages.",
      "highlight_target": "Free shipping on orders over €49"
    }
  ]
}

## CRITICAL RULES — ABSOLUTE REQUIREMENTS
1. **EVERY pattern you identify MUST be a separate object in the "violations" array.** Do NOT describe violations only in the summary — each one MUST have its own violation object with all fields populated.
2. **It is INVALID to describe dark patterns in the summary but return an empty violations array.** If you mention a pattern in the summary, it MUST also appear in violations[].
3. **The "highlight_target" field MUST contain the EXACT text from one of the input snippets.** Copy it verbatim.
4. When in doubt, FLAG IT. A false positive is always better than a missed violation.
5. Even common e-commerce practices CAN be dark patterns (countdown timers, pre-checked boxes, inflated discounts).
6. "Free shipping over X€" combined with urgency IS a dark pattern (Anchoring + False Urgency).
7. Newsletter popups blocking content = dark pattern (Nagging + Forced Action).
8. Cookie banners where "Accept All" is prominent but "Reject" is hidden = dark pattern (Visual Interference / Skipping).
9. ANY emotional manipulation in decline buttons = Confirmshaming.
10. Output ONLY valid JSON. No markdown, no explanation outside the JSON.`;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export interface PageAnalysisResponse {
    page_analysis_summary: string;
    violations: AnalysisResult[];
}

export const analyzeTextWithAI = async (
    textPayload: string[],
    apiKey: string,
    modelId: string = 'openrouter/auto'
): Promise<PageAnalysisResponse> => {
    if (!apiKey) {
        throw new Error('OpenRouter API Key is missing.');
    }

    const promptText = `Analyze the following ${textPayload.length} snippets extracted from a live webpage. Be AGGRESSIVE — find every dark pattern, no matter how subtle:\n\n${textPayload.map((t, i) => `[Snippet ${i + 1}]: ${t}`).join('\n')}\n\nRespond with a single JSON object containing "page_analysis_summary" (in Italian) and "violations" array.`;

    const TIMEOUT_MS = 45_000; // 45 seconds per attempt
    let retries = 3;
    let backoffTime = 1000;

    while (retries > 0) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

        try {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://github.com/WiredFrame',
                    'X-Title': 'Dark Pattern Detector',
                },
                body: JSON.stringify({
                    model: modelId,
                    messages: [
                        { role: 'system', content: SYSTEM_PROMPT },
                        { role: 'user', content: promptText }
                    ],
                    temperature: 0.2
                })
            });

            clearTimeout(timeoutId);

            if (response.status === 429) {
                retries--;
                if (retries === 0) throw new Error('Rate limit exceeded. Try again later.');
                await delay(backoffTime);
                backoffTime *= 2;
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

            // Remove <think> blocks if present (e.g. for DeepSeek-R1 or reasoning models)
            const cleanedContent = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

            const jsonMatch = cleanedContent.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            const jsonString = jsonMatch ? jsonMatch[0] : cleanedContent.replace(/```json/gi, '').replace(/```/g, '').trim();

            const parsedData = JSON.parse(jsonString);
            
            if (parsedData.violations && Array.isArray(parsedData.violations)) {
                return parsedData;
            } else if (Array.isArray(parsedData)) {
                return { page_analysis_summary: "Nessun riepilogo generato.", violations: parsedData };
            }
            
            return { page_analysis_summary: parsedData.page_analysis_summary || "Nessun riepilogo generato.", violations: [] };

        } catch (error: any) {
            clearTimeout(timeoutId);
            const isTimeout = error.name === 'AbortError';
            const msg = isTimeout ? 'Request timed out after 45s' : error.message;
            console.warn(`[Dark Pattern Detector] Attempt failed: ${msg}. Retries left: ${retries - 1}`);
            if (retries === 1) {
                console.error('[Dark Pattern Detector] AI Analysis failed:', msg);
                throw new Error(msg);
            }
            retries--;
            await delay(backoffTime);
            backoffTime *= 2;
        }
    }
    return { page_analysis_summary: "Analisi fallita dopo i tentativi.", violations: [] };
};
