#!/usr/bin/env node
// A fechadura é local e não toca banco. Exercitamos somente os hashes, sem
// localStorage e sem dados do usuário; Web Crypto do Node equivale ao browser.
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const { createPinHash, legacyPinHash, verifyPin } = await import('../../lib/pin.js');

let falhas = 0;
const ok = (condition, message, detail) => {
  if (!condition) falhas++;
  console.log(`  ${condition ? 'ok' : 'FALHA'} ${message}${condition || detail === undefined ? '' : ` → ${detail}`}`);
};

console.log('\nPIN local — hashes sem dados reais');
const pin = '483920';
const hash = await createPinHash(pin);
ok(/^v2\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(hash), 'novo PIN usa formato v2 com sal aleatório');
ok(await verifyPin(pin, hash), 'PIN v2 correto desbloqueia');
ok(!await verifyPin('483921', hash), 'PIN v2 incorreto não desbloqueia');
const second = await createPinHash(pin);
ok(hash !== second, 'o mesmo PIN gera hashes diferentes por causa do sal');

const legacy = await legacyPinHash(pin);
ok(await verifyPin(pin, legacy), 'PIN legado continua aceito para migração');
ok(!await verifyPin('0000', legacy), 'PIN legado incorreto não é aceito');

console.log(falhas ? `\nFALHOU — ${falhas} asserção(ões).` : '\nOK — PIN validado.');
process.exit(falhas ? 1 : 0);
