// usSpyRing.js — Unit 2 U.S. History adapter: "Spy Ring: Crack the Code"
// (SOLO, no pick, one class-wide group). The student is a courier for a Patriot
// spy ring modeled on the real Culper Ring. FOUR intercepted British dispatches
// must be decoded — but each cipher tool only powers up by answering Revolution
// review questions. 4 missions x 3 questions = 12 graded actions, drawn from a
// 36-item bank. The decoded messages tell a true intelligence story that climaxes
// with James Armistead feeding Cornwallis false information before Yorktown.
//
// THE ENGINE OF THE DESIGN (spec §1): the ciphers and the Suspicion meter are
// drama; ACCURACY is the grade. A struggling decoder still finishes the story —
// with a lower commendation and a review list. Questions are the grade; ciphers
// are the fun.
//
// THREE THINGS this needs that the static-steps factory can't give (spec §6):
//   1. dealSteps(seed) — the bank holds 36 items (3 categories x 4 easy/4 medium/
//      4 hard). Each match draws 3 per mission from that mission's theme, tier-
//      ramped, NO REPEATS within a run; Mission 4 pulls one HARD item from each
//      of the three categories. Steps live on the per-match side-state, not as
//      module constants, so replays differ.
//   2. one meter, Suspicion, rising from 0 — a danger gauge, not a midpoint one.
//   3. per-category scoring in the report (Causes / People / Battles) so the
//      Command Center shows what to reteach (spec §9).
//
// This adapter implements the same interface GameManager drives (initMatch,
// chapterEvent, currentPrompt, resolve, aiMove, isComplete, report, ...), so the
// shared engine is untouched but for one small, documented per-category addition
// in GameManager (spec §9). A "chapter" here is a MISSION: chapterEvent fires the
// mission briefing at each boundary (cursor 0, 3, 6, 9).
//
// Reading level (Common Standards §3): everything a student sees is 8th-grade
// content at a 5th-grade reading level — short sentences, common words, hard
// terms defined on first use (cipher, decode, dispatch, double agent, intelligence
// ride in the mission briefings client-side). TEKS 8.4B, 8.4C, 8.29A, 8.29B.
//
// SENSITIVITY (spec §11, Common Standards §10): James Armistead's enslavement is
// stated plainly and early. He risked everything while enslaved, and his freedom
// came late and only after petition — the epilogue says so without softening it.
// The fictional ring is always labeled inspired-by-real-history in the Real Spy
// Files (8.29A). No torture or execution content: the fate of captured spies is
// out of scope. Espionage is framed as courage and intellect.

import { accuracyPercent } from '../scoring.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// ---------------------------------------------------------------------------
// The one meter — Suspicion 🔦. Starts at 0 (a rising-danger gauge). Pure drama:
// it NEVER touches accuracy (spec §3.1). wrong +15, partial +5, right −5, floor
// 0. When it reaches 100 a "close call" cutscene plays and it resets to 60.
// ---------------------------------------------------------------------------

export const METERS = {
  suspicion: {
    name: 'Suspicion',
    icon: 'lantern',
    blurb: 'How close are the British to catching you? A wrong answer draws their eye; a right one throws them off.',
  },
};

export const START_METERS = { suspicion: 0 };
export const SUSPICION = { start: 0, wrong: 15, partial: 5, right: -5, floor: 0, cutsceneAt: 100, resetTo: 60 };

const suspicionDelta = (verdict) =>
  verdict === 'right' ? SUSPICION.right : verdict === 'partial' ? SUSPICION.partial : SUSPICION.wrong;

// One class group (spec §1: "Pick: none — one class group").
export const SIDE = 'class';

// ---------------------------------------------------------------------------
// Categories & missions.
// ---------------------------------------------------------------------------

export const CATEGORIES = [
  { key: 'causes',  label: 'Causes' },
  { key: 'people',  label: 'People' },
  { key: 'battles', label: 'Battles & Turning Points' },
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));

export const QUESTIONS_PER_MISSION = 3;
export const MISSION_COUNT = 4;
export const TOTAL_ACTIONS = MISSION_COUNT * QUESTIONS_PER_MISSION; // 12

