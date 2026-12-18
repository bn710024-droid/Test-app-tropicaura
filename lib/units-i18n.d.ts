export const UNIT_WORDS: Record<string, Partial<Record<string, [string, string]>>>;
export function unitNoun(noun: [string, string] | null | undefined, lang: string): [string, string] | null;
export function unitLabel(label: string | null | undefined, lang: string): string | null;
export function packLabel(label: string | null | undefined, lang: string): string | null;
export function localizeUnits<T>(p: T, lang: string): T;
export const PAYMENT_TEXTS: Record<string, Partial<Record<string, string>>>;
export function localizePayments<T>(payments: T, lang: string): T;
