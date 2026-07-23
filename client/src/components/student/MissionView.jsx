// MissionView.jsx — one question at a time inside a mission: briefing (once,
// "Begin Mission") → the cipher panel charging as questions are answered →
// verdict feedback → (mission's 3rd question) a close-call cutscene if
// Suspicion maxed out → the decode reveal + story beat + Real Spy File card →
// next mission's briefing. The cipher charge, Suspicion lantern, and close-call
// cutscene are pure client drama (spec §3); the server's verdict is the only
// thing that ever reaches the grade.

import { useEffect, useRef, useState } from 'react';
import { emitAck, errorText } from '../../services/socket.js';
import { Art } from '../../services/assets.jsx';
import CipherStage from './CipherStage.jsx';
import SuspicionMeter, { CloseCallCutscene } from '../shared/SuspicionMeter.jsx';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function MissionView({ state, dispatch }) {
  const { match } = state;
  const { begin, briefing, turn, feedback, missionComplete, closeCall, lastResolution } = match;
  const missions = begin.meta?.missions || [];
  const totalActions = begin.meta?.totalActions || 12;

  const [submitting, setSubmitting] = useState(false);
  // Synchronous double-click lock. State alone can't stop two clicks landing in
  // the same render frame (both read the stale `submitting === false`), and the
  // second would be graded by the server against the NEXT question. The ref
  // engages immediately; `submitting` still drives the disabled styling.
  const submitLock = useRef(false);
  const [err, setErr] = useState('');

  const currentSuspicion =
    feedback?.suspicion?.value ?? turn?.meters?.suspicion ?? begin.meters?.suspicion ?? 0;

  // While showing a past moment (this question's verdict, its mission-complete
  // reward, or the close-call cutscene it triggered), the header must keep
  // describing THAT question — turn/briefing may already hold the NEXT
  // mission's data, silently preloaded in the same server batch.
  const showingPast = !!(feedback || missionComplete || closeCall);

  async function submit(idx) {
    if (submitLock.current || feedback || briefing || missionComplete || closeCall || !turn) return;
    submitLock.current = true;
    setSubmitting(true);
    setErr('');
    const res = await emitAck('student:submit_move', { move: { kind: 'question', choiceIndex: idx } });
    // Deliberately NOT unlocked on success: the ack arrives BEFORE the
    // turn:resolution push, and unlocking here would reopen a window where a
    // second tap submits against the NEXT question (server cursor has already
    // advanced). The feedback/turn effects below release the lock.
    if (!res.ok) {
      submitLock.current = false;
      setSubmitting(false);
      setErr(errorText(res.error));
    }
  }

  // Keyboard 1 / 2 / 3 / 4 — always available while a question is live.
  const canAct = !!turn && !feedback && !briefing && !missionComplete && !closeCall && !submitting;
  useEffect(() => {
    function onKey(e) {
      if (!canAct) return;
      if (['1', '2', '3', '4'].includes(e.key)) submit(Number(e.key) - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAct]);

  // Auto-advance feedback: a quick beat on right, a longer read on wrong
  // (3.4s — "You chose / Answer / why-line" is a real read at 5th-grade pace;
  // every miss is also repeated in the end-of-game review list, so nothing is
  // lost if it still goes by too fast). Arriving feedback also releases the
  // submit lock (see submit()).
  const seenFeedback = useRef(null);
  useEffect(() => {
    if (!feedback) return;
    if (seenFeedback.current === feedback.stepIndex) return;
    seenFeedback.current = feedback.stepIndex;
    submitLock.current = false;
    setSubmitting(false);
    const delay = feedback.verdict === 'right' ? 900 : 3400;
    const t = setTimeout(() => dispatch({ type: 'dismiss-feedback' }), delay);
    return () => clearTimeout(t);
  }, [feedback, dispatch]);

  // Belt-and-suspenders for the submit lock: a new question arriving (normal
  // flow, or a post-reconnect sync after a lost push) always releases it.
  // Harmless mid-feedback — canAct stays false until the feedback dismisses,
  // and submit() re-checks `feedback` before the lock matters.
  useEffect(() => {
    submitLock.current = false;
    setSubmitting(false);
  }, [turn?.stepIndex]);

  const missionIndex = showingPast
    ? lastResolution.mission
    : (turn?.mission?.index ?? briefing?.mission?.index ?? 0);
  const missionMeta = missions[missionIndex] || turn?.mission || briefing?.mission;
  const questionInMission = showingPast ? (lastResolution.stepIndex % 3) + 1 : turn?.questionInMission;
  const stepDisplay = showingPast ? lastResolution.stepIndex + 1 : turn?.stepIndex + 1;

  return (
    <div className="mission-match">
      <header className="mission-header">
        <div className="mission-chip">Mission {missionIndex + 1} of 4{missionMeta ? ` · ${missionMeta.title}` : ''}</div>
        {(turn || showingPast) && <div className="progress-chip">Q{questionInMission}/3 · {stepDisplay}/{totalActions}</div>}
        <SuspicionMeter value={currentSuspicion} />
      </header>

      <div className="mission-stage">
        {closeCall ? (
          <CloseCallCutscene onDone={() => dispatch({ type: 'dismiss-close-call' })} />
        ) : feedback ? (
          <FeedbackPanel feedback={feedback} />
        ) : missionComplete ? (
          <MissionCompleteCard
            mission={missions[missionComplete.mission]}
            onContinue={() => dispatch({ type: 'dismiss-mission-complete' })}
          />
        ) : briefing ? (
          <BriefingCard mission={briefing.mission} onGo={() => dispatch({ type: 'dismiss-briefing' })} />
        ) : turn ? (
          <QuestionPanel key={turn.stepIndex} turn={turn} onSubmit={submit} busy={submitting} />
        ) : (
          <div className="waiting-panel"><div className="pulse-dot" aria-hidden="true" /><p>Steady…</p></div>
        )}
      </div>

      <p className="err" role="alert">{err}</p>
    </div>
  );
}

/* -------- mission briefing (blocks until "Begin Mission") -------- */
// Each stage swap replaces the whole stage subtree, dropping keyboard focus to
// <body> — so the briefing and mission-complete cards move focus to their one
// primary button on mount, and the transient panels carry live-region roles so
// screen readers hear the verdict and the decoded dispatch.

function BriefingCard({ mission, onGo }) {
  const goRef = useRef(null);
  useEffect(() => { goRef.current?.focus(); }, []);
  if (!mission) return null;
  return (
    <div className="briefing-card">
      <Art name={mission.image} alt={`Scene for ${mission.title}`} className="mission-art" />
      <div className="event-kicker">Mission {mission.index + 1} of 4</div>
      <h2>{mission.title}</h2>
      <p className="briefing-text">{mission.briefing}</p>
      <p className="cipher-vocab">📖 {mission.cipher.vocab}</p>
      <button ref={goRef} className="btn big" onClick={onGo}>Begin Mission</button>
    </div>
  );
}

/* -------- the live question: cipher charge panel + 4-choice MCQ -------- */

function QuestionPanel({ turn, onSubmit, busy }) {
  const charge = turn.questionInMission - 1; // answered-so-far this mission
  // Keyed by stepIndex in the parent, so this mounts fresh per question —
  // focusing the prompt makes a screen reader read the new question and gives
  // keyboard users a sane Tab start point (next Tab = choice A).
  const promptRef = useRef(null);
  useEffect(() => { promptRef.current?.focus(); }, []);
  return (
    <div className="question-panel">
      <CipherStage
        cipher={turn.mission.cipher}
        charge={charge}
        mode="charging"
        encodedHint={turn.mission.dispatch.encodedHint}
      />
      <div className="category-chip">{turn.categoryLabel}</div>
      <p className="question-prompt" ref={promptRef} tabIndex={-1}>{turn.prompt}</p>
      <div className="choice-grid" role="group" aria-label="Answer choices">
        {turn.choices.map((c, i) => (
          <button
            key={i}
            type="button"
            className="choice-btn"
            disabled={busy}
            onClick={() => onSubmit(i)}
          >
            <span className="choice-letter">{LETTERS[i]}</span>
            <span className="choice-text">{c}</span>
          </button>
        ))}
      </div>
      <p className="question-hint muted">Tap a choice, or press 1 / 2 / 3 / 4</p>
    </div>
  );
}

/* -------- verdict + teaching line (spec: right advances fast; wrong reads) -------- */

function FeedbackPanel({ feedback }) {
  const right = feedback.verdict === 'right';
  const answered = feedback.answeredTurn;
  const chosenText = answered?.choices?.[feedback.chosenIndex];
  return (
    // role="alert": the panel mounts fresh each answer, so screen readers
    // announce the verdict + teaching line the moment they appear.
    <div className={`feedback-panel ${right ? 'right' : 'wrong'}`} role="alert">
      <div className={`verdict-tag ${right ? 'right' : 'wrong'} flash`}>
        <span aria-hidden="true">{right ? '✓' : '✗'}</span> {right ? 'Correct!' : 'Not quite'}
      </div>
      {!right && chosenText && (
        <p className="feedback-compare">
          <span className="muted">You chose:</span> {chosenText}<br />
          <span className="muted">Answer:</span> <b>{feedback.correctAnswer}</b>
        </p>
      )}
      <p className="why-text">{feedback.feedback}</p>
      <p className={`suspicion-note ${feedback.suspicion.delta > 0 ? 'up' : 'down'}`}>
        Suspicion {feedback.suspicion.delta > 0 ? `+${feedback.suspicion.delta}` : feedback.suspicion.delta}
      </p>
    </div>
  );
}

/* -------- the money moment: decode reveal + story beat + Real Spy File -------- */

function MissionCompleteCard({ mission, onContinue }) {
  const continueRef = useRef(null);
  useEffect(() => { continueRef.current?.focus(); }, []);
  if (!mission) return null;
  return (
    <div className="mission-complete-card">
      {/* role="status": politely announce the decoded dispatch + story beat. */}
      <div role="status">
        <div className="event-kicker">Dispatch decoded</div>
        <CipherStage
          cipher={mission.cipher}
          charge={3}
          mode="decoded"
          plainText={mission.dispatch.plain}
        />
        <p className="story-beat">{mission.storyBeat}</p>
        <div className="spy-file-card">
          <div className="spy-file-kicker">🕵️ Real Spy File</div>
          <p>{mission.realSpyFile}</p>
        </div>
      </div>
      <button ref={continueRef} className="btn big" onClick={onContinue}>Continue</button>
    </div>
  );
}
