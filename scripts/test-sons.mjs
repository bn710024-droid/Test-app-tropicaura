// Sons : la gamme monte quand les ajouts s'enchaînent ; le site a exactement le même fichier.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cascadeStep, nextStep, playCascade, play } from '../lib/sounds.js';
let run = { step: -1, at: 0 };
for (const [now, want] of [[10000, 0], [11000, 1], [12000, 2], [30000, 0]]) { run = nextStep(run, now); assert.equal(run.step, want); }
for (let i = 0; i < 20; i += 1) run = nextStep(run, run.at + 100);
assert.equal(run.step, 7, 'la gamme ne sort jamais du clavier');
const source = fs.readFileSync(new URL('../lib/sounds.js', import.meta.url), 'utf8');
assert.ok(!/localStorage|setSoundsOn/.test(source), 'les sons font partie de l’application : aucun réglage');
const steps = Array.from({ length: 20 }, (_, i) => cascadeStep(i, 20));
assert.deepEqual([steps[0], steps[19]], [0, 7]);
assert.ok(steps.every((s, i) => i === 0 || s >= steps[i - 1]), 'la cascade monte sans jamais redescendre');
playCascade([640, 700]); play('add'); play('inconnu'); // sans moteur audio : jamais d'erreur
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r/g, '');
for (const ext of ['js', 'd.ts']) if (fs.existsSync(new URL('../../site/src/lib/', import.meta.url))) assert.equal(read(`../lib/sounds.${ext}`), read(`../../site/src/lib/sounds.${ext}`));
console.log('sons : tout est bon');