// The four missions. `theme` drives the draw; the narrative (briefing, dispatch
// plaintext, story beat, Real Spy File) is client flourish, shipped in meta and
// revealed AFTER the three questions — the story never blocks on a wrong answer
// (spec §3.2, §10). None of this is an answer key; it is safe to send up front.
export const MISSIONS = [
  {
    index: 0,
    title: 'The Tavern Letter',
    theme: 'causes',
    difficulty: 'easy',
    cipher: { kind: 'caesar', label: 'Caesar wheel (shift 3)', vocab: 'cipher — a secret way of writing.' },
    briefing:
      'You carry letters for a Patriot spy ring. A note was slipped to you at the tavern, but a cipher wheel has scrambled every word. Answer the ring’s questions to power the wheel and read it.',
    dispatch: {
      encodedHint: 'Rows of letters, each shifted three places down the alphabet.',
      plain: 'The redcoats are hunting our letter drops. Move them tonight. Trust no one on King Street.',
    },
    storyBeat: 'The British are hunting the ring’s letter drops in the city. The letters must move tonight.',
    realSpyFile:
      'Real Spy File: George Washington ran spy networks all through the war. The most famous, the Culper Ring, hid names as code numbers — in their code book, 711 meant Washington himself. Our ring is invented, but it works the way real ones did.',
    image: 'mission1_tavern.webp',
  },
  {
    index: 1,
    title: 'The Numbers Dispatch',
    theme: 'people',
    difficulty: 'medium',
    cipher: { kind: 'codebook', label: 'Culper code numbers → names', vocab: 'decode — turn secret writing back into plain words.' },
    briefing:
      'This message is written in code numbers, the way the real Culper Ring wrote. Each number stands for a person. Answer the questions to unlock the code book and swap the numbers for names.',
    dispatch: {
      encodedHint: 'Columns of numbers where names should be.',
      plain: 'A courier is caught. We need a new agent inside the enemy camp. 711 must be told at once.',
    },
    storyBeat: 'A courier is compromised. The ring needs a new agent inside the enemy camp — “711 must be told.”',
    realSpyFile:
      'Real Spy File: the Culper Ring used code numbers for people and places, fake names, and dead drops — secret hand-off spots. They even used invisible ink, a “sympathetic stain” that showed up only when brushed with a second chemical.',
    image: 'mission2_numbers.webp',
  },
  {
    index: 2,
    title: 'The Invisible Letter',
    theme: 'battles',
    difficulty: 'medium-hard',
    cipher: { kind: 'invisible', label: 'Invisible ink (sympathetic stain)', vocab: 'dispatch — an official military message.' },
    briefing:
      'This page looks blank. It was written in invisible ink. Answer the questions to mix the chemical stain, then brush it across the paper to make the hidden words appear.',
    dispatch: {
      encodedHint: 'A blank sheet — until the stain touches it.',
      plain: 'Our new agent is inside. The British trust him fully. He is enslaved, he is brilliant, and he is ours. His name is James Armistead.',
    },
    storyBeat:
      'The new agent is in — a man the British trust completely. He is enslaved, he is brilliant, and he is ours: James Armistead.',
    realSpyFile:
      'Real Spy File: James Armistead was a real, enslaved Virginian. He volunteered to serve under Lafayette and slipped into Cornwallis’s camp. The British believed he spied for them — but he was ours.',
    image: 'mission3_invisible.webp',
  },
  {
    index: 3,
    title: 'The False Report',
    theme: 'mixed',
    difficulty: 'hard',
    cipher: { kind: 'book', label: 'Book code (word by word)', vocab: 'double agent — a spy the enemy wrongly thinks is theirs.' },
    briefing:
      'The last message uses a book code — each number points to a word in a shared book. Answer the hardest questions to find the words and rebuild the message that changed the war.',
    dispatch: {
      encodedHint: 'Number pairs pointing to a page and a word.',
      plain: 'Armistead carries false maps to Cornwallis, and true maps of Yorktown out. The trap is set. The fleet holds the sea. Surrender came October 19, 1781.',
    },
    storyBeat:
      'The masterstroke: Armistead carries false information to Cornwallis — and true maps of Yorktown out. The trap closes. Surrender comes October 19, 1781.',
    realSpyFile:
      'Real Spy File: Armistead’s true reports helped Washington and Lafayette trap Cornwallis at Yorktown. Virginia later freed him, backed by Lafayette’s written word. He took the name James Armistead Lafayette.',
    image: 'mission4_yorktown.webp',
  },
];

// Public mission cards for the client (everything above is safe to ship — it is
// narrative, not an answer key).
const MISSIONS_PUBLIC = MISSIONS.map((m) => ({ ...m }));

