// SuspicionMeter.jsx — the lantern 🔦. Unlike a "resource" meter (low = danger),
// Suspicion is a RISING danger gauge: higher is worse. Pure drama (spec §3.1) —
// it never touches the grade. Color + icon + number, never color alone.

import { useEffect, useRef, useState } from 'react';

export default function SuspicionMeter({ value = 0 }) {
  const prev = useRef(value);
  const [delta, setDelta] = useState(null);

  useEffect(() => {
    const change = value - prev.current;
    prev.current = value;
    if (change !== 0) {
      setDelta(change);
      const t = setTimeout(() => setDelta(null), 2000);
      return () => clearTimeout(t);
    }
  }, [value]);

  const danger = value >= 70;
  const warm = value >= 40 && value < 70;

  return (
    <div className={`suspicion-meter ${danger ? 'danger' : warm ? 'warm' : ''}`}>
      <span className="suspicion-icon" aria-hidden="true">🔦</span>
      <span className="suspicion-name">Suspicion</span>
      <div
        className="suspicion-track" role="meter"
        aria-valuenow={value} aria-valuemin="0" aria-valuemax="100"
        aria-label={`Suspicion: ${value} of 100`}
      >
        <div className="suspicion-fill" style={{ width: `${value}%` }} />
      </div>
      <span className="suspicion-value">{value}</span>
      {delta != null && (
        <span className={`suspicion-delta ${delta > 0 ? 'up' : 'down'}`}>
          {delta > 0 ? `+${delta}` : delta}
        </span>
      )}
    </div>
  );
}

// The close-call cutscene: a full-screen dim, a patrol passes, the courier
// hides. Never touches accuracy — a beat of relief, then back to the ciphers.
// The timer runs exactly once from mount: `onDone` is read through a ref, so a
// parent re-render (e.g. the SuspicionMeter's own delta timer clearing at 2.0s)
// can't restart the 2.6s countdown mid-scene.
export function CloseCallCutscene({ onDone }) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => onDoneRef.current(), 2600);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="close-call-overlay" role="alert">
      <div className="close-call-card">
        <div className="close-call-icon" aria-hidden="true">🔦</div>
        <h2>Close call!</h2>
        <p>Footsteps on the stair. You freeze in the dark — and the patrol walks past.</p>
      </div>
    </div>
  );
}
