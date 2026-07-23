// ResultScreen.jsx — accuracy first (the score that matters to your teacher),
// then the commendation (a cosmetic tier drawn FROM that accuracy, never the
// other way around), the per-category bars (Causes / People / Battles) so a
// student sees what to restudy, the Armistead epilogue — SAME for every tier,
// telling the hard truth honestly (spec §3.3, §11) — and the game's real
// payload: a "Review your misses" list naming every missed question and why.

import { Art } from '../../services/assets.jsx';

const TIER_ICON = { master: '🏅', courier: '🕵️', recruit: '📋' };

export default function ResultScreen({ state, dispatch }) {
  const end = state.matchEnd;
  const you = end.you;
  const ending = you.ending;

  return (
    <div className="card result-screen">
      <div className="event-kicker">Spy Ring: Crack the Code</div>
      <h1 className={`result-headline tier-${ending.key}`}>{ending.title}</h1>

      <div className="commendation-block">
        <div className="commendation-icon" aria-hidden="true">{TIER_ICON[ending.key]}</div>
        <div className="commendation-label">Commendation</div>
      </div>

      <div className="accuracy-block">
        <div className="accuracy-number">{you.accuracy}%</div>
        <div>
          <b>Your accuracy — the score your teacher sees.</b>
          <p>{you.correct} correct out of {you.total} questions. The ciphers and Suspicion were just for fun.</p>
        </div>
      </div>

      <p className="fall-note">{ending.text}</p>

      <div className="category-bars">
        {you.categories.map((c) => (
          <div key={c.key} className="category-bar-row">
            <span className="category-bar-label">{c.label}</span>
            <span className="category-bar-track">
              <span
                className="category-bar-fill"
                style={{ width: `${c.total ? (c.correct / c.total) * 100 : 0}%` }}
              />
            </span>
            <span className="category-bar-num">{c.correct}/{c.total}</span>
          </div>
        ))}
      </div>

      <div className="epilogue-card">
        <Art name="epilogue.webp" alt="James Armistead, older, holding a folded certificate, standing free on a Virginia road" className="epilogue-art" />
        <div className="event-kicker">What happened next</div>
        <p>{you.epilogue}</p>
      </div>

      <div className="miss-review">
        <h3>Review your misses {you.misses.length > 0 && `(${you.misses.length})`}</h3>
        {you.misses.length === 0 ? (
          <p className="muted">No misses — every dispatch decoded clean!</p>
        ) : (
          <ul className="miss-list">
            {you.misses.map((m, i) => (
              <li key={i} className="miss-item">
                <div className="miss-text">{m.prompt}</div>
                <div className="miss-answer">
                  <span className="miss-category-tag">{m.categoryLabel}</span>
                  <span className="miss-mission-tag muted">{m.missionTitle}</span>
                </div>
                <div className="miss-why"><b>{m.correctAnswer}.</b> {m.feedback}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="btn-col">
        <button className="btn big" onClick={() => dispatch({ type: 'play-again' })}>
          Play again — a fresh draw is waiting
        </button>
      </div>
    </div>
  );
}
