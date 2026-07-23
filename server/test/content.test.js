// content.test.js — structure, bank-integrity, deal, scoring, and sensitivity
// checks on the Spy Ring content. The core promise: 36 verified Revolution
// review questions in three 12-item categories, drawn 3 per mission (tier-ramped,
// no repeats), graded verdict-only, while the Suspicion meter stays pure drama.
// These guard the spec's §10 checklist: the draw is on-theme and repeat-free,
// Mission 4 pulls one hard item per category, every item has exactly one right
// answer, all-right = 100% / all-wrong = 0%, the Armistead beats are exact, and
// Suspicion never touches accuracy.
import test from 'node:test';
import assert from 'node:assert/strict';
import game, {
  BANK, ALL_ITEMS, CATEGORIES, MISSIONS, METERS, SUSPICION,
  dealSteps, endingFor, ENDINGS, EPILOGUE,
  MASTER_MIN, COURIER_MIN, TOTAL_ACTIONS, QUESTIONS_PER_MISSION, MISSION_COUNT,
} from '../src/games/usSpyRing.js';

const TIERS = ['easy', 'medium', 'hard'];
const CATS = ['causes', 'people', 'battles'];
const words = (s) => s.trim().split(/\s+/).length;

// --- shape -----------------------------------------------------------------

test('game surface: solo, no pick, one Suspicion meter, 12 actions, 4 missions', () => {
  assert.equal(game.id, 'us-spy-ring');
  assert.deepEqual(game.modes, ['solo']);
  assert.deepEqual(game.sides, ['class'], 'one class-wide group, no pick');
  assert.equal(game.soloRival, false, 'a solo puzzle, no AI rival');
  assert.equal(game.totalActions, 12);
  assert.equal(game.chapterCount, 4);
  assert.equal(TOTAL_ACTIONS, 12);
  assert.equal(QUESTIONS_PER_MISSION, 3);
  assert.equal(MISSION_COUNT, 4);
  assert.ok(game.meta.meters.suspicion, 'the Suspicion meter ships in meta');
  assert.equal(game.meta.missions.length, 4);
  assert.equal(game.meta.categories.length, 3);
});

test('bank: 3 categories x (4 easy + 4 medium + 4 hard) = 36 items', () => {
  assert.equal(ALL_ITEMS.length, 36);
  for (const cat of CATS) {
    for (const tier of TIERS) {
      assert.equal(BANK[cat][tier].length, 4, `${cat}.${tier}: 4 items`);
    }
  }
});

test('every item is well-formed: 4 choices, one right answer, length limits', () => {
  for (const it of ALL_ITEMS) {
    assert.ok(CATS.includes(it.category), `category valid: ${it.prompt}`);
    assert.ok(TIERS.includes(it.tier), `tier valid: ${it.prompt}`);
    assert.equal(it.choices.length, 4, `4 choices: ${it.prompt}`);
    assert.ok(Number.isInteger(it.answerIndex) && it.answerIndex >= 0 && it.answerIndex < 4,
      `answerIndex in range: ${it.prompt}`);
    assert.equal(new Set(it.choices).size, 4, `no duplicate choices: ${it.prompt}`);
    assert.ok(words(it.prompt) <= 20, `prompt <= 20 words: "${it.prompt}" (${words(it.prompt)})`);
    assert.ok(words(it.feedback) <= 25, `feedback <= 25 words: "${it.feedback}" (${words(it.feedback)})`);
  }
});

test('each item lives in the category/tier bucket its fields claim', () => {
  for (const cat of CATS) {
    for (const tier of TIERS) {
      for (const it of BANK[cat][tier]) {
        assert.equal(it.category, cat, `bucket category matches: ${it.prompt}`);
        assert.equal(it.tier, tier, `bucket tier matches: ${it.prompt}`);
      }
    }
  }
});

test('no duplicate prompts across the whole bank', () => {
  const prompts = ALL_ITEMS.map((it) => it.prompt);
  assert.equal(new Set(prompts).size, prompts.length, 'every prompt is unique');
});

// --- the spec's worked items (§4.2 quality bar) ----------------------------