// ---------------------------------------------------------------------------
// THE BANK — 36 items = 3 categories x (4 easy + 4 medium + 4 hard). Every item:
//   { category, tier, prompt, choices: [4], answerIndex, feedback }
// All prompts <= 20 words; exactly ONE right answer; distractors are real-but-
// wrong facts from this unit (never jokes); every feedback teaches in <= 25 words.
// Nine items are the spec's worked quality bar (§4.2); the rest follow the fill
// instructions (§4.2): Stamp/Townshend/Intolerable Acts + mercantilism (Causes);
// Abigail Adams, Samuel Adams, Paine, Henry, Attucks, Cheswell, Warren, George
// III, Lafayette (People); Lexington & Concord, Trenton, Valley Forge camp-not-
// battle, Treaty of Paris 1783 (Battles). Three items correct a famous
// misconception (Tea Act, Valley Forge, "Washington won most battles").
//
// answerIndex points at the CORRECT choice in the array below; the client sees a
// per-match shuffle, so the right answer is never in a fixed slot.
// ---------------------------------------------------------------------------

const q = (category, tier, prompt, choices, answerIndex, feedback) =>
  ({ category, tier, prompt, choices, answerIndex, feedback });

export const BANK = {
  // ===================== CAUSES =====================
  causes: {
    easy: [
      q('causes', 'easy',
        'Why did Britain start taxing the colonies after 1763?',
        ['The French and Indian War had nearly doubled its debt',
         'The colonies asked to be taxed',
         'France demanded it',
         'To pay for building new colonies'],
        0,
        'Victory was expensive: Britain wanted the colonists to help pay for the war and the troops guarding the frontier.'),
      q('causes', 'easy',
        'What was the colonists’ main argument against Parliament’s taxes?',
        ['Taxes were too small to matter',
         'Only their own elected assemblies could tax them',
         'Britain should tax France instead',
         'Taxes should be paid in tea'],
        1,
        '“No taxation without representation” — they elected no one in Parliament.'),
      q('causes', 'easy',
        'What did the Stamp Act of 1765 tax?',
        ['Printed paper — newspapers, contracts, even playing cards',
         'Only imported tea',
         'Farm animals',
         'Sunday church services'],
        0,
        'The first direct tax inside the colonies. It touched almost everyone who used paper, so almost everyone was angry.'),
      q('causes', 'easy',
        'What happened at the Boston Tea Party in 1773?',
        ['Colonists dumped British tea into the harbor',
         'Colonists drank free tea to celebrate',
         'Britain handed out tea for free',
         'Sailors sold the tea to France'],
        0,
        'The Sons of Liberty threw 342 chests of tea overboard to protest the tea tax — a bold, illegal act.'),
    ],
    medium: [
      q('causes', 'medium',
        'What did the Proclamation of 1763 do?',
        ['Closed Boston Harbor',
         'Taxed all printed paper',
         'Banned settlement west of the Appalachians',
         'Ended the fur trade'],
        2,
        'The King’s line kept peace with Native nations cheaply — and enraged colonists who’d bled for that land.'),
      q('causes', 'medium',
        'What were the Townshend Acts of 1767?',
        ['Taxes on imported goods like glass, paper, and tea',
         'A law freeing enslaved people',
         'A ban on all town meetings',
         'A tax only on the rich'],
        0,
        'New taxes on everyday imports. Colonists answered with boycotts — refusing to buy British goods until the taxes ended.'),
      q('causes', 'medium',
        'Why did Britain pass the Intolerable Acts in 1774?',
        ['To punish Massachusetts for the Boston Tea Party',
         'To reward loyal colonists',
         'To lower all colonial taxes',
         'To reopen the port of Boston'],
        0,
        'They closed Boston’s port and cut its self-rule. Colonists called them “Intolerable” and united against them.'),
      q('causes', 'medium',
        'What was the Boston Massacre of 1770?',
        ['British soldiers fired on a crowd, killing five colonists',
         'A large battle that started the war',
         'A storm that sank British ships',
         'A colonial attack on a British fort'],
        0,
        'Five colonists died, including Crispus Attucks. Patriots used the killings as propaganda against British rule.'),
    ],
    hard: [
      q('causes', 'hard',
        'The Tea Act made tea cheaper, yet it angered colonists. Why?',
        ['Cheap taxed tea tricked buyers into accepting Parliament’s tax',
         'It doubled the tea tax',
         'It banned coffee',
         'It sold tea only to Loyalists'],
        0,
        'A monopoly plus a principle: drink the bargain, swallow the tax.'),
      q('causes', 'hard',
        'Under mercantilism, what were the colonies mainly supposed to do?',
        ['Supply raw materials and buy Britain’s finished goods',
         'Trade freely with any country',
         'Build their own factories',
         'Set their own taxes'],
        0,
        'Mercantilism treated colonies as wealth for Britain: sell them goods, buy their raw materials, keep the profit home.'),
      q('causes', 'hard',
        'Britain said colonists had “virtual representation.” What did that claim mean?',
        ['Parliament spoke for all British subjects, even those who could not vote',
         'Colonists could vote by mail',
         'Each colony sent one member to Parliament',
         'The King personally represented the colonies'],
        0,
        'Colonists rejected it: no one in Parliament was elected by them, so no one truly spoke for them.'),
      q('causes', 'hard',
        'How did the colonies answer the Intolerable Acts together in 1774?',
        ['They formed the First Continental Congress to coordinate resistance',
         'Each colony surrendered on its own',
         'They asked France to rule them',
         'They ignored the acts completely'],
        0,
        'Twelve colonies sent delegates to Philadelphia — the first time they acted as one against Britain.'),
    ],
  },

  // ===================== PEOPLE =====================
  people: {
    easy: [
      q('people', 'easy',
        'Who wrote the Declaration of Independence?',
        ['Benjamin Franklin', 'Thomas Jefferson', 'John Adams', 'Patrick Henry'],
        1,
        'A 33-year-old Virginian chosen because his sentences sang.'),
      q('people', 'easy',
        'Who cried “Give me liberty, or give me death!”?',
        ['Patrick Henry', 'John Hancock', 'Samuel Adams', 'Thomas Jefferson'],
        0,
        'Patrick Henry’s fiery speeches pushed Virginia toward revolution.'),
      q('people', 'easy',
        'Who was the British king during the American Revolution?',
        ['King George III', 'King Louis XVI', 'King Henry VIII', 'King James I'],
        0,
        'The Declaration listed its complaints against King George III — the colonists’ final break with the crown.'),
      q('people', 'easy',
        'Whose pamphlet Common Sense urged Americans to declare independence?',
        ['Thomas Paine', 'Thomas Jefferson', 'John Adams', 'Benjamin Franklin'],
        0,
        'Common Sense, printed in 1776, made independence feel like plain common sense to everyday readers.'),
    ],
    medium: [
      q('people', 'medium',
        'What did Benjamin Franklin do in Paris?',
        ['Commanded French troops',
         'Negotiated the 1778 alliance that brought France into the war',
         'Printed Common Sense',
         'Designed warships'],
        1,
        'His charm offensive won the money, men, and navy that made victory possible.'),
      q('people', 'medium',
        'What was Samuel Adams known for before the war?',
        ['Organizing the Sons of Liberty and stirring resistance in Boston',
         'Writing the Declaration of Independence',
         'Leading the French navy',
         'Painting famous portraits'],
        0,
        'Samuel Adams built the network of protest — committees, boycotts, and the Sons of Liberty.'),
      q('people', 'medium',
        'What did the Marquis de Lafayette do for the American cause?',
        ['A French noble, he volunteered and became a trusted general under Washington',
         'He ruled France during the war',
         'He wrote the Declaration of Independence',
         'He led the British army'],
        0,
        'Lafayette believed in the cause, fought at Yorktown, and later spoke up for James Armistead’s freedom.'),
      q('people', 'medium',
        'What did Abigail Adams famously urge her husband John to do?',
        ['“Remember the ladies” when making new laws',
         'Surrender to Britain',
         'Move the capital to Boston',
         'End the war early'],
        0,
        'Abigail Adams pressed for women’s rights in the new nation — a voice ahead of her time.'),
    ],
    hard: [
      q('people', 'hard',
        'How did James Armistead help win Yorktown?',
        ['He led the French fleet',
         'As a double agent, he fed Cornwallis false information and sent true reports out',
         'He fired the first shot of the war',
         'He guarded Washington’s tent'],
        1,
        'The British trusted him completely. That trust helped close the trap.'),
      q('people', 'hard',
        'Who was Crispus Attucks in the story of the Revolution?',
        ['A Black and Native man, among the first killed at the Boston Massacre',
         'A British general',
         'The mayor of Boston',
         'A signer of the Declaration'],
        0,
        'Attucks, a dockworker of African and Native descent, was one of five who died in 1770 — an early martyr.'),
      q('people', 'hard',
        'Who was Wentworth Cheswell of New Hampshire?',
        ['A free Black patriot who rode north at night to warn of the British',
         'A British spy',
         'The royal governor of New Hampshire',
         'A French admiral'],
        0,
        'Cheswell, a free Black man, rode to warn colonists like Revere did — and later held elected office.'),
      q('people', 'hard',
        'How did Mercy Otis Warren support the Revolution?',
        ['She wrote plays and pamphlets attacking British rule',
         'She led troops into battle',
         'She commanded a warship',
         'She signed the Declaration of Independence'],
        0,
        'Warren’s sharp writing rallied patriots — and she later wrote one of the first histories of the Revolution.'),
    ],
  },

  // ===================== BATTLES & TURNING POINTS =====================
  battles: {
    easy: [
      q('battles', 'easy',
        'Where were the first shots of the Revolution fired in 1775?',
        ['Lexington and Concord', 'Yorktown', 'Saratoga', 'Valley Forge'],
        0,
        'The “shot heard round the world” began the war when British troops met colonial militia in Massachusetts.'),
      q('battles', 'easy',
        'Which 1781 battle was the last major fight of the war?',
        ['Yorktown', 'Bunker Hill', 'Lexington', 'Trenton'],
        0,
        'Cornwallis surrendered at Yorktown on October 19, 1781. The fighting was essentially over.'),
      q('battles', 'easy',
        'What was Valley Forge during the winter of 1777–1778?',
        ['A hard winter camp where Washington’s army trained and survived',
         'A great American battle victory',
         'A British fort',
         'A naval battle at sea'],
        0,
        'Valley Forge was a camp, not a battle. Cold and hunger killed many, but the army came out stronger.'),
      q('battles', 'easy',
        'What did the Battle of Bunker Hill in 1775 show?',
        ['The colonists could stand and fight against British regulars',
         'The war was already over',
         'France had joined the war',
         'The British had surrendered'],
        0,
        'The British took the hill but lost many soldiers. Colonists learned they could make redcoats pay dearly.'),
    ],
    medium: [
      q('battles', 'medium',
        'Why is Saratoga called the war’s turning point?',
        ['It ended the war',
         'It convinced France to join as an ally',
         'It freed Boston',
         'It captured King George III'],
        1,
        'Nearly 6,000 British surrendered — proof enough for Paris.'),
      q('battles', 'medium',
        'What did Washington’s surprise attack at Trenton in 1776 achieve?',
        ['He crossed the Delaware and beat the Hessians, reviving hope',
         'He ended the war',
         'He captured London',
         'He lost his entire army'],
        0,
        'On the night after Christmas, Washington crossed the icy river and won — new life for a losing cause.'),
      q('battles', 'medium',
        'What did the Treaty of Paris in 1783 do?',
        ['Ended the war and recognized American independence',
         'Started the Revolution',
         'Made America part of France',
         'Returned the colonies to Britain'],
        0,
        'Britain recognized the United States as free, with land stretching west to the Mississippi River.'),
      q('battles', 'medium',
        'How did Washington win the war despite losing many battles?',
        ['He kept the army alive and outlasted the British',
         'He won nearly every single battle',
         'He never lost a single fight',
         'He surrendered again and again'],
        0,
        'Washington lost more battles than he won. His real skill was survival — holding the army together until Britain quit.'),
    ],
    hard: [
      q('battles', 'hard',
        'What sealed Cornwallis’s fate at Yorktown?',
        ['A sudden winter storm',
         'The French fleet blocking the Chesapeake while allied armies surrounded him',
         'A mutiny among the Hessians',
         'The fall of London'],
        1,
        'Trapped by land and sea — de Grasse’s ships shut the only door.'),
      q('battles', 'hard',
        'Why did the French naval win at the Chesapeake Capes matter?',
        ['It kept the British navy from rescuing Cornwallis at Yorktown',
         'It captured Paris',
         'It ended slavery',
         'It started the Revolution'],
        0,
        'Without the navy, Cornwallis had no escape and no supplies. Sea power decided the siege.'),
      q('battles', 'hard',
        'How did Washington and Rochambeau trap Cornwallis in 1781?',
        ['They secretly marched hundreds of miles south to Virginia',
         'They attacked New York instead',
         'They waited quietly in Boston',
         'They sailed to England'],
        0,
        'A daring, secret march joined American and French armies at Yorktown before the British grasped the plan.'),
      q('battles', 'hard',
        'What made the army stronger after the Valley Forge winter?',
        ['Baron von Steuben drilled the troops into a disciplined force',
         'They received new British uniforms',
         'The war ended that spring',
         'France sent them all home'],
        0,
        'A Prussian officer trained the ragged army at Valley Forge. They marched out as real soldiers.'),
    ],
  },
};

