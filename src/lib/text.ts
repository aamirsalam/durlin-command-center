/** Normalizes text for matching: lowercase, trimmed, internal whitespace collapsed. */
export const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ')
