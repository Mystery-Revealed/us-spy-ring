# Spy Ring: Crack the Code

**Unit 2 · The Revolutionary War · 8th Grade U.S. History**
TEKS 8.4B, 8.4C, 8.29A, 8.29B

Answer Revolution review questions to power your cipher tools, decode four intercepted British dispatches, and uncover the true story of **James Armistead** — the enslaved double agent whose lies to Cornwallis helped shut the trap at Yorktown.

Escape-room energy, review-game content. The ciphers and the Suspicion meter are drama; **accuracy is the grade** — 12 server-graded questions, nothing else. A struggling decoder still finishes the story, with a lower commendation and a review list.

---

## How it plays

- **4 missions × 3 questions = 12 graded actions**, drawn fresh each match from a **36-item bank** (3 categories × 4 easy / 4 medium / 4 hard).
- Each mission: a briefing → an encoded dispatch → three review questions (each correct answer powers the cipher tool one stage) → a decode animation → a story beat + a "Real Spy File" fact card.
  1. **The Tavern Letter** — Caesar wheel · *Causes of the Revolution*
  2. **The Numbers Dispatch** — Culper code numbers · *People of the Revolution*
  3. **The Invisible Letter** — invisible ink · *Battles & turning points* — Armistead enters
  4. **The False Report** — book code · *hardest, mixed* — the masterstroke, then Yorktown
- **Suspicion 🔦** rises with wrong answers, falls with right ones; at 100 a "close call" cutscene plays and it drops to 60. Pure theatre — it never affects the grade.
- **Commendations by accuracy:** Master of the Ring (≥83%) · Trusted Courier (50–82%) · Green Recruit (<50%). Every ending shows the Armistead epilogue and a list of missed questions.

## Architecture

Shared U.S. History **Socket.IO engine, solo mode** — server-authoritative, in-memory sessions, **no database**. One Render web service serves the React client and the Teacher Command Center at one URL.

- `server/src/games/usSpyRing.js` — the game: the 36-item bank, the seeded mission-themed draw (`dealSteps`), the Suspicion meter, per-category scoring, and the Armistead narrative. `gameId: 'us-spy-ring'`, solo, no pick, one class group, `totalActions: 12`.
- The **answer key lives on the server**. Clients send `{ kind: 'question', choiceIndex }` (the presented, shuffled index) and receive state pushes. Prompts never leak the answer.
- The engine files are copied verbatim from the companion games, with **one small, documented addition** in `GameManager.js`: it stashes each completed student's per-category breakdown and the roster returns a class-wide `classCategories` aggregate, so the Command Center can show *what to reteach* (Causes / People / Battles) — spec §9.

## Develop

```bash
npm install          # cascades into server/ and client/ (exFAT-safe, no workspaces)
npm run dev:server   # http://localhost:4000  (game + Command Center)
npm run dev:client   # Vite dev server, proxied to the server
npm test             # server unit tests (bank integrity, draw, scoring, lifecycle)
```

Students join at the base route with the 6-digit class code; the teacher opens the **Command Center** route (put it on a password-protected Wix page; the in-app PIN is a second layer).

## Deploy (Render → Wix)

1. Push this repo to GitHub (`us-spy-ring`).
2. Render → New Web Service → connect the repo. `render.yaml` sets it up: `buildCommand: npm install && npm run build`, `startCommand: node server/src/index.js`, free plan, Node 20.
3. In Wix: **Add → Embed Code → Embed a Site**, paste the HTTPS URL (~1000×720). Keep it on a U.S. History page. The Command Center route goes on a password-protected page.

## Data & privacy

Session-only by design. Display names only, no accounts, no database. "End Session" deletes everything from memory; idle sessions sweep automatically. **The teacher's PDF is the only lasting record.**

## Sensitivity

James Armistead's enslavement is stated plainly and early; his freedom came late and only after petition and Lafayette's written testimonial, and the epilogue says so without softening it. The fictional ring is always labeled inspired-by-real-history in the Real Spy Files (8.29A). No torture or execution content — the fate of captured spies is out of scope. Espionage is framed as courage and intellect, not glamorized deception.

---
*Companion to Patriot, Loyalist, or Neutral?, Washington's War, Tax Collector vs. Tea Party, and the Unit 2 apps. Shared engine (solo mode), Union Blue palette, same GitHub → Render → Wix workflow.*
