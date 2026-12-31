// The family PIN. Each phone enters it once; after that the phone holds a key (in a cookie,
// or a header for the widget) that every request must carry. The PIN itself is never stored:
// only a salted hash, and the key is derived from that hash, so changing the PIN signs out
// every phone and every widget.

export interface PinRecord {
  salt: string;
  hash: string;
}

export function validPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4}$/.test(pin);
}

export async function makePin(pin: string): Promise<PinRecord> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await sha256(`${salt}:${pin}`) };
}

export async function pinMatches(record: PinRecord, pin: string): Promise<boolean> {
  return same(await sha256(`${record.salt}:${pin}`), record.hash);
}

/** The key a phone keeps after entering the right PIN. */
export function keyFor(record: PinRecord): Promise<string> {
  return sha256(`${record.salt}:${record.hash}:phone-key`);
}

export async function keyMatches(record: PinRecord, key: string | undefined): Promise<boolean> {
  return !!key && same(await keyFor(record), key);
}

export function cookieName(token: string): string {
  return `ed_key_${token.replace(/[^A-Za-z0-9_-]/g, "")}`;
}

async function sha256(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares without stopping at the first difference, so timing gives nothing away. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
