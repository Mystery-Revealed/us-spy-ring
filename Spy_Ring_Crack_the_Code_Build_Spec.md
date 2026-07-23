# "Spy Ring: Crack the Code" — Build Specification
### Unit 2 Game · 8th Grade U.S. History · The Revolutionary War

**Purpose:** A build-ready spec to paste into Claude (Fable, Opus, Sonnet) to create the game, deploy on Render via GitHub, and embed in Wix. Shared Socket.IO engine, Teacher Command Center, and standard workflow — this spec covers what's unique.

> **Reading-level rule (everything the student sees):** 8th grade content at a **5th grade reading level**. Short sentences, common words, define hard terms on first use. Does not apply to this spec itself.

> **Data method:** the **shared Socket.IO engine, solo mode** (server-authoritative, in-memory sessions, no database). New adapter: `usSpyRing.js`. Question bank lives server-side; cipher animations are client flourish.

> **The design's engine:** escape-room energy, review-game content. The student is a courier for a Patriot spy ring (modeled on the real Culper Ring). Four intercepted British dispatches must be decoded — but each cipher tool only unlocks by answering Revolution review questions correctly. The decoded messages tell a true intelligence story that climaxes with **James Armistead feeding Cornwallis false information before Yorktown**. Questions are the grade; ciphers are the fun.

---

## 1. Game at a Glance

| Field | Value |
|---|---|
| **Title** | Spy Ring: Crack the Code |
| **Unit** | 2 — The Revolutionary War |
| **TEKS** | 8.4B (roles of significant individuals, incl. James Armistead), 8.4C (key battles and turning points), 8.29A (using valid sources/information), 8.29B (analyzing information, cause and effect) |
| **Pick** | none: one class group |
| **Type** | Solo puzzle/quiz hybrid — 4 missions × 3 questions = **12 graded actions** drawn from a 36-item bank |
| **Playtime** | 10–14 minutes |
| **Platform / tracking** | Shared engine solo mode; Command Center, class-wide accuracy; session-only data |
| **Art style** | Semi-realistic / cinematic, candlelit espionage, Union Blue |

**One-sentence pitch: Answer Revolution review questions to power your cipher tools, decode four intercepted dispatches, and uncover the true story of the enslaved double agent whose lies to Cornwallis helped shut the trap at Yorktown.**

**Winning vs. accuracy.** The Suspicion meter and cipher reveals are drama; **accuracy** is 12 server-graded questions, nothing else. A struggling decoder still finishes the story — with a lower grade and a review list.

## 2. Historical Content Bank

