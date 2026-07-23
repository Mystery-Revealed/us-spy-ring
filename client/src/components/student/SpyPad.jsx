// SpyPad.jsx — the student game. A small state machine over socket pushes:
// title → how to play → join → (approval) → match (4 missions, 12 questions) →
// result. Solo, no pick — every student plays the same story, just a different
// random draw. The server owns all truth; this component only renders what
// it's told.
//
// DISPLAY-ORDER GUARANTEE (the one thing worth documenting): when a mission's
// third question resolves, the server's reply batches turn:resolution (this
// question's verdict) together with chapter:event (next mission's briefing)
// and turn:begin (its first question) — all arriving before the student has
// even seen the verdict. Rendering therefore uses a STRICT priority —
// closeCall > feedback > missionComplete > briefing > turn — so a just-earned
// verdict (and the mission's decode/story/Real-Spy-File reward) is never
// silently skipped by a briefing card that technically arrived "first."

import { useEffect, useReducer, useRef, useState } from 'react';
import { getSocket, emitAck, errorText } from '../../services/socket.js';
import { Art } from '../../services/assets.jsx';
import MissionView from './MissionView.jsx';
import ResultScreen from './ResultScreen.jsx';

const initialState = {
  screen: 'title', // title | how | join | waiting_approval | match | result | ended
  joinCode: '',
  name: '',
  studentId: null,
  error: '',
  endedMessage: '',
  match: null,
  matchEnd: null,
};

function freshMatch(begin) {
  return {
    begin,
    briefing: null,        // the pending mission briefing card ("Begin Mission")
    turn: null,             // the live question
    feedback: null,          // this question's verdict, shown before advancing
    missionComplete: null,   // { mission } — decode reveal + story beat + Real Spy File
    closeCall: false,        // the Suspicion-100 cutscene, pure drama
    _afterClose: null,       // what to do once the cutscene ends
    lastResolution: null,    // { stepIndex, mission } of the most recent answer
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'ui':
      return { ...state, ...action.patch };
    case 'joined':
      return {
        ...state,
        studentId: action.studentId,
        error: '',
        screen: action.approved ? 'match' : 'waiting_approval',
      };
    case 'approved':
      return { ...state, screen: state.screen === 'waiting_approval' ? 'match' : state.screen };
    case 'match:begin':
      return { ...state, screen: 'match', matchEnd: null, match: freshMatch(action.payload) };
    case 'chapter:event': {
      if (!state.match) return state;
      return { ...state, match: { ...state.match, briefing: action.payload } };
    }
    case 'turn:begin': {
      if (!state.match) return state;
      return { ...state, match: { ...state.match, turn: action.payload } };
    }
    case 'turn:resolution': {
      if (!state.match) return state;
      // Captures the just-answered prompt/choices BEFORE turn:begin (already in
      // flight in the same server batch) overwrites match.turn with the next
      // question — FeedbackPanel needs it to show "You chose / Answer: ...".
      // lastResolution persists through feedback/closeCall/missionComplete so
      // the header keeps showing THIS question's mission/progress instead of
      // jumping ahead to the next mission the instant it silently preloads.
      const answeredTurn = state.match.turn;
      const { stepIndex, mission } = action.payload;
      return {
        ...state,
        match: {
          ...state.match,
          feedback: { ...action.payload, answeredTurn },
          lastResolution: { stepIndex, mission },
        },
      };
    }
    case 'dismiss-feedback': {
      const m = state.match;
      if (!m || !m.feedback) return state;
      const { closeCall, missionDone, mission } = m.feedback;
      const next = { ...m, feedback: null };
      if (closeCall) {
        next.closeCall = true;
        next._afterClose = missionDone ? { missionDone: true, mission } : null;
      } else if (missionDone) {
        next.missionComplete = { mission };
      }
      return { ...state, match: next };
    }
    case 'dismiss-close-call': {
      const m = state.match;
      if (!m) return state;
      const next = { ...m, closeCall: false };
      if (next._afterClose?.missionDone) next.missionComplete = { mission: next._afterClose.mission };
      next._afterClose = null;
      return { ...state, match: next };
    }
    case 'dismiss-mission-complete': {
      if (!state.match) return state;
      const next = { ...state.match, missionComplete: null };
      if (state.matchEnd) return { ...state, screen: 'result', match: next };
      return { ...state, match: next };
    }
    case 'dismiss-briefing':
      return state.match ? { ...state, match: { ...state.match, briefing: null } } : state;
    case 'match:end': {
      // Hold the result until any pending drama/feedback is dismissed.
      const m = state.match;
      const pending = m && (m.feedback || m.missionComplete || m.closeCall);
      return { ...state, matchEnd: action.payload, screen: pending ? state.screen : 'result' };
    }
    case 'sync': {
      const s = action.sync;
      if (s.screen === 'waiting_approval') return { ...state, screen: 'waiting_approval' };
      if (s.screen === 'lobby') return { ...state, screen: 'join' };
      if (s.screen === 'result') return { ...state, screen: 'result', matchEnd: s.matchEnd };
      if (s.screen === 'match') {
        const match = freshMatch(s.matchBegin);
        return {
          ...state,
          screen: 'match',
          matchEnd: null,
          match: { ...match, briefing: s.chapterEvent, turn: s.turn },
        };
      }
      return state;
    }
    case 'removed':
      return { ...initialState, screen: 'join', joinCode: state.joinCode, name: '', error: 'Your teacher removed you from the session. You can join again.' };
    case 'ended':
      return { ...initialState, screen: 'ended', endedMessage: 'Your teacher ended this session. Great spy work!' };
    case 'play-again':
      return { ...initialState, screen: 'join', joinCode: state.joinCode, name: state.name };
    default:
      return state;
  }
}

