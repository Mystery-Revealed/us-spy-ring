// gamemanager.test.js — drives the manager exactly the way socketHandlers does
// and inspects the emit instructions it returns. No sockets involved. Spy Ring is
// a solo decode-the-dispatch quiz with no pick and no AI rival, so these focus on
// the solo lifecycle, the single class-wide group, the mission briefings, the
// "still scores /12, verdict-only" promise, and the per-category class rows the
// Command Center needs (spec §9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameManager } from '../src/GameManager.js';
import game, { TOTAL_ACTIONS } from '../src/games/usSpyRing.js';

const PIN = '4242';

function makeSession(manager, { requireApproval = false } = {}) {
  const res = manager.createSession({ pin: PIN, requireApproval });
  assert.ok(res.joinCode, 'session created');
  return res.joinCode;
}

function join(manager, joinCode, nickname) {
  const res = manager.joinStudent({ joinCode, nickname, mode: 'solo', nation: 'class' });
  assert.ok(!res.error, `join failed: ${res.error}`);
  return res;
}

const studentEvents = (emits, studentId, name) =>
  emits.filter((e) => e.to.type === 'student' && e.to.studentId === studentId && (!name || e.event === name));
const eventsOf = (emits, name) => emits.filter((e) => e.event === name);

function liveMatch(manager, joinCode, studentId) {
  const session = manager.registry.get(joinCode);
  const student = session.students.get(studentId);
  return session.matches.get(student.matchId);
}

// Answer the current question correctly.
function answerRight(manager, joinCode, studentId) {
  const match = liveMatch(manager, joinCode, studentId);
  const move = game.aiMove(match.gameState, match.side);
  return manager.submitMove({ joinCode, studentId, move });
}

function answerAllRight(manager, joinCode, studentId) {
  let last;
  for (let i = 0; i < TOTAL_ACTIONS; i++) {
    last = answerRight(manager, joinCode, studentId);
    assert.ok(!last.error, `step ${i}: ${last.error}`);
  }
  return last;
}

test('createSession rejects a bad PIN', () => {
  const manager = new GameManager();
  assert.equal(manager.createSession({ pin: 'abc' }).error, 'bad_pin');
  assert.equal(manager.createSession({ pin: '12345' }).error, 'bad_pin');
});

test('the default game is Spy Ring', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  assert.equal(manager.registry.get(joinCode).gameId, 'us-spy-ring');
});

test('teacher ops require the right PIN', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  assert.equal(manager.endSession({ joinCode, pin: '9999' }).error, 'bad_pin');
  assert.equal(manager.setApproval({ joinCode, pin: '0000', requireApproval: false }).error, 'bad_pin');
});

test('the teacher\'s first lobby:update already shows "in_progress" (shared-engine regression guard)', () => {
  // An auto-start solo game sends this as the ONLY lobby:update until the
  // student finishes — if it were built before _startSoloMatch flips the
  // status, the teacher would see a stale "Not started" for the whole run.
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');
  const lobby = eventsOf(res.emits, 'lobby:update')[0].payload;
  assert.equal(lobby.students[0].status, 'in_progress');
});

test('a student starts on join, gets the Mission 1 briefing and the first question', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');

  const begin = studentEvents(res.emits, res.studentId, 'match:begin');
  assert.equal(begin.length, 1, 'solo match begins on join — no pairing');
  assert.equal(begin[0].payload.side, 'class');
  assert.equal(begin[0].payload.chapterCount, 4, 'four missions');
  assert.equal(begin[0].payload.rivalMeters, null, 'a solo puzzle has no rival');
  assert.equal(begin[0].payload.meters.suspicion, 0, 'Suspicion starts at 0');
  assert.equal(begin[0].payload.meta.missions.length, 4, 'the four missions ship in meta');

  const intro = studentEvents(res.emits, res.studentId, 'chapter:event');
  assert.equal(intro.length, 1, 'the Mission 1 briefing is pushed on start');
  assert.equal(intro[0].payload.mission.index, 0);
  assert.ok(intro[0].payload.mission.briefing.length > 10);

  const turn = studentEvents(res.emits, res.studentId, 'turn:begin')[0].payload;
  assert.equal(turn.kind, 'question');
  assert.ok(turn.prompt.length > 5, 'the first question text is present');
  assert.equal(turn.choices.length, 4);
});

test('answering all 12 right earns 100%, Master of the Ring, and clean category rows', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');

  const last = answerAllRight(manager, joinCode, res.studentId);
  const end = studentEvents(last.emits, res.studentId, 'match:end');
  assert.equal(end.length, 1, 'match ends after 12 answers');
  assert.equal(end[0].payload.you.accuracy, 100);
  assert.equal(end[0].payload.you.ending.key, 'master');
  assert.equal(end[0].payload.you.misses.length, 0);
  assert.deepEqual(end[0].payload.you.categories.map((c) => `${c.correct}/${c.total}`), ['4/4', '4/4', '4/4']);

  const roster = manager.roster(manager.registry.get(joinCode));
  assert.equal(roster.students[0].status, 'completed');
  assert.equal(roster.students[0].accuracy, 100);
});

