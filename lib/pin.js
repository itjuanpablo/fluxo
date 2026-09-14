// Funções sem estado da fechadura local. Separá-las do componente permite
// testar o formato do PIN sem montar uma tela ou acessar localStorage.
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const encoder = new TextEncoder();

export async function legacyPinHash(pin) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(pin)));
}

async function strongHash(pin, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 210000 }, key, 256);
  return hex(bits);
}

export async function createPinHash(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `v2$${salt}$${await strongHash(pin, salt)}`;
}

export async function verifyPin(pin, stored) {
  if (stored?.startsWith('v2$')) {
    const [, salt, digest] = stored.split('$');
    return Boolean(salt && digest) && await strongHash(pin, salt) === digest;
  }
  return await legacyPinHash(pin) === stored;
}
