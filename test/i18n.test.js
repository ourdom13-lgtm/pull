// The English and Khmer word lists must stay in step. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../src/locales/en.js';
import km from '../src/locales/km.js';

const placeholders = (text) => (text.match(/\{[a-z]+\}/g) || []).sort();

test('every English word has a Khmer translation', () => {
  assert.deepEqual(Object.keys(km).sort(), Object.keys(en).sort());
});

test('no word is empty', () => {
  for (const [lang, words] of Object.entries({ en, km })) {
    for (const [key, text] of Object.entries(words)) assert.ok(text.trim(), `${lang}: ${key} is empty`);
  }
});

test('both languages fill in the same values', () => {
  for (const [key, text] of Object.entries(en)) {
    assert.deepEqual(placeholders(km[key]), placeholders(text), `${key} uses different values`);
  }
});

test('no full stop after the repetition sign', () => {
  // "ៗ" already ends the phrase, so "ៗ។" would be one mark too many.
  for (const [key, text] of Object.entries(km)) assert.doesNotMatch(text, /ៗ។/, `${key} has a full stop after ៗ`);
});

test('Khmer text uses Khmer letters wherever a word is Khmer', () => {
  for (const [key, text] of Object.entries(km)) {
    // A few words are the same in both languages (for example "{n} px" and "{name} — Opakar").
    if (text === en[key]) continue;
    assert.match(text, /[\u1780-\u17FF]/, `${key} has no Khmer letters: ${text}`);
  }
});
