// Every message the server can send must have words in both languages. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import en from '../src/locales/en.js';

test('every server message has a translation', () => {
  const source = readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  const block = source.match(/const MESSAGES = \{([\s\S]*?)\n\};/);
  assert.ok(block, 'MESSAGES table not found in server/index.js');
  const codes = [...block[1].matchAll(/^\s{2}(\w+): '/gm)].map((match) => match[1]);
  assert.ok(codes.length > 0, 'no message codes found');
  const words = Object.keys(en).filter((key) => key.startsWith('api.')).map((key) => key.slice(4));
  assert.deepEqual(words.sort(), codes.sort());
});
