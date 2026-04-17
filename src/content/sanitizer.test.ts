import { describe, it, expect } from 'vitest';
import { sanitizeText } from './sanitizer';

describe('sanitizer module', () => {
    it('should remove email addresses', () => {
        const input = 'Contact us at info@example.com for more details or admin@test.it.';
        const expected = 'Contact us at [EMAIL] for more details or [EMAIL].';
        expect(sanitizeText(input)).toBe(expected);
    });

    it('should remove phone numbers', () => {
        const input = 'Call us now at +39 340 1234567 or 00393331234567.';
        const expected = 'Call us now at [PHONE] or [PHONE].';
        expect(sanitizeText(input)).toBe(expected);
    });

    it('should remove Italian Fiscal Codes (CF)', () => {
        const input = 'Il mio codice fiscale è RSSMRA85M01H501Z, grazie.';
        const expected = 'Il mio codice fiscale è [CF], grazie.';
        expect(sanitizeText(input)).toBe(expected);
    });

    it('should handle text without PII', () => {
        const input = 'Solo pochi pezzi rimasti! Scade tra 5 minuti!';
        const expected = 'Solo pochi pezzi rimasti! Scade tra 5 minuti!';
        expect(sanitizeText(input)).toBe(expected);
    });

    it('should trim extra spaces', () => {
        const input = '   Troppi   spazi   in    questo testo.   ';
        const expected = 'Troppi spazi in questo testo.';
        expect(sanitizeText(input)).toBe(expected);
    });

    it('should handle undefined or empty strings gracefully', () => {
        expect(sanitizeText('')).toBe('');
        // @ts-ignore testing invalid input that might occur in JS at runtime
        expect(sanitizeText(null)).toBe('');
        // @ts-ignore
        expect(sanitizeText(undefined)).toBe('');
    });
});