// A flat view for the content tests.
export const ALL_ITEMS = [
  ...BANK.causes.easy, ...BANK.causes.medium, ...BANK.causes.hard,
  ...BANK.people.easy, ...BANK.people.medium, ...BANK.people.hard,
  ...BANK.battles.easy, ...BANK.battles.medium, ...BANK.battles.hard,
];

// ---------------------------------------------------------------------------
// Seeded deal. mulberry32 gives a reproducible shuffle from a numeric seed, so
// tests can pin a deal while real matches get a fresh random seed each time.
// ---------------------------------------------------------------------------

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleSeeded(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deal 12 steps: 3 per mission from that mission's theme, tier-ramped, NO REPEATS
// within a run (spec §4.1). Mission 4 pulls ONE hard item from each category.
//   M1 The Tavern Letter   — Causes, easy    (3 of 4)
//   M2 The Numbers Dispatch — People, medium (3 of 4)
//   M3 The Invisible Letter — Battles, medium+hard (3 of 8)
//   M4 The False Report    — hardest, mixed: 1 hard Causes + 1 hard People + 1 hard Battle
// Mission 4's hard BATTLE is reserved BEFORE Mission 3 draws, so Mission 3 (which
// also pulls from the hard-battle pool) can never collide with it — that is the
// only place the three themes overlap. Same seed -> identical deal (test-stable).
export function dealSteps(seed) {
  const rnd = mulberry32((seed >>> 0) || 1);
  const used = new Set();
  const take = (pool, n) => {
    const picked = shuffleSeeded(pool.filter((it) => !used.has(it)), rnd).slice(0, n);
    picked.forEach((it) => used.add(it));
    return picked;
  };

  const m4battle = take(BANK.battles.hard, 1);                 // reserved first
  const m1 = take(BANK.causes.easy, QUESTIONS_PER_MISSION);
  const m2 = take(BANK.people.medium, QUESTIONS_PER_MISSION);
  const m3 = take([...BANK.battles.medium, ...BANK.battles.hard], QUESTIONS_PER_MISSION);
  const m4causes = take(BANK.causes.hard, 1);
  const m4people = take(BANK.people.hard, 1);
  const m4 = shuffleSeeded([...m4causes, ...m4people, ...m4battle], rnd);

  const steps = [];
  for (const item of m1) steps.push({ mission: 0, item });
  for (const item of m2) steps.push({ mission: 1, item });
  for (const item of m3) steps.push({ mission: 2, item });
  for (const item of m4) steps.push({ mission: 3, item });
  return steps;
}

// ---------------------------------------------------------------------------
// Endings — accuracy tiers reskinned as commendations (spec §3.3). EVERY tier
// reaches the Armistead epilogue; the tier only decides the commendation.
// ---------------------------------------------------------------------------

export const MASTER_MIN = 83;  // "Master of the Ring"
export const COURIER_MIN = 50; // "Trusted Courier"; below this is "Green Recruit"

export const ENDINGS = {
  master: { key: 'master', title: 'Master of the Ring',
    text: 'You read every cipher like you were born to it. The dispatches are decoded, the trap is sprung, and the ring never doubted you for a moment.' },
  courier: { key: 'courier', title: 'Trusted Courier',
    text: 'The messages got through. A few code wheels stuck and a few words came slowly, but they got through — and the ring trusts your hand with the next letter.' },
  recruit: { key: 'recruit', title: 'Green Recruit',
    text: 'The story reached its end because history carried it there. Some ciphers beat you this time. Study the missed questions below, then run the route again.' },
};

export function endingFor(accuracy) {
  if (accuracy >= MASTER_MIN) return ENDINGS.master;
  if (accuracy >= COURIER_MIN) return ENDINGS.courier;
  return ENDINGS.recruit;
}

// The epilogue (spec §3.3, §11) — SAME for every tier. Armistead's enslavement,
// his intelligence, his late freedom by petition and Lafayette's testimonial, and
// the chosen name. It also draws the honest line between the invented ring and
// the real methods (8.29A).
export const EPILOGUE =
  'James Armistead was a real man, and he was enslaved when he risked his life as a spy. His secret reports helped Washington and Lafayette trap Cornwallis at Yorktown — the victory that all but won the war. ' +
  'Freedom did not come quickly. Virginia freed him years later, and only after he petitioned the state and Lafayette wrote a letter swearing to his service. In gratitude he took a new name: James Armistead Lafayette. ' +
  'The spy ring in this game is invented, but the way it worked — code numbers, dead drops, invisible ink, and a double agent the enemy trusted — is exactly how real Patriots gathered the intelligence that helped win American independence.';

// ---------------------------------------------------------------------------
// The game object — the interface GameManager drives. Solo, no rival, no map.
// ---------------------------------------------------------------------------

const missionOf = (cursor) => Math.floor(cursor / QUESTIONS_PER_MISSION); // 0..3 (4 at end)
const missionMeta = (m) => ({ ...MISSIONS[m] });

function makeSideState(seed) {
  const deck = dealSteps(seed);
  return {
    base: SIDE,          // one class-wide group; the roster/grouping key
    path: null,          // no branch
    isAI: false,
    cursor: 0,           // 0..11
    meters: { ...START_METERS },
    deck,
    // Per-match shuffle of each step's four choices, so "the first answer" is
    // never a tell. Seeded from the same generator as the deal.
    shuffles: (() => {
      const rnd = mulberry32(((seed >>> 0) || 1) ^ 0x9e3779b9);
      return deck.map(() => shuffleSeeded([0, 1, 2, 3], rnd));
    })(),
    actions: [],         // [{ stepIndex, mission, category, tier, verdict, points }]
    missionShown: -1,    // last mission whose briefing was pushed
  };
}

export const game = {
  id: 'us-spy-ring',
  title: 'Spy Ring: Crack the Code',
  modes: ['solo'],
  sides: [SIDE],         // no pick — a single class-wide group
  soloRival: false,      // solo puzzle/quiz — no AI opponent
  totalActions: TOTAL_ACTIONS,
  chapterCount: MISSION_COUNT,
  meta: {
    meters: METERS,
    suspicion: SUSPICION,
    missions: MISSIONS_PUBLIC,
    categories: CATEGORIES,
    questionsPerMission: QUESTIONS_PER_MISSION,
    totalActions: TOTAL_ACTIONS,
  },

  // Solo only. soloSide is always 'class'. `seed` lets tests pin a deal; real
  // matches get a fresh random seed so two students never see the same deal.
  initMatch({ mode = 'solo', soloSide, seed } = {}) {
    void soloSide; // single group — nothing to pick
    const s = typeof seed === 'number' ? seed : Math.floor(Math.random() * 4294967296);
    return {
      mode: 'solo',
      map: null,
      sides: { [SIDE]: makeSideState(s) },
      whoseTurn: SIDE,
      chapterIndex: 0,
      status: 'active',
      winner: null,
      seed: s,
    };
  },

  // The mission briefing, once per mission (cursor 0, 3, 6, 9). Applies no toll —
  // Suspicion moves only on answers (spec §3.1). Null if already shown.
  chapterEvent(state, side) {
    const ss = state.sides[side];
    const m = missionOf(ss.cursor);
    if (m >= MISSION_COUNT || ss.missionShown >= m) return null;
    ss.missionShown = m;
    return { mission: missionMeta(m), meters: { ...ss.meters } };
  },

  // Non-mutating snapshot for a reconnecting client.
  eventSnapshot(state, side) {
    const ss = state.sides[side];
    const m = Math.min(missionOf(ss.cursor), MISSION_COUNT - 1);
    return { mission: missionMeta(m), meters: { ...ss.meters } };
  },

  // What the player sees now: the question and four shuffled choices. The answer
  // key (answerIndex/feedback) NEVER leaks — the client learns it only in resolve().
  currentPrompt(state, side) {
    const ss = state.sides[side];
    if (ss.cursor >= TOTAL_ACTIONS) return null;
    const step = ss.deck[ss.cursor];
    const m = step.mission;
    const order = ss.shuffles[ss.cursor];
    return {
      stepIndex: ss.cursor,
      kind: 'question',
      mission: missionMeta(m),
      questionInMission: (ss.cursor % QUESTIONS_PER_MISSION) + 1,
      questionsPerMission: QUESTIONS_PER_MISSION,
      totalActions: TOTAL_ACTIONS,
      category: step.item.category,
      categoryLabel: CATEGORY_LABEL[step.item.category],
      tier: step.item.tier,
      meters: { ...ss.meters },
      prompt: step.item.prompt,
      choices: order.map((i) => step.item.choices[i]),
    };
  },

  // Apply a submitted answer. move = { kind:'question', choiceIndex } where
  // choiceIndex is the PRESENTED (shuffled) index — mapped back to the real
  // choice here. Verdict is right | wrong (the bank has one right answer each).
  resolve(state, side, move) {
    const ss = state.sides[side];
    if (ss.cursor >= TOTAL_ACTIONS) return { error: 'side_done' };
    if (!move || move.kind !== 'question') return { error: 'wrong_step_kind' };
    const idx = move.choiceIndex;
    const order = ss.shuffles[ss.cursor];
    if (!Number.isInteger(idx) || idx < 0 || idx >= order.length) return { error: 'bad_choice' };

    const step = ss.deck[ss.cursor];
    const item = step.item;
    const realIndex = order[idx];
    const verdict = realIndex === item.answerIndex ? 'right' : 'wrong';
    const points = verdict === 'right' ? 1 : 0;

    // Suspicion — pure drama, never the grade (spec §3.1). At the ceiling a
    // close-call cutscene plays and it drops to 60.
    const delta = suspicionDelta(verdict);
    let suspicion = Math.max(SUSPICION.floor, ss.meters.suspicion + delta);
    let closeCall = false;
    if (suspicion >= SUSPICION.cutsceneAt) { closeCall = true; suspicion = SUSPICION.resetTo; }
    ss.meters.suspicion = suspicion;

    ss.actions.push({ stepIndex: ss.cursor, mission: step.mission, category: item.category, tier: item.tier, verdict, points });
    ss.cursor += 1;

    const correctPresentedIndex = order.indexOf(item.answerIndex);
    return {
      side,
      kind: 'question',
      verdict,
      feedback: item.feedback,
      mission: step.mission,
      category: item.category,
      categoryLabel: CATEGORY_LABEL[item.category],
      tier: item.tier,
      chosenIndex: idx,
      correctIndex: correctPresentedIndex,       // which presented choice should glow
      correctAnswer: item.choices[item.answerIndex],
      // Suspicion drama for the lantern meter + close-call cutscene.
      suspicion: { value: suspicion, delta, closeCall },
      closeCall,
      effects: { suspicion: delta },
      meters: { ...ss.meters },
      stepIndex: ss.cursor - 1,
      // A mission's three questions just finished -> the client plays the decode
      // animation, the story beat, and the Real Spy File card. Kept in sync with
      // the engine's chapter accounting.
      missionDone: ss.cursor % QUESTIONS_PER_MISSION === 0,
      chapterDone: ss.cursor % QUESTIONS_PER_MISSION === 0,
      sideDone: ss.cursor >= TOTAL_ACTIONS,
    };
  },

  // The historically correct answer for the current step (used by tests and the
  // disconnect backfill; there is no in-game AI opponent in this solo puzzle).
  aiMove(state, side) {
    const ss = state.sides[side];
    const step = ss.deck[ss.cursor];
    const order = ss.shuffles[ss.cursor];
    return { kind: 'question', choiceIndex: order.indexOf(step.item.answerIndex) };
  },

  isComplete(state) {
    return Object.values(state.sides).every((ss) => ss.cursor >= TOTAL_ACTIONS);
  },

  // Final report — one entry per side (here just 'class'). No winner/rival in a
  // solo puzzle: accuracy, the per-category breakdown (spec §9), the missed-
  // question review list, the commendation, and the Armistead epilogue.
  report(state) {
    const perSide = {};
    for (const side of Object.keys(state.sides)) {
      const ss = state.sides[side];
      const accuracy = accuracyPercent(ss.actions, TOTAL_ACTIONS);
      const correct = ss.actions.filter((a) => a.verdict === 'right').length;

      const categories = CATEGORIES.map((c) => {
        const acts = ss.actions.filter((a) => a.category === c.key);
        return {
          key: c.key,
          label: c.label,
          correct: acts.filter((a) => a.verdict === 'right').length,
          total: acts.length,
        };
      });

      const missions = MISSIONS.map((mm) => {
        const acts = ss.actions.filter((a) => a.mission === mm.index);
        return {
          index: mm.index,
          title: mm.title,
          correct: acts.filter((a) => a.verdict === 'right').length,
          total: acts.length,
        };
      });

      const misses = ss.actions
        .filter((a) => a.verdict === 'wrong')
        .map((a) => {
          const item = ss.deck[a.stepIndex].item;
          return {
            mission: a.mission,
            missionTitle: MISSIONS[a.mission].title,
            category: item.category,
            categoryLabel: CATEGORY_LABEL[item.category],
            prompt: item.prompt,
            correctAnswer: item.choices[item.answerIndex],
            feedback: item.feedback,
          };
        });

      perSide[side] = {
        isAI: !!ss.isAI,
        base: ss.base,
        path: ss.path,
        variantKey: SIDE,
        accuracy,
        correct,
        total: TOTAL_ACTIONS,
        categories,
        missions,
        misses,
        ending: endingFor(accuracy),
        epilogue: EPILOGUE,
        meters: { ...ss.meters },
      };
    }
    return { winner: null, owners: null, perSide };
  },
};

export default game;
