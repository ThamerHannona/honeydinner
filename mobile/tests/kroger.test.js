import { afterEach, describe, expect, test } from 'bun:test';
import { formatKrogerPrice, isValidZip, krogerReady } from '../src/lib/services/kroger';

describe('kroger helpers', () => {
  test('ZIP codes must be five digits', () => {
    expect(isValidZip('94110')).toBe(true);
    expect(isValidZip(' 45202 ')).toBe(true);
    expect(isValidZip('9411')).toBe(false);
    expect(isValidZip('941101')).toBe(false);
    expect(isValidZip('abcde')).toBe(false);
    expect(isValidZip('')).toBe(false);
  });

  test('prices render as dollars when present', () => {
    expect(formatKrogerPrice(3.5)).toBe('$3.50');
    expect(formatKrogerPrice(0)).toBe('$0.00');
    expect(formatKrogerPrice(null)).toBe(null);
  });
});

describe('krogerReady gating', () => {
  const original = globalThis.fetch;
  afterEach(() => { globalThis.fetch = original; });

  test('returns false when the server says it is not configured', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({ configured: false }), { status: 200, headers: { 'content-type': 'application/json' } });
    expect(await krogerReady()).toBe(false);
  });

  test('returns true only when configured is true', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({ configured: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    expect(await krogerReady()).toBe(true);
  });

  test('returns false when the request fails', async () => {
    globalThis.fetch = async () => { throw new Error('offline'); };
    expect(await krogerReady()).toBe(false);
  });
});