test('the nine worked items are present with the right answer', () => {
  const find = (re) => ALL_ITEMS.find((it) => re.test(it.prompt));
  const cases = [
    [/taxing the colonies after 1763/i, /nearly doubled its debt/i],
    [/main argument against Parliament/i, /elected assemblies could tax/i],
    [/Proclamation of 1763/i, /Banned settlement west of the Appalachians/i],
    [/Tea Act made tea cheaper/i, /tricked buyers into accepting/i],
    [/wrote the Declaration of Independence/i, /Thomas Jefferson/i],
    [/Franklin do in Paris/i, /1778 alliance/i],
    [/Armistead help win Yorktown/i, /double agent/i],
    [/Saratoga called the war’s turning point/i, /convinced France to join/i],
    [/sealed Cornwallis’s fate at Yorktown/i, /French fleet blocking the Chesapeake/i],
  ];
  for (const [pRe, aRe] of cases) {
    const it = find(pRe);
    assert.ok(it, `worked item present: ${pRe}`);
    assert.ok(aRe.test(it.choices[it.answerIndex]), `right answer matches ${aRe} for ${pRe}`);
  }
});

// --- required coverage (§4.2 fill instructions) ----------------------------

test('required coverage: acts, mercantilism, the named people, the named battles', () => {
  const hay = ALL_ITEMS.map((it) => `${it.prompt} ${it.choices.join(' ')} ${it.feedback}`).join(' \n ');
  const required = [
    /Stamp Act/i, /Townshend/i, /Intolerable Acts/i, /mercantilism/i,      // Causes
    /Abigail Adams/i, /Samuel Adams/i, /Common Sense/i, /Patrick Henry/i,  // People
    /Crispus Attucks/i, /Wentworth Cheswell/i, /Mercy Otis Warren/i,
    /King George III/i, /Lafayette/i,
    /Lexington and Concord/i, /Trenton/i, /Valley Forge/i, /Treaty of Paris/i, // Battles
  ];
  for (const re of required) assert.ok(re.test(hay), `coverage includes ${re}`);
});

test('at least three items correct a famous misconception (Tea Act, Valley Forge, Washington)', () => {
  const find = (re) => ALL_ITEMS.find((it) => re.test(it.prompt));
  const tea = find(/Tea Act made tea cheaper/i);
  const valley = find(/Valley Forge during the winter/i);
  const wash = find(/despite losing many battles/i);
  assert.ok(tea && /tricked/i.test(tea.choices[tea.answerIndex]), 'Tea Act misconception');
  assert.ok(valley && /camp/i.test(valley.choices[valley.answerIndex]), 'Valley Forge camp-not-battle');
  assert.ok(wash && /outlasted/i.test(wash.choices[wash.answerIndex]), 'Washington did not win most battles');
});

// --- the deal (spec §4.1, §10) ---------------------------------------------

const inPool = (item, pool) => pool.includes(item);

test('dealSteps deals 12 steps: 3 per mission, on-theme, tier-ramped', () => {
  const steps = dealSteps(12345);
  assert.equal(steps.length, 12);
  // Mission order and grouping.
  assert.deepEqual(steps.map((s) => s.mission),
    [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], 'four missions of three, in order');
  // M1 Causes easy, M2 People medium, M3 Battles medium+hard.
  for (const s of steps.slice(0, 3)) assert.ok(inPool(s.item, BANK.causes.easy), 'M1: causes easy');
  for (const s of steps.slice(3, 6)) assert.ok(inPool(s.item, BANK.people.medium), 'M2: people medium');
  for (const s of steps.slice(6, 9)) {
    assert.ok(inPool(s.item, BANK.battles.medium) || inPool(s.item, BANK.battles.hard), 'M3: battles medium/hard');
  }
});

test('Mission 4 pulls exactly one HARD item from each category', () => {
  const steps = dealSteps(777);
  const m4 = steps.slice(9).map((s) => s.item);
  assert.equal(m4.length, 3);
  for (const it of m4) assert.equal(it.tier, 'hard', 'every Mission 4 item is hard');
  const cats = m4.map((it) => it.category).sort();
  assert.deepEqual(cats, ['battles', 'causes', 'people'], 'one hard from each category');
});