export default function SpyPad() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const socket = getSocket();
    const on = (event, type) => {
      const fn = (payload) => dispatch({ type, payload });
      socket.on(event, fn);
      return [event, fn];
    };
    const subs = [
      on('match:begin', 'match:begin'),
      on('chapter:event', 'chapter:event'),
      on('turn:begin', 'turn:begin'),
      on('turn:resolution', 'turn:resolution'),
      on('match:end', 'match:end'),
    ];
    const approved = () => dispatch({ type: 'approved' });
    const removed = () => dispatch({ type: 'removed' });
    const ended = () => dispatch({ type: 'ended' });
    socket.on('join:approved', approved);
    socket.on('student:removed', removed);
    socket.on('session:ended', ended);

    // School wifi blip: the socket reconnects → re-attach and re-sync the screen.
    const onReconnect = async () => {
      const s = stateRef.current;
      if (!s.studentId || !s.joinCode) return;
      const res = await emitAck('student:rejoin', { joinCode: s.joinCode, studentId: s.studentId });
      if (res.ok) dispatch({ type: 'sync', sync: res.sync });
    };
    socket.io.on('reconnect', onReconnect);

    return () => {
      for (const [event, fn] of subs) socket.off(event, fn);
      socket.off('join:approved', approved);
      socket.off('student:removed', removed);
      socket.off('session:ended', ended);
      socket.io.off('reconnect', onReconnect);
    };
  }, []);

  const { screen } = state;
  return (
    <div className="app student-app">
      {screen === 'title' && (
        <TitleScreen
          onStart={() => dispatch({ type: 'ui', patch: { screen: 'join' } })}
          onHow={() => dispatch({ type: 'ui', patch: { screen: 'how' } })}
        />
      )}
      {screen === 'how' && <HowToPlay onBack={() => dispatch({ type: 'ui', patch: { screen: 'title' } })} />}
      {screen === 'join' && <JoinForm state={state} dispatch={dispatch} />}
      {screen === 'waiting_approval' && (
        <WaitCard title="Hold tight!" text="Your teacher is checking names. Your first mission starts in a moment." />
      )}
      {screen === 'match' && state.match && <MissionView state={state} dispatch={dispatch} />}
      {screen === 'result' && state.matchEnd && <ResultScreen state={state} dispatch={dispatch} />}
      {screen === 'ended' && (
        <WaitCard title="Session ended" text={state.endedMessage}>
          <button className="btn" onClick={() => dispatch({ type: 'ui', patch: { ...initialState, screen: 'title' } })}>
            Back to the title screen
          </button>
        </WaitCard>
      )}
      <footer className="app-footer">Made for 8th Grade U.S. History · TEKS 8.4B, 8.4C, 8.29A, 8.29B</footer>
    </div>
  );
}