- **Real spycraft of the Revolution:** Washington ran intelligence networks throughout the war; the most famous, the **Culper Ring**, used code numbers for people and places (in its code book, **711 meant Washington** himself), aliases, dead drops, and **invisible ink** (a "sympathetic stain" revealed by a second chemical). The game's ring is fictional but built from these documented methods; a "Real Spy File" card after each mission separates fact from game fiction (8.29A).
- **James Armistead:** an enslaved Virginian who volunteered to serve under Lafayette and entered Cornwallis's camp, where the British believed he spied *for them*. As a trusted double agent he carried accurate reports out — and false information in — before Yorktown. His intelligence helped Washington and Lafayette set the trap. Virginia later freed him, supported by Lafayette's written testimonial, and he took the name **James Armistead Lafayette** (8.4B).
- **The endgame his work served:** Cornwallis's 9,000 men fortified Yorktown awaiting the Royal Navy; de Grasse's French fleet won the Battle of the Capes and sealed the Chesapeake; Washington and Rochambeau secretly marched 400+ miles south; 17,000+ allies besieged the town; surrender came **October 19, 1781**.
- **Review content the bank draws on (Sections 4.2):** causes (French and Indian War debt doubling Britain's debt; Proclamation of 1763; Stamp/Townshend/Tea/Intolerable Acts; "no taxation without representation"), people (Washington, Franklin, both Adamses, Henry, Paine, Jefferson, Lafayette, Attucks, Cheswell, Warren, Armistead, George III), and battles (Lexington & Concord, Trenton, **Saratoga as the turning point that brought France in**, Valley Forge as camp-not-battle, Yorktown).

**Vocabulary (define on first use):** *cipher* — a secret way of writing; *decode* — turn secret writing back into plain words; *dispatch* — an official military message; *double agent* — a spy the enemy wrongly thinks is theirs; *intelligence* — secret information about the enemy.

## 3. Core Mechanics

### 3.1 Meter (0–100, starts 0 — design demands a rising-danger meter, not a midpoint)
**Suspicion** 🔦 — wrong answer +15, partial +5, right −5 (floor 0). At 100, a "close call" cutscene plays (a patrol passes; your courier hides) and Suspicion resets to 60. Pure drama — never touches the grade.

### 3.2 Structure — four missions, difficulty ramping
Each mission: briefing card → intercepted dispatch appears encoded → **3 questions**, one at a time; each correct answer visibly powers the cipher tool one stage (a wrong answer still advances after feedback — the grade, not progress, takes the hit) → decode animation plays → the plaintext reveals a story beat + a "Real Spy File" fact card. **12 graded actions**; right = 1, partial = 0.5, wrong = 0; accuracy server-side.

| Mission | Cipher flourish (client) | Question theme | Story beat revealed |
|---|---|---|---|
| 1. The Tavern Letter | Caesar wheel (shift-3), letters rotate into place | Causes of the Revolution (easy) | The British are hunting the ring's letter drops in the city. |
| 2. The Numbers Dispatch | Culper-style code numbers swap to names | People of the Revolution (medium) | A courier is compromised; the ring needs a new agent inside the enemy camp — "711 must be told." |
| 3. The Invisible Letter | Brush "stain" across the page; words emerge | Battles & turning points (medium-hard) | The new agent is in: a man the British trust completely. He is enslaved, he is brilliant, and he is ours — **James Armistead**. |
| 4. The False Report | Book code assembling word by word | Mixed, hardest tier | The masterstroke: Armistead carries **false information to Cornwallis** — and true maps of Yorktown out. The trap closes; surrender, Oct 19, 1781. |

### 3.3 Endings
Accuracy tiers reskinned as commendations: **"Master of the Ring"** (≥83%) / **"Trusted Courier"** (50–82%) / **"Green Recruit"** (<50%) — every tier ends with the Armistead epilogue card (freedom via petition and Lafayette's testimonial; the chosen name James Armistead Lafayette) and a review list of missed questions.

## 4. Reference Content — Bank Spec + Worked Items

### 4.1 Bank spec (for Fable to fill)
**36 items** server-side: 3 categories (**Causes** / **People** / **Battles & Turning Points**) × 12 items each, tiered 4 easy / 4 medium / 4 hard per category. Each item: `{ category, tier, prompt, choices: [4], answerIndex, feedback }`. Every run draws 3 per mission from that mission's theme (Mission 4 draws one hard item from each category), no repeats within a run, shuffled choice order. All prompts ≤ 20 words; exactly one right answer; distractors are real-but-wrong facts from this unit (never jokes); every feedback line teaches in ≤ 25 words. All content must be verifiable against the unit source document or the Content Bank above — no outside trivia (8.29A).

### 4.2 Worked items (9 of 36 — the quality bar)

**Causes — easy.** *Why did Britain start taxing the colonies after 1763?* A) The French and Indian War had nearly doubled its debt ✅ B) The colonies asked to be taxed C) France demanded it D) To fund new colonies. — *"Victory was expensive: Britain wanted the colonists to help pay for the war and the 10,000 troops guarding the frontier."*

**Causes — easy.** *What was the colonists' main argument against Parliament's taxes?* A) Taxes were too small to matter B) Only their own elected assemblies could tax them ✅ C) Britain should tax France instead D) Taxes should be paid in tea. — *"'No taxation without representation' — they elected no one in Parliament."*

**Causes — medium.** *What did the Proclamation of 1763 do?* A) Closed Boston Harbor B) Taxed all printed paper C) Banned settlement west of the Appalachians ✅ D) Ended the fur trade. — *"The King's line kept peace with Native nations cheaply — and enraged colonists who'd bled for that land."*

**Causes — hard.** *The Tea Act angered colonists even though it made tea cheaper. Why?* A) Cheap taxed tea tricked buyers into accepting Parliament's tax ✅ B) It doubled the tea tax C) It banned coffee D) It only sold to Loyalists. — *"A monopoly plus a principle: drink the bargain, swallow the tax."*

**People — easy.** *Who wrote the Declaration of Independence?* A) Benjamin Franklin B) Thomas Jefferson ✅ C) John Adams D) Patrick Henry. — *"A 33-year-old Virginian chosen because his sentences sang."*

**People — medium.** *What did Benjamin Franklin do in Paris?* A) Commanded French troops B) Negotiated the 1778 alliance that brought France into the war ✅ C) Printed Common Sense D) Designed warships. — *"His charm offensive won the money, men, and navy that made victory possible."*

**People — hard.** *How did James Armistead help win Yorktown?* A) He led the French fleet B) As a double agent, he fed Cornwallis false information and sent true reports out ✅ C) He fired the first shot D) He guarded Washington's tent. — *"The British trusted him completely. That trust helped close the trap."*

**Battles — medium.** *Why is Saratoga called the war's turning point?* A) It ended the war B) It convinced France to join as an ally ✅ C) It freed Boston D) It captured King George III. — *"Nearly 6,000 British surrendered — proof enough for Paris."*

**Battles — hard.** *What sealed Cornwallis's fate at Yorktown?* A) A winter storm B) The French fleet blocking the Chesapeake while allied armies surrounded him ✅ C) A mutiny among Hessians D) The fall of London. — *"Trapped by land and sea — de Grasse's ships shut the only door."*

**Fill instructions for Fable:** complete the remaining 27 to this pattern. Required coverage: Stamp/Townshend/Intolerable Acts and mercantilism (Causes); Abigail Adams, Samuel Adams, Paine, Henry, Attucks, Cheswell, Warren, George III, Lafayette (People); Lexington & Concord, Trenton, Valley Forge camp-not-battle, Treaty of Paris 1783 (Battles). At least three items must correct a famous misconception (Tea Act, Valley Forge, "Washington won most battles").

