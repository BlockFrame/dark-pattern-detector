import { describe, it, expect, vi } from 'vitest';
import { analyzeTextWithAI } from './openrouter';

// Mock fetch per non fare chiamate reali a OpenRouter nei test
global.fetch = vi.fn() as any;

describe('OpenRouter JSON Validation', () => {
    it('should parse an object response correctly', async () => {
        const mockResponse = {
            risk_level: 'High Risk',
            ethical_score: 20,
            summary_report: 'This site is risky.',
            detected_patterns: ['Fake timer detected'],
            highlight_targets: ['Scade tra 5 minuti!']
        };

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: JSON.stringify(mockResponse) } }]
            })
        });

        const result = await analyzeTextWithAI(['Scade tra 5 minuti!'], 'fake-key');
        expect(result.risk_level).toBe('High Risk');
        expect(result.ethical_score).toBe(20);
        expect(result.highlight_targets).toContain('Scade tra 5 minuti!');
    });

    it('should handle markdown wrapped JSON', async () => {
        const mockResponse = `\`\`\`json\n{"risk_level":"Scam","ethical_score":5,"summary_report":"Truffa evidente","detected_patterns":["Scarcity"],"highlight_targets":["Solo 2 rimasti"]}\n\`\`\``;

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: mockResponse } }]
            })
        });

        const result = await analyzeTextWithAI(['Solo 2 rimasti'], 'fake-key');
        expect(result.risk_level).toBe('Scam');
        expect(result.ethical_score).toBe(5);
        expect(result.summary_report).toBe('Truffa evidente');
    });

    it('should gracefully fallback if partial schema is provided', async () => {
        const mockResponse = { risk_level: 'Low Risk', summary_report: 'Test explanation' };

        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                choices: [{ message: { content: JSON.stringify(mockResponse) } }]
            })
        });

        const result = await analyzeTextWithAI(['Affrettati'], 'fake-key');
        expect(result.risk_level).toBe('Low Risk');
        expect(result.ethical_score).toBe(50); // default fallback
        expect(result.detected_patterns).toEqual([]); // default fallback
    });
});
