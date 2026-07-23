// CipherStage.jsx — the four cipher-tool visuals (spec §7.2). Pure client
// flourish: the grade never lives here. Two modes:
//   'charging' — during the mission's 3 questions. `charge` (0-3) is how many
//                of THIS mission's questions have been answered so far (right
//                or wrong both advance it — spec §3.2: progress isn't the grade).
//   'decoded'  — the money moment after the 3rd answer: the dispatch's real
//                plaintext reveals, cipher-flavored.

const PIPS = [0, 1, 2];

function ChargeTrack({ charge }) {
  // role="img" makes the aria-label real for screen readers (a label on a bare
  // div is ignored by most of them).
  return (
    <div className="charge-track" role="img" aria-label={`Cipher charge: ${charge} of 3`}>
      {PIPS.map((i) => (
        <span key={i} className={`charge-pip ${i < charge ? 'lit' : ''}`} />
      ))}
    </div>
  );
}

export default function CipherStage({ cipher, charge, mode, encodedHint, plainText }) {
  const decoded = mode === 'decoded';
  return (
    <div className={`cipher-stage cipher-${cipher.kind} ${decoded ? 'decoded' : ''}`}>
      <div className="cipher-label">{cipher.label}</div>
      {cipher.kind === 'caesar' && <CaesarWheel charge={charge} decoded={decoded} />}
      {cipher.kind === 'codebook' && <CodebookSwap charge={charge} decoded={decoded} />}
      {cipher.kind === 'invisible' && <InvisibleInk charge={charge} decoded={decoded} />}
      {cipher.kind === 'book' && <BookCode charge={charge} decoded={decoded} plainText={plainText} />}

      <div className="cipher-text-panel">
        {decoded ? (
          <p className="cipher-plain">{plainText}</p>
        ) : (
          <p className="cipher-hint muted">{encodedHint}</p>
        )}
      </div>

      {!decoded && <ChargeTrack charge={charge} />}
    </div>
  );
}

/* -------- 1. Caesar wheel — a shift-3 letter wheel spins into place -------- */

function CaesarWheel({ charge, decoded }) {
  const angle = decoded ? -120 : -(charge / 3) * 100;
  const outer = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return (
    <svg className="caesar-wheel" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="92" className="wheel-ring wheel-outer" />
      <circle cx="100" cy="100" r="60" className="wheel-ring wheel-inner" style={{ transform: `rotate(${angle}deg)` }} />
      {outer.slice(0, 12).map((ch, i) => {
        const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
        return (
          <text key={ch} x={100 + Math.cos(a) * 76} y={100 + Math.sin(a) * 76} className="wheel-letter">{ch}</text>
        );
      })}
      <circle cx="100" cy="100" r="8" className="wheel-hub" />
    </svg>
  );
}

/* -------- 2. Culper code numbers swap to names -------- */

function CodebookSwap({ charge, decoded }) {
  const rows = [0, 1, 2];
  return (
    <div className="codebook-grid" aria-hidden="true">
      {rows.map((i) => {
        const flipped = decoded || i < charge;
        return (
          <div key={i} className={`codebook-chip ${flipped ? 'flipped' : ''}`}>
            <span className="chip-face chip-number">{711 - i * 130}</span>
            <span className="chip-face chip-name">Agent</span>
          </div>
        );
      })}
    </div>
  );
}

/* -------- 3. Invisible ink — a stain wash reveals hidden words -------- */

function InvisibleInk({ charge, decoded }) {
  const pct = decoded ? 100 : Math.round((charge / 3) * 70);
  return (
    <div className="ink-page" aria-hidden="true">
      <div className="ink-stain" style={{ '--reveal': `${pct}%` }} />
    </div>
  );
}

/* -------- 4. Book code — word slots glow in one by one, then reveal -------- */
// Charging mode never shows the real words (that would spoil the dispatch
// before the mission's 3rd question) — only masked slots lighting up. The
// actual text appears only once `decoded` is true.

function BookCode({ charge, decoded, plainText }) {
  const words = decoded ? (plainText || '').split(' ') : Array.from({ length: 6 });
  const litCount = decoded ? words.length : charge * 2;
  return (
    <div className="book-code-row" aria-hidden="true">
      {words.map((w, i) => (
        <span key={i} className={`book-word-chip ${i < litCount ? 'assembled' : ''}`}>
          {decoded ? w : '••••'}
        </span>
      ))}
    </div>
  );
}
