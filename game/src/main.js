// main.js - WORDECHO's page: owns the run (current word, chain, score, the
// clock), wires the form to rules.js, paints the chain ribbon, and stages the
// screenshot states (?shot=howto|play|end). The rules themselves live in
// rules.js and the deck in words.js; this file is only the game around them.

import { WORDS_BY_LETTER } from './words.js';
import { ROUND, requiredLetter, isEchoLink, checkWord, scoreWord } from './rules.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const els = {
  score: $('stat-score'), chain: $('stat-chain'), streak: $('stat-streak'),
  timerBar: $('timer-bar'), needLine: $('need-line'), current: $('current-word'),
  echoBanner: $('echo-banner'), echoLetter: $('echo-letter'),
  form: $('answer-form'), input: $('answer'), feedback: $('feedback'),
  ribbon: $('chain-ribbon'), howto: $('howto'), end: $('end-screen'),
  endScore: $('end-score'), endChain: $('end-chain'), endWords: $('end-words'),
  endRibbon: $('end-ribbon'), endLine: $('end-line'),
};

const START_WORDS = ['garden', 'planet', 'sunset', 'harbor', 'meadow', 'rocket', 'velvet', 'candle', 'orange', 'silver', 'compass', 'lantern'];
const params = new URLSearchParams(location.search);
const STAGED = Boolean(params.get('shot'));

let game = null;

function freshGame(startWord) {
  return {
    mode: 'play',
    current: startWord,
    used: new Set([startWord]),
    chain: [],              // { word, echo, points }
    score: 0,
    streak: 0,
    bestStreak: 0,
    secondsLeft: ROUND.secondsPerWord,
  };
}

function paintCurrent() {
  const w = game.current;
  els.current.innerHTML = `${w.slice(0, -1).toUpperCase()}<span class="last-letter">${w.slice(-1).toUpperCase()}</span>`;
  const need = requiredLetter(w);
  els.needLine.textContent = game.chain.length === 0
    ? 'The chain starts with'
    : `Next word starts with ${need.toUpperCase()}`;
  els.input.placeholder = `a word starting with ${need.toUpperCase()}…`;
  const echo = isEchoLink(game.chain.length);
  els.echoBanner.classList.toggle('hidden', !echo);
  els.echoLetter.textContent = need.toUpperCase();
}

function paintStats() {
  els.score.textContent = game.score;
  els.chain.textContent = game.chain.length;
  els.streak.textContent = game.bestStreak;
  els.timerBar.style.width = `${Math.max(0, (game.secondsLeft / ROUND.secondsPerWord) * 100)}%`;
  els.timerBar.style.background = game.secondsLeft < 3.5
    ? '#ff6b5e' : 'linear-gradient(90deg, #ffb054, #ff7847)';
}

function chip(word, cls, points) {
  const span = document.createElement('span');
  span.className = `chip ${cls || ''}`;
  span.textContent = points ? `${word} +${points}` : word;
  return span;
}

function paintRibbon(into, chain, startWord) {
  into.innerHTML = '';
  into.appendChild(chip(startWord, 'start'));
  chain.forEach((link) => {
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '→';
    into.appendChild(arrow);
    into.appendChild(chip(link.word, link.echo ? 'echo' : '', link.points));
  });
}

function say(text, cls) {
  els.feedback.textContent = text;
  els.feedback.className = cls || '';
}

