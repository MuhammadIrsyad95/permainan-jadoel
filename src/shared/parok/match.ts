/**
 * Parok-Parok rules: stakes, claiming, throwing order and who wins. Pure, so it
 * can be tested without a screen. Cards are never created or destroyed: the
 * players' stocks plus the cards on the ground always add up to the same total.
 */
import { PAROK } from "../../config/parok";
import { CARD_DESIGNS, claimable, restack, type Card } from "./cards";

export interface ParokPlayer {
  name: string;
  bot: boolean;
  cards: number;
  /** Out of cards: has lost and takes no more turns. */
  out: boolean;
  /** All cards claimed over the match. */
  won: number;
  /** Cards claimed in the current cycle. */
  cycleWon: number;
  /** Where this player's kolok came to rest, if they have thrown. */
  kolok: { x: number; z: number; angle: number } | null;
}

export interface ParokMatch {
  players: ParokPlayer[];
  /** Cards on the ground. */
  ground: Card[];
  round: number;
  /** "full": until the cards run out. "short": a fixed number of rounds. */
  length: "full" | "short";
  /** What each player stakes at the start of every round. */
  ante: number;
  order: number[];
  turn: number;
  /** A cycle (`round`) is two throws each: 0 from the line, 1 from where the kolok lies. */
  leg: 0 | 1;
  /** The order of the current cycle's first throws: the tie break. */
  opening: number[];
  nextId: number;
  over: boolean;
  /** What the last throw won, for the screen to announce. */
  lastClaim: { player: number; count: number; newRound: boolean } | null;
  /** What each player took in the cycle just finished. */
  lastCycle: number[] | null;
}

export const kolokDistance = (player: ParokPlayer) => (player.kolok ? Math.hypot(player.kolok.x, player.kolok.z) : Infinity);

/** Distances this close (metres) count as level, and the old order decides. */
const LEVEL = 0.05;

/** Farthest from the box first. Those yet to throw lead, keeping their old order. */
export function orderByDistance(players: readonly ParokPlayer[], previous: readonly number[]): number[] {
  return previous
    .filter((i) => !players[i].out)
    .map((i, place) => ({ i, place, d: Math.round(kolokDistance(players[i]) / LEVEL) }))
    .sort((a, b) => (a.d === b.d ? a.place - b.place : b.d - a.d))
    .map((e) => e.i);
}

/**
 * A new cycle: everyone still in adds their stake on top of whatever is left in
 * the box. Cards already on the ground are not touched.
 */
function startCycle(match: ParokMatch, random: () => number): ParokMatch {
  const players = match.players.map((p) => ({ ...p, out: p.out || p.cards <= 0, cycleWon: 0, kolok: null }));
  const inGame = players.filter((p) => !p.out);
  const done = match.length === "short" && match.round >= PAROK.shortRounds;
  if (inGame.length < 2 || done) return { ...match, players: match.players.map((p, i) => ({ ...p, out: players[i].out })), over: true };

  const ground = [...match.ground];
  let top = ground.reduce((high, c) => Math.max(high, c.y), 0);
  let nextId = match.nextId;
  for (const player of players) {
    if (player.out) continue;
    // With fewer left than the stake, a player puts in all they have.
    const stake = Math.min(match.ante, player.cards);
    player.cards -= stake;
    for (let i = 0; i < stake; i++) {
      top += PAROK.card.thickness;
      ground.push({
        id: nextId++,
        x: (random() - 0.5) * 0.03,
        z: (random() - 0.5) * 0.03,
        angle: (random() - 0.5) * 0.1,
        y: top,
        faceUp: random() < 0.85,
        design: Math.floor(random() * CARD_DESIGNS),
      });
    }
  }
  const order = match.order.filter((i) => !players[i].out);
  return { ...match, players, ground, nextId, round: match.round + 1, leg: 0, order, opening: order, turn: 0 };
}