test('no item repeats within a single run (across all 12 steps)', () => {
  for (const seed of [1, 2, 3, 99, 4242, 88888]) {
    const items = dealSteps(seed).map((s) => s.item);
    assert.equal(new Set(items).size, 12, `seed ${seed}: 12 distinct items`);
    // The only overlap risk is battles: M3 draws from medium+hard, M4 reserves one
    // hard battle. Confirm the M4 battle is not among the M3 battle items.
    const m3 = dealSteps(seed).slice(6, 9).map((s) => s.item);
    const m4battle = dealSteps(seed).slice(9).map((s) => s.item).find((it) => it.category === 'battles');
    assert.ok(!m3.includes(m4battle), `seed ${seed}: M4 battle not reused from M3`);
  }
});

test('same seed -> identical deal; different seeds -> different deal', () => {
  const a = dealSteps(7).map((s) => s.item.prompt);
  const b = dealSteps(7).map((s) => s.item.prompt);
  const c = dealSteps(8).map((s) => s.item.prompt);
  assert.deepEqual(a, b, 'seeded deal is reproducible');
  assert.notDeepEqual(a, c, 'a different seed produces a different deal');
});

test('two fresh matches deal differently (replays differ, spec §10)', () => {
  const deckText = (state) => state.sides.class.deck.map((s) => s.item.prompt).join('|');
  const m1 = deckText(game.initMatch({ mode: 'solo', soloSide: 'class' }));
  const m2 = deckText(game.initMatch({ mode: 'solo', soloSide: 'class' }));
  assert.notEqual(m1, m2, 'two sessions get different deals');
});

// --- prompts never leak the answer key -------------------------------------

test('currentPrompt ships the question + shuffled choices — never answerIndex or feedback', () => {
  const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed: 1 });
  game.chapterEvent(state, 'class');
  const p = game.currentPrompt(state, 'class');
  assert.equal(p.kind, 'question');
  assert.ok(p.prompt.length > 5);
  assert.equal(p.choices.length, 4);
  assert.ok(!('answerIndex' in p), 'no answerIndex leaks');
  assert.ok(!('feedback' in p), 'no feedback leaks');
  assert.equal(p.questionInMission, 1);
});

test('choices are shuffled per match (the right answer is not always slot 0)', () => {
  // Across several seeds, the correct presented index should vary.
  const positions = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed });
    positions.add(game.aiMove(state, 'class').choiceIndex);
  }
  assert.ok(positions.size > 1, 'the correct answer lands in more than one slot across seeds');
});

// --- playthrough helper ----------------------------------------------------

function play(seed, chooser) {
  const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed });
  const resolutions = [];
  const events = [];
  for (let i = 0; i < TOTAL_ACTIONS; i++) {
    const ev = game.chapterEvent(state, 'class');
    if (ev) events.push(ev);
    const rightIdx = game.aiMove(state, 'class').choiceIndex;
    const choiceIndex = chooser(rightIdx, i);
    const res = game.resolve(state, 'class', { kind: 'question', choiceIndex });
    assert.ok(!res.error, `step ${i}: ${res.error}`);
    resolutions.push(res);
  }
  return { state, report: game.report(state).perSide.class, resolutions, events };
}

const pickRight = (rightIdx) => rightIdx;
const pickWrong = (rightIdx) => (rightIdx + 1) % 4;

// --- mission briefings -----------------------------------------------------

test('mission briefing fires exactly once per mission, at the boundaries', () => {
  const { events } = play(2, pickRight);
  assert.equal(events.length, 4, 'four mission briefings');
  assert.deepEqual(events.map((e) => e.mission.index), [0, 1, 2, 3]);
  assert.equal(events[2].mission.title, MISSIONS[2].title);
});

// --- accuracy is verdict-only ----------------------------------------------