/* ---------------- small screens ---------------- */

function TitleScreen({ onStart, onHow }) {
  return (
    <div className="card title-screen">
      <Art name="title_hero.webp" alt="A hidden colonial desk with a cipher wheel, sealed letters, and candlelight" className="hero-art" />
      <h1 className="game-title">Spy Ring: Crack the Code</h1>
      <p className="tagline">Four secret letters. One spy ring. A true story hiding inside the code.</p>
      <p className="title-blurb">
        You carry messages for a Patriot spy ring. Answer review questions to power your <b>cipher</b> tools —
        secret ways of writing — and <b>decode</b> four intercepted British letters. Crack all four, and
        you'll uncover the true story of a spy the British never suspected.
      </p>
      <div className="btn-col">
        <button className="btn big" onClick={onStart}>Join your class</button>
        <button className="btn secondary" onClick={onHow}>How to play</button>
      </div>
    </div>
  );
}

function HowToPlay({ onBack }) {
  return (
    <div className="card how-screen">
      <h2>How to play</h2>
      <ol className="how-list">
        <li><b>Join with your class code</b> and your first name.</li>
        <li><b>Four missions,</b> three questions each — 12 questions total.</li>
        <li><b>Answer to power the cipher.</b> Every question you answer charges the cipher tool one stage, right or wrong — the tool always finishes and the story always continues.</li>
        <li><b>Watch Suspicion 🔦.</b> A wrong answer raises it; a right one lowers it. If it maxes out, a "close call" plays — then it drops back down. Suspicion is just drama; it never touches your score.</li>
        <li><b>After each mission,</b> the dispatch decodes, the story moves forward, and a "Real Spy File" card shows you what's true and what's invented.</li>
      </ol>
      <div className="note">
        <b>Winning versus accuracy.</b> The ciphers and the Suspicion meter are just for fun.
        <b> Your grade is accuracy — correct answers out of 12 — and nothing else.</b>
      </div>
      <h3>Words to know</h3>
      <ul className="how-list">
        <li><b>Cipher</b> — a secret way of writing.</li>
        <li><b>Decode</b> — turn secret writing back into plain words.</li>
        <li><b>Dispatch</b> — an official military message.</li>
        <li><b>Double agent</b> — a spy the enemy wrongly thinks is theirs.</li>
        <li><b>Intelligence</b> — secret information about the enemy.</li>
      </ul>
      <button className="btn" onClick={onBack}>Back</button>
    </div>
  );
}

function JoinForm({ state, dispatch }) {
  const [busy, setBusy] = useState(false);
  const set = (patch) => dispatch({ type: 'ui', patch });

  async function join() {
    if (busy) return;
    setBusy(true);
    set({ error: '' });
    const res = await emitAck('student:join', {
      joinCode: state.joinCode.trim(),
      nickname: state.name.trim(),
      mode: 'solo',
      nation: 'class',
    });
    setBusy(false);
    if (!res.ok) return set({ error: errorText(res.error) });
    dispatch({ type: 'joined', studentId: res.studentId, approved: res.approved });
  }

  const ready = state.joinCode.length === 6 && state.name.trim().length >= 2;

  return (
    <div className="card join-screen">
      <h2>Join your class</h2>
      <label htmlFor="join-code">Class code</label>
      <input
        id="join-code" inputMode="numeric" autoComplete="off" maxLength={6}
        placeholder="6-digit code" value={state.joinCode}
        onChange={(e) => set({ joinCode: e.target.value.replace(/\D/g, '') })}
      />
      <label htmlFor="join-name">Your first name</label>
      <input
        id="join-name" maxLength={20} placeholder="e.g. Ana R." value={state.name}
        onChange={(e) => set({ name: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter' && ready && !busy) join(); }}
      />

      <p className="err" role="alert">{state.error}</p>
      <div className="btn-col">
        <button className="btn big" disabled={busy || !ready} onClick={join}>
          {busy ? 'Joining…' : 'Report for duty'}
        </button>
        <button className="btn ghost" onClick={() => set({ screen: 'title', error: '' })}>Back</button>
      </div>
    </div>
  );
}

function WaitCard({ title, text, children }) {
  return (
    <div className="card wait-card">
      <div className="pulse-dot" aria-hidden="true" />
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
