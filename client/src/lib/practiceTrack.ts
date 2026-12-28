export type PracticeTrack = 'Development' | 'Security';

const securityPattern = /cyber\s*security|cybersecurity|\b(security|cyber|penetration|pentest|insa)\b/i;

export function isSecurityLabel(value: string | null | undefined): boolean {
  return Boolean(value && securityPattern.test(value));
}

/** Maps a stored project category onto the Development / Security filters. */
export function tracksFromCategory(category: string | null | undefined): PracticeTrack[] {
  return isSecurityLabel(category) ? ['Security'] : ['Development'];
}

/** Labels a portfolio item from the text already stored with it. */
export function practiceTracks(...parts: Array<string | null | undefined>): PracticeTrack[] {
  const text = parts.filter(Boolean).join(' ');
  return isSecurityLabel(text) ? ['Security'] : ['Development'];
}