test('all-right = 100% accuracy, Master of the Ring, empty miss list', () => {
  const { report } = play(99, pickRight);
  assert.equal(report.accuracy, 100);
  assert.equal(report.correct, 12);
  assert.equal(report.ending.key, 'master');
  assert.equal(report.misses.length, 0);
  assert.deepEqual(report.categories.map((c) => `${c.correct}/${c.total}`), ['4/4', '4/4', '4/4']);
});

test('all-wrong = 0% accuracy, Green Recruit, and all 12 misses land in the review list', () => {
  const { report } = play(99, pickWrong);
  assert.equal(report.accuracy, 0);
  assert.equal(report.correct, 0);
  assert.equal(report.ending.key, 'recruit');
  assert.equal(report.misses.length, 12, 'every miss appears in the review list');
  for (const m of report.misses) {
    assert.ok(m.prompt && m.correctAnswer && m.feedback && m.categoryLabel, 'each miss carries its teaching payload');
  }
});

test('accuracy is verdict-only — a mixed run scores exactly correct/12', () => {
  const { report } = play(3, (rightIdx, i) => (i % 2 === 0 ? rightIdx : (rightIdx + 1) % 4));
  assert.equal(report.correct, 6);
  assert.equal(report.accuracy, 50);
});

test('per-category report totals four questions each (Causes / People / Battles)', () => {
  const { report } = play(5, (rightIdx, i) => (i === 1 || i === 7 ? (rightIdx + 1) % 4 : rightIdx));
  const byKey = Object.fromEntries(report.categories.map((c) => [c.key, c]));
  assert.equal(byKey.causes.total, 4);
  assert.equal(byKey.people.total, 4);
  assert.equal(byKey.battles.total, 4);
  assert.equal(byKey.causes.total + byKey.people.total + byKey.battles.total, 12);
  // Two misses -> 10 correct across categories.
  assert.equal(report.categories.reduce((s, c) => s + c.correct, 0), 10);
});

// --- Suspicion is pure drama (spec §3.1) -----------------------------------

test('Suspicion starts at 0, rises on wrong, falls on right, and never goes below 0', () => {
  const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed: 11 });
  assert.equal(state.sides.class.meters.suspicion, 0);
  game.chapterEvent(state, 'class');

  // A right answer at 0 stays floored at 0 (−5 clamped).
  const rightIdx = game.aiMove(state, 'class').choiceIndex;
  let res = game.resolve(state, 'class', { kind: 'question', choiceIndex: rightIdx });
  assert.equal(res.verdict, 'right');
  assert.equal(res.suspicion.value, 0, 'floored at 0');

  // A wrong answer adds 15.
  const wrongIdx = (game.aiMove(state, 'class').choiceIndex + 1) % 4;
  res = game.resolve(state, 'class', { kind: 'question', choiceIndex: wrongIdx });
  assert.equal(res.verdict, 'wrong');
  assert.equal(res.suspicion.value, 15);
});

test('Suspicion hitting 100 triggers a close call and resets to 60 — grade untouched', () => {
  const { resolutions, report } = play(42, pickWrong); // 12 wrongs: 0,15,30,...,100->60,75,...
  const closeCalls = resolutions.filter((r) => r.suspicion.closeCall);
  assert.ok(closeCalls.length >= 1, 'the close-call cutscene fires at least once on an all-wrong run');
  for (const r of resolutions) {
    assert.ok(r.suspicion.value >= 0 && r.suspicion.value < 100, 'suspicion stays in [0,100)');
  }
  assert.equal(report.accuracy, 0, 'and none of the drama changed the 0% grade');
});

test('Suspicion never enters the score: two runs with identical answers score the same', () => {
  const a = play(8, (r, i) => (i % 3 === 0 ? (r + 1) % 4 : r)).report;
  const b = play(8, (r, i) => (i % 3 === 0 ? (r + 1) % 4 : r)).report;
  assert.equal(a.accuracy, b.accuracy);
  assert.equal(a.correct, 8); // 4 wrongs at i=0,3,6,9
});

// --- endings ---------------------------------------------------------------

