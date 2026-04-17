/**
 * Sanitizes text by removing potential PII (Personally Identifiable Information)
 * like emails, phone numbers, and potentially other sensitive patterns.
 */
export const sanitizeText = (text: string): string => {
    if (!text) return '';

    // Rimuovi Indirizzi Email
    let sanitized = text.replace(/([a-zA-Z0-9_\-\.]+)@([a-zA-Z0-9_\-\.]+)\.([a-zA-Z]{2,5})/g, '[EMAIL]');

    // Rimuovi possibli numeri di telefono / cellulari (pattern generico italiano/internazionale)
    sanitized = sanitized.replace(/(?:\+39[\s.-]?|0039[\s.-]?)?3\d{2}[\s.-]?\d{6,7}\b/g, '[PHONE]');

    // Rimuovi possibili Codici Fiscali italiani (16 caratteri alfanumerici) come precauzione aggiuntiva
    sanitized = sanitized.replace(/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/ig, '[CF]');

    // I Nomi Propi puri sono difficili da matchare senza NLP nel browser in modo leggero,
    // ci affidiamo primariamente al filtering di identificatori precisi (Email, Telefono, CF).

    // Pulizia spazi extra
    sanitized = sanitized.replace(/\s+/g, ' ').trim();

    return sanitized;
};
