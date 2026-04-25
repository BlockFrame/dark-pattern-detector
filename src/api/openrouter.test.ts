import { describe, it, expect, vi } from 'vitest';
import { analyzeTextWithAI } from './openrouter';

// Mock fetch per non fare chiamate reali a OpenRouter nei test
global.fetch = vi.fn() as any;

describe('OpenRouter JSON Validation', () => {
    it('should parse an object response correctly', async () => {
        const mockResponse = [
            {
                violation_detected: true,
                pattern_category: "Fake Urgency",
                severity_score: 4,
                explanation_it: "Urgenza fittizia.",
                explanation_en: "Fake urgency.",
                remediation_advice: "Rimuovi timer.",
                legal_reference: "DSA Art 25",
                highlight_target: "Scade tra 5 minuti!"
            }
        ];

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: JSON.stringify(mockResponse) } }]
            })
        });

        const result = await analyzeTextWithAI(['Scade tra 5 minuti!'], 'fake-key');
        expect(result.length).toBe(1);
        expect(result[0].violation_detected).toBe(true);
        expect(result[0].severity_score).toBe(4);
        expect(result[0].highlight_target).toBe('Scade tra 5 minuti!');
    });

    it('should handle markdown wrapped JSON', async () => {
        const mockResponse = `\`\`\`json\n[{"violation_detected":true,"pattern_category":"Scarcity","severity_score":5,"explanation_it":"Truffa evidente","explanation_en":"Scam","remediation_advice":"","legal_reference":"","highlight_target":"Solo 2 rimasti"}]\n\`\`\``;

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: mockResponse } }]
            })
        });

        const result = await analyzeTextWithAI(['Solo 2 rimasti'], 'fake-key');
        expect(result.length).toBe(1);
        expect(result[0].pattern_category).toBe('Scarcity');
        expect(result[0].severity_score).toBe(5);
        expect(result[0].explanation_it).toBe('Truffa evidente');
    });

    it('should gracefully fallback if partial schema is provided', async () => {
        const mockResponse = [{ violation_detected: false }];

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: JSON.stringify(mockResponse) } }]
            })
        });

        const result = await analyzeTextWithAI(['Safe text'], 'fake-key');
        expect(result.length).toBe(1);
        expect(result[0].violation_detected).toBe(false);
        expect(result[0].severity_score).toBeUndefined();
        expect(result[0].pattern_category).toBeUndefined();
    });
});