test('commendation tiers: Master >= 83, Trusted Courier 50–82, Green Recruit < 50', () => {
  assert.equal(endingFor(100).key, 'master');
  assert.equal(endingFor(MASTER_MIN).key, 'master');
  assert.equal(endingFor(MASTER_MIN - 1).key, 'courier');
  assert.equal(endingFor(COURIER_MIN).key, 'courier');
  assert.equal(endingFor(COURIER_MIN - 1).key, 'recruit');
  assert.equal(endingFor(0).key, 'recruit');
  assert.ok(ENDINGS.master && ENDINGS.courier && ENDINGS.recruit);
});

test('every tier reaches the Armistead epilogue, which tells the hard truth honestly', () => {
  const { report } = play(1, pickRight);
  assert.equal(report.epilogue, EPILOGUE);
  assert.ok(/enslaved/i.test(EPILOGUE), 'names his enslavement plainly');
  assert.ok(/petition/i.test(EPILOGUE) && /Lafayette/i.test(EPILOGUE), 'freedom by petition + Lafayette testimonial');
  assert.ok(/James Armistead Lafayette/i.test(EPILOGUE), 'the chosen name');
  assert.ok(/invented/i.test(EPILOGUE), 'labels the fictional ring as inspired-by-real-history (8.29A)');
});

test('the Armistead story beats are exact (double agent; false info in, true reports out)', () => {
  const m3 = MISSIONS[2]; // The Invisible Letter — Armistead introduced
  const m4 = MISSIONS[3]; // The False Report — the masterstroke
  assert.ok(/enslaved/i.test(m3.storyBeat) && /James Armistead/i.test(m3.storyBeat));
  assert.ok(/false information/i.test(m4.storyBeat) && /true maps/i.test(m4.storyBeat));
  assert.ok(/October 19, 1781/.test(m4.dispatch.plain), 'the surrender date is exact');
  assert.ok(/711 meant Washington/i.test(MISSIONS[0].realSpyFile), 'Culper 711 = Washington cited correctly');
});

// --- resolve guards --------------------------------------------------------

test('a wrong-kind move is rejected; a bad choice index is rejected', () => {
  const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed: 1 });
  assert.equal(game.resolve(state, 'class', { kind: 'sort', choiceIndex: 0 }).error, 'wrong_step_kind');
  assert.equal(game.resolve(state, 'class', { kind: 'question', choiceIndex: 4 }).error, 'bad_choice');
  assert.equal(game.resolve(state, 'class', { kind: 'question', choiceIndex: -1 }).error, 'bad_choice');
});

test('missionDone flips true only at the mission boundaries (3rd, 6th, 9th, 12th answer)', () => {
  const { resolutions } = play(1, pickRight);
  const done = resolutions.map((r, i) => (r.missionDone ? i + 1 : null)).filter(Boolean);
  assert.deepEqual(done, [3, 6, 9, 12], 'a mission ends every three questions');
  assert.equal(resolutions[11].sideDone, true, 'the last answer ends the run');
});

test('resolve reports the verdict, the presented correct index, and the teaching line', () => {
  const state = game.initMatch({ mode: 'solo', soloSide: 'class', seed: 42 });
  game.chapterEvent(state, 'class');
  const rightIdx = game.aiMove(state, 'class').choiceIndex;
  const res = game.resolve(state, 'class', { kind: 'question', choiceIndex: (rightIdx + 1) % 4 });
  assert.equal(res.verdict, 'wrong');
  assert.equal(res.correctIndex, rightIdx, 'tells the client which choice should glow');
  assert.ok(res.feedback && res.correctAnswer, 'the why-line and the right answer ride the resolution');
  assert.ok(['causes', 'people', 'battles'].includes(res.category));
});

// --- meter metadata --------------------------------------------------------

test('the Suspicion meter and its cutscene constants ship for the client', () => {
  assert.ok(METERS.suspicion.name === 'Suspicion');
  assert.equal(SUSPICION.start, 0);
  assert.equal(SUSPICION.wrong, 15);
  assert.equal(SUSPICION.right, -5);
  assert.equal(SUSPICION.cutsceneAt, 100);
  assert.equal(SUSPICION.resetTo, 60);
});