test('the Mission 2, 3, and 4 briefings arrive at the mission boundaries', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');
  const sid = res.studentId;

  const introMissions = [];
  for (let i = 0; i < TOTAL_ACTIONS; i++) {
    const r = answerRight(manager, joinCode, sid);
    for (const e of studentEvents(r.emits, sid, 'chapter:event')) introMissions.push(e.payload.mission.index);
  }
  // Missions 2–4 appear as the student crosses into them (Mission 1 arrived on join).
  assert.deepEqual(introMissions, [1, 2, 3], 'exactly the Mission 2, 3, 4 briefings, in order');
});

test('a wrong answer is graded 0, rides its why-line, and raises Suspicion (not the grade)', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Bea');
  const sid = res.studentId;

  const match = liveMatch(manager, joinCode, sid);
  const rightIdx = game.aiMove(match.gameState, match.side).choiceIndex;
  const wrongIdx = (rightIdx + 1) % 4;

  const r = manager.submitMove({ joinCode, studentId: sid, move: { kind: 'question', choiceIndex: wrongIdx } });
  const resolution = studentEvents(r.emits, sid, 'turn:resolution')[0].payload;
  assert.equal(resolution.verdict, 'wrong');
  assert.equal(resolution.correctIndex, rightIdx, 'the client is told which choice should glow');
  assert.ok(resolution.feedback.length > 5, 'the why-line teaches the miss');
  assert.equal(resolution.suspicion.value, 15, 'Suspicion rose by 15');
});

test('class accuracy is a single class-wide group, and per-category class rows aggregate', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const a = join(manager, joinCode, 'Ana');
  const b = join(manager, joinCode, 'Ben');
  for (const s of [a, b]) answerAllRight(manager, joinCode, s.studentId);

  const roster = manager.roster(manager.registry.get(joinCode));
  assert.equal(roster.classAccuracy.class.count, 2, 'both students in the one class group');
  assert.equal(roster.classAccuracy.class.average, 100);

  // Spec §9: class-wide per-category rows the teacher's PDF shows.
  assert.ok(Array.isArray(roster.classCategories), 'classCategories present once students finish');
  assert.equal(roster.classCategories.length, 3);
  for (const c of roster.classCategories) {
    assert.equal(c.total, 8, 'two students x four questions per category');
    assert.equal(c.correct, 8);
    assert.equal(c.accuracy, 100);
  }
});

test('classCategories is null before anyone completes (nothing to reteach yet)', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  join(manager, joinCode, 'Ana'); // in progress, not completed
  const roster = manager.roster(manager.registry.get(joinCode));
  assert.equal(roster.classCategories, null);
});

test('approval gate: a solo student waits, then starts on approve', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager, { requireApproval: true });
  const res = join(manager, joinCode, 'Mara');
  assert.equal(res.approved, false);
  assert.equal(studentEvents(res.emits, res.studentId, 'match:begin').length, 0);

  const ok = manager.approveStudent({ joinCode, pin: PIN, studentId: res.studentId });
  assert.equal(studentEvents(ok.emits, res.studentId, 'join:approved').length, 1);
  assert.equal(studentEvents(ok.emits, res.studentId, 'match:begin').length, 1);
});

test('a wrong-kind move is rejected (every step is a question)', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');
  const bad = manager.submitMove({ joinCode, studentId: res.studentId, move: { kind: 'sort', choiceIndex: 0 } });
  assert.equal(bad.error, 'wrong_step_kind');
});

test('rejoin returns a full snapshot of the live question', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  const res = join(manager, joinCode, 'Ana');
  answerRight(manager, joinCode, res.studentId); // one answered; another pending

  manager.markDisconnected({ joinCode, studentId: res.studentId });
  const back = manager.rejoinStudent({ joinCode, studentId: res.studentId });
  assert.ok(!back.error);
  assert.equal(back.sync.screen, 'match');
  assert.equal(back.sync.turn.kind, 'question');
  assert.ok(back.sync.turn.prompt.length > 5);
  assert.equal(back.sync.turn.choices.length, 4);
});

test('end_session wipes the session from memory', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  join(manager, joinCode, 'Ana');
  const res = manager.endSession({ joinCode, pin: PIN });
  assert.ok(eventsOf(res.emits, 'session:ended').length >= 2, 'teacher + student notified');
  assert.equal(manager.registry.get(joinCode), undefined);
});

test('students cannot reach teacher data: report requires the PIN', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  assert.equal(manager.sessionReport({ joinCode, pin: '1111' }).error, 'bad_pin');
  assert.ok(manager.sessionReport({ joinCode, pin: PIN }).report);
});

// REGRESSION: the nickname filter used to substring-match mild words, so
// "Michelle" and "Shelly" tripped 'hell' and "Dickinson" tripped 'dick' — real
// students were told "Please pick a different name" and could not join at all.
test('ordinary student names are not rejected as profanity', () => {
  const manager = new GameManager();
  const joinCode = makeSession(manager);
  for (const name of ['Michelle', 'Shelly', 'Dickinson', 'Cassandra', 'Hellen', 'Damian']) {
    join(manager, joinCode, name); // join() asserts the server accepted it
  }
  // ...while the words the filter exists for are still refused.
  for (const bad of ['shit', 'Dick', 'hell']) {
    assert.throws(() => join(manager, joinCode, bad), /nickname_blocked/, `"${bad}" must still be blocked`);
  }
});
