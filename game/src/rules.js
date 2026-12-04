// rules.js - WORDECHO's chain rules, kept apart from the page so the game can
// be reasoned about (and shown in the outline) as pure checks:
//   1. A word must start with the last letter of the word before it.
//   2. It must be in the deck (words.js) and at least 3 letters long.
//   3. No word may repeat inside one chain.
//   4. Every fourth link is an ECHO link: the word must contain the required
//      letter twice, and it scores double - the game's namesake twist.
// Scoring is the word's letter values, plus a time bonus for answering with
// seconds to spare, times the echo multiplier when it applies.

import { ALL_WORDS, wordScore } from './words.js';

export const ROUND = {
  secondsPerWord: 12,   // the clock each new link starts with
  wrongPenaltySeconds: 2,
  echoEvery: 4,          // every 4th link is an echo link
  minLength: 3,
};

export function requiredLetter(currentWord) {
  return currentWord[currentWord.length - 1];
}

export function isEchoLink(chainLength) {
  // chainLength counts links already played; the next link is an echo when
  // its position in the chain is a multiple of ROUND.echoEvery.
  return (chainLength + 1) % ROUND.echoEvery === 0;
}

export function countLetter(word, letter) {
  let n = 0;
  for (const ch of word) if (ch === letter) n++;
  return n;
}

// Returns { ok, reason } - reason is the exact feedback line the player sees,
// because in this game the feedback IS the teaching.
export function checkWord(candidate, currentWord, usedWords, chainLength) {
  const word = candidate.trim().toLowerCase();
  if (word.length < ROUND.minLength) return { ok: false, reason: 'Too short - three letters or more.' };
  if (!/^[a-z]+$/.test(word)) return { ok: false, reason: 'Letters only, no spaces or symbols.' };
  const need = requiredLetter(currentWord);
  if (word[0] !== need) return { ok: false, reason: `It has to start with ${need.toUpperCase()} - the last letter of ${currentWord.toUpperCase()}.` };
  if (usedWords.has(word)) return { ok: false, reason: `${word.toUpperCase()} is already in this chain.` };
  if (!ALL_WORDS.has(word)) return { ok: false, reason: `${word.toUpperCase()} is not in the deck. Try a common word.` };
  if (isEchoLink(chainLength) && countLetter(word, need) < 2) {
    return { ok: false, reason: `ECHO link! The word must use ${need.toUpperCase()} twice.` };
  }
  return { ok: true, word };
}

export function scoreWord(word, secondsLeft, chainLength) {
  const base = wordScore(word);
  const timeBonus = Math.ceil(secondsLeft);
  const total = (base + timeBonus) * (isEchoLink(chainLength) ? 2 : 1);
  return { base, timeBonus, total, echo: isEchoLink(chainLength) };
}
