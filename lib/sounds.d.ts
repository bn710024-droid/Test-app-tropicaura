export type SoundName = 'add' | 'remove' | 'love' | 'reward' | 'welcome' | 'success' | 'notice' | 'warn';
export function soundsOn(): boolean;
export function setSoundsOn(value: boolean): void;
export function nextStep(previous: { step: number; at: number }, now: number): { step: number; at: number };
export function play(name: SoundName, gesture?: boolean): void;
export function cascadeStep(i: number, n: number): number;
export function playCascade(landings: number[]): void;