function playWord(raw) {
  const verdict = checkWord(raw, game.current, game.used, game.chain.length);
  if (!verdict.ok) {
    game.secondsLeft = Math.max(0, game.secondsLeft - ROUND.wrongPenaltySeconds);
    game.streak = 0;
    say(verdict.reason + ` (-${ROUND.wrongPenaltySeconds}s)`, 'bad');
    els.input.classList.remove('shake');
    void els.input.offsetWidth; // restart the shake animation
    els.input.classList.add('shake');
    sfx.bad();
    paintStats();
    return;
  }
  const word = verdict.word;
  const scored = scoreWord(word, game.secondsLeft, game.chain.length);
  game.chain.push({ word, echo: scored.echo, points: scored.total });
  game.used.add(word);
  game.current = word;
  game.score += scored.total;
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.secondsLeft = ROUND.secondsPerWord;
  say(scored.echo
    ? `${word.toUpperCase()} - ECHO landed! ${scored.base} letters + ${scored.timeBonus} time, doubled: +${scored.total}.`
    : `${word.toUpperCase()} - +${scored.total} (${scored.base} letters + ${scored.timeBonus} time).`, 'good');
  if (scored.echo) sfx.echo(); else sfx.good();
  els.input.value = '';
  paintCurrent();
  paintStats();
  paintRibbon(els.ribbon, game.chain, game.chainStart);
}

function endGame() {
  game.mode = 'end';
  els.endScore.textContent = game.score;
  els.endChain.textContent = game.chain.length;
  els.endWords.textContent = game.chain.length;
  els.endLine.textContent = game.chain.length >= 10
    ? 'The clock ran out on a chain worth framing.'
    : game.chain.length >= 5
      ? 'The clock ran out - a respectable chain.'
      : 'The clock ran out. The deck believes in you anyway.';
  paintRibbon(els.endRibbon, game.chain, game.chainStart);
  els.end.classList.remove('hidden');
  sfx.over();
}

function startGame(startWord) {
  game = freshGame(startWord || START_WORDS[Math.floor(Math.random() * START_WORDS.length)]);
  game.chainStart = game.current;
  els.howto.classList.add('hidden');
  els.end.classList.add('hidden');
  say('Type a word that starts with the last letter of the word above.');
  paintCurrent();
  paintStats();
  paintRibbon(els.ribbon, game.chain, game.chainStart);
  els.input.focus();
}

els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (game && game.mode === 'play') playWord(els.input.value);
});
$('start-btn').addEventListener('click', () => startGame());
$('again-btn').addEventListener('click', () => startGame());

// The clock: a plain animation-frame loop, paused by the end screen and
// frozen entirely in a staged screenshot state.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game && game.mode === 'play' && !STAGED) {
    game.secondsLeft -= dt;
    if (game.secondsLeft <= 0) { game.secondsLeft = 0; paintStats(); endGame(); }
    else paintStats();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ------------------------------------------------- screenshot staging (?shot=)
function stageShot(name) {
  if (name === 'howto') return; // the how-to screen is the page's first paint
  if (name === 'play') {
    startGame('garden');
    // A chain four links in, the echo just landed, the clock mid-breath.
    const links = [
      { word: 'napkin', echo: false, points: 21 },
      { word: 'network', echo: false, points: 24 },
      { word: 'kite', echo: false, points: 17 },
      { word: 'engine', echo: true, points: 76 },
    ];
    for (const link of links) { game.chain.push(link); game.used.add(link.word); }
    game.current = 'engine';
    game.score = 138; game.streak = 4; game.bestStreak = 4;
    game.secondsLeft = 8.4;
    say('ENGINE - ECHO landed! 24 letters + 14 time, doubled: +76.', 'good');
    paintCurrent(); paintStats(); paintRibbon(els.ribbon, game.chain, game.chainStart);
  } else if (name === 'end') {
    startGame('planet');
    const words = ['tiger', 'river', 'rocket', 'ticket', 'turtle', 'echo', 'orange', 'emerald', 'dolphin'];
    let total = 0;
    words.forEach((w, i) => {
      const echo = (i + 1) % ROUND.echoEvery === 0;
      const points = 18 + ((i * 13) % 22) + (echo ? 30 : 0);
      total += points;
      game.chain.push({ word: w, echo, points });
      game.used.add(w);
    });
    game.current = 'dolphin';
    game.score = total; game.bestStreak = 9; game.secondsLeft = 0;
    paintCurrent(); paintStats();
    endGame();
  }
}

if (STAGED) stageShot(params.get('shot'));
