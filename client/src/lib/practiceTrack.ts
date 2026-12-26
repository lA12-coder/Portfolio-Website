export type PracticeTrack = 'Development' | 'Security';

const securityPattern = /\b(security|cyber|penetration|pentest|insa)\b/i;

/** Labels a portfolio item from the text already stored with it. */
export function practiceTracks(...parts: Array<string | null | undefined>): PracticeTrack[] {
  const text = parts.filter(Boolean).join(' ');
  return securityPattern.test(text) ? ['Development', 'Security'] : ['Development'];
}
