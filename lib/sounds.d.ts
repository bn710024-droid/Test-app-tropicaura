export type SoundName = 'select' | 'open' | 'close' | 'swipe' | 'pop' | 'send' | 'add' | 'remove' | 'love' | 'reward' | 'welcome' | 'success' | 'notice' | 'warn';
export function nextStep(previous: { step: number; at: number }, now: number): { step: number; at: number };
export function play(name: SoundName, gesture?: boolean): void;
export function cascadeStep(i: number, n: number): number;
export function playCascade(landings: number[]): void;
