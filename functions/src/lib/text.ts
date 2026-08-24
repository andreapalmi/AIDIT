import { createHash } from 'node:crypto';

export function cleanText(value: string) {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function stripAccents(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeForMatch(value: string) {
  return stripAccents(cleanText(value))
    .toLocaleLowerCase('it-IT')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function stableNumericId(value: string) {
  const hex = createHash('sha256').update(value).digest('hex').slice(0, 8);
  return Number.parseInt(hex, 16) & 0x7fffffff;
}

export function truncate(value: string, maxLength: number) {
  const cleaned = cleanText(value);
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${sliced.slice(0, Math.max(lastSpace, maxLength - 30)).trim()}…`;
}

export function dedupeKeyFromTitle(title: string) {
  const stopWords = new Set([
    'bando', 'bandi', 'call', 'edizione', 'nuovo', 'nuova',
    'per', 'del', 'della', 'delle', 'dei', 'degli', 'di', 'da', 'in', 'con', 'e', 'il',
    'la', 'le', 'lo', 'gli', 'un', 'una', 'the', 'for', 'and',
  ]);

  return normalizeForMatch(title)
    .split(' ')
    .filter((token) => token.length > 2 && !stopWords.has(token))
    .sort()
    .join('-');
}