export function createParokMatch(names: readonly string[], length: ParokMatch["length"], random: () => number, ante: number = PAROK.ante): ParokMatch {
  // The short game always uses the usual stake.
  const stake = length === "short" ? PAROK.ante : Math.max(1, Math.min(PAROK.startingCards, Math.floor(ante) || PAROK.ante));
  // The first order is drawn by lot.
  const order = names.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return startCycle(
    {
      players: names.map((name, i) => ({ name, bot: i > 0, cards: PAROK.startingCards, out: false, won: 0, cycleWon: 0, kolok: null })),
      ground: [],
      round: 0,
      length,
      ante: stake,
      order,
      turn: 0,
      leg: 0,
      opening: order,
      nextId: 0,
      over: false,
      lastClaim: null,
      lastCycle: null,
    },
    random,
  );
}

export const thrower = (match: ParokMatch) => match.order[match.turn];

/** Where the throw leaves the hand, and which way "straight ahead" points. */
export interface Origin {
  x: number;
  z: number;
  /** Turn about the vertical: 0 faces from +z towards the box. */
  turn: number;
}

export const LINE: Origin = { x: PAROK.release.x, z: PAROK.throwDistance, turn: 0 };

/** First throw from the line; the second from where the thrower's own kolok lies. */
export function throwOrigin(match: ParokMatch): Origin {
  const kolok = match.players[thrower(match)].kolok;
  if (match.leg === 0 || !kolok) return LINE;
  // Faced so that the box sits a little to the left, as it does from the line.
  const turn = Math.atan2(kolok.x, kolok.z) - Math.atan2(PAROK.release.x, Math.max(1, Math.hypot(kolok.x, kolok.z)));
  return { x: kolok.x, z: kolok.z, turn };
}

/**
 * Where a child not throwing stands: on side 1 (+z) during the first throws,
 * all across on side 2 during the second.
 */
export function waitingSpot(leg: ParokMatch["leg"], player: number): [number, number] {
  const wing = player % 2 ? 1 : -1;
  const row = Math.floor(player / 2);
  // On side 2 they stand back from the thrower, clear of the camera.
  return leg ? [wing * (2.1 + row * 1.15), row - 2.2] : [wing * (1.75 + row * 1.15), 4.3 - row];
}

type Resting = { x: number; z: number; angle: number };

/** Applies a throw once everything has come to rest. */
export function finishThrow(
  match: ParokMatch,
  rest: { cards: readonly Card[]; kolok: Resting; others?: readonly (Resting & { owner: number })[] },
  random: () => number,
): ParokMatch {
  if (match.over) return match;
  const who = thrower(match);
  const won = new Set(claimable(rest.cards).map((c) => c.id));
  const ground = rest.cards.filter((c) => !won.has(c.id)).map((c) => ({ ...c }));
  restack(ground);
  const players = match.players.map((p, i) => {
    // Other koloks may have been knocked along.
    const hit = rest.others?.find((o) => o.owner === i);
    const at = i === who ? rest.kolok : hit;
    const kolok = at ? { x: at.x, z: at.z, angle: at.angle } : p.kolok;
    const taken = i === who ? won.size : 0;
    return { ...p, kolok, cards: p.cards + taken, won: p.won + taken, cycleWon: p.cycleWon + taken };
  });
  const emptied = ground.length === 0;
  const after = { ...match, players, ground, lastClaim: { player: who, count: won.size, newRound: false } };

  // With nothing left to win, the cycle ends early.
  if (!emptied && match.turn + 1 < match.order.length) return { ...after, turn: match.turn + 1 };
  // Everyone has thrown once: the farthest kolok starts the second throws.
  if (!emptied && match.leg === 0) return { ...after, leg: 1, order: orderByDistance(players, match.opening), turn: 0 };

  // The most cards taken this cycle leads the next; level players keep their order.
  const order = [...match.opening].sort((a, b) => players[b].cycleWon - players[a].cycleWon);
  const next = startCycle({ ...after, order, lastCycle: players.map((p) => p.cycleWon) }, random);
  return next.over ? next : { ...next, lastClaim: { player: who, count: won.size, newRound: true } };
}

/** Player indexes with the most cards; more than one means a draw. */
export function parokWinners(match: ParokMatch): number[] {
  const most = Math.max(...match.players.map((p) => p.cards));
  return match.players.flatMap((p, i) => (p.cards === most ? [i] : []));
}

export const totalCards = (match: ParokMatch) => match.ground.length + match.players.reduce((sum, p) => sum + p.cards, 0);

/** The players agree to stop: whoever holds the most cards wins. */
export const stopMatch = (match: ParokMatch): ParokMatch => ({ ...match, over: true });
