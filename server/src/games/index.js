// games/index.js — registry of playable games. GameManager looks games up here.
// This repo ships one U.S. History Unit 2 game: Spy Ring: Crack the Code.

import usSpyRing from './usSpyRing.js';

export const GAMES = {
  [usSpyRing.id]: usSpyRing,
};

export function getGame(id) {
  return GAMES[id] || null;
}