## 5. Screens & UI Flow
Title: a candlelit safehouse desk on navy (`#1B2A4A → #10203C`), wax seals and cipher wheel → join code + name → mission loop: briefing (steel-blue dossier card) → encoded dispatch (white paper card, engraved cipher text) → question panel right/below with the cipher tool visibly charging per correct answer (gold `#C9A227` energy fill) → decode animation (the money moment each mission — letters spinning, numbers swapping, ink emerging) → story beat + Real Spy File card → next mission. Suspicion meter as a lantern icon filling crimson `#B23A48`; close-call cutscene dims to navy. Ending: commendation card + Armistead epilogue + missed-question review. Wrong answers flash crimson with the teaching line; right answers deep green `#2F7D4F`. **No tan/parchment UI** — aged paper lives only inside dispatch illustrations; all surrounding surfaces cool paper `#F5F7FA`/white/navy.

## 6. Engine Integration
Adapter `server/src/games/usSpyRing.js`, `gameId: 'us-spy-ring'`, mode solo, variants: none, `totalActions: 12`, meters `{ suspicion: 0 }`. Standard single-choice steps — **no engine extension**; the server draws 12 items per session from the 36-item bank (mission-themed, tiered, non-repeating — a thin selection function in the adapter, Opus). Cipher animations, Suspicion cutscene, and decode reveals are entirely client-side. Repo `us-spy-ring`.

## 7. Visual & Audio Assets (Higgsfield MCP)
**Art direction (prepend):** *Semi-realistic cinematic historical illustration, American Revolution espionage, 1778–1781. Candle and moon light, cool shadows, painterly, dignified. No violence. No text, no logos. 16:9.*

| # | Asset | Prompt sketch |
|---|---|---|
| 1 | Title / hero | "A hidden colonial desk: cipher wheel, sealed letters, a small vial of clear liquid, candlelight, night window." |
| 2 | Mission 1 | "A tavern back room, a letter passing between two cloaked figures, lantern glow." |
| 3 | Mission 2 | "A rider at a moonlit crossroads, saddlebag open, papers with columns of numbers." |
| 4 | Mission 3 | "A composed young Black man in plain 1780s clothing standing in a British camp, tents and maps behind — quiet confidence, dignity." |
| 5 | Mission 4 | "Siege lines at Yorktown at dusk, French and American flags, a white flag rising far off." |
| 6 | Epilogue | "The same man, older, holding a folded certificate, standing free on a Virginia road at morning." |
| 7 | *(Optional)* ambience | Quill scratches, night crickets, distant patrol steps; muted by default. |

## 8. Model Workflow
Standard order. **Fable-heavy:** the 36-item bank (Section 4.1 rules) plus mission narration and Real Spy File cards. **Opus:** adapter with bank-draw logic; cipher-tool state machine on the client. **Sonnet:** the four decode animations, Suspicion lantern, styling, responsive pass. **Higgsfield:** Section 7 — asset 4 and 6 get the representation-rules double check.

## 9. Teacher Command Center
Standard, one class group. PDF: Students (Name · Status · Accuracy %) + class accuracy + per-category accuracy rows (Causes / People / Battles) so teachers see what to reteach. Footer: `Made for 8th Grade U.S. History · TEKS 8.4B, 8.4C, 8.29A, 8.29B`.

## 10. Build Checklist & Test Plan (delta)
- [ ] 36-item bank complete, every item source-checked against Section 2 / unit doc; coverage list in 4.2 satisfied
- [ ] Draw logic: 3 per mission on-theme, tier ramp, no repeats; Mission 4 pulls one hard item per category
- [ ] Wrong answers advance the mission but not the score; cipher still decodes (story never blocks)
- [ ] Suspicion meter and close-call cutscene never affect accuracy; all-right = 100%, all-wrong = 0% verified
- [ ] Armistead story beats match Section 2 exactly (double agent; false info in, true reports out; freedom + name)
- [ ] Real Spy File cards label the ring as fictional-but-based-on-Culper (711 = Washington cited correctly)
- [ ] Palette check: aged paper only inside dispatch art; zero tan UI surfaces

## 11. Teacher / Sensitivity Notes
Armistead's enslavement is stated plainly and early — he risked everything while enslaved, and America's debt to him was paid late and only after petition (Standards 10.1–10.2). His portrait assets must carry the same dignity as any general's. Espionage is framed as courage and intellect, not glamorized deception of classmates; no torture or execution content anywhere (the fate of captured spies is out of scope for this game). The fictional ring is always labeled as inspired-by-real-history in the Real Spy Files to model source honesty (8.29A).

---
*Companion to Patriot, Loyalist, or Neutral?, Washington's War, Tax Collector vs. Tea Party, and the Unit 2 apps. Shared engine (solo mode), Union Blue palette, same GitHub → Render → Wix workflow.*
