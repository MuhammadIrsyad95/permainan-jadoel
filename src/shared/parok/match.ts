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
  /** How many times everyone has had a turn: the throwing side swaps with it. */
  cycle: number;
  nextId: number;
  over: boolean;
  /** What the last throw won, for the screen to announce. */
  lastClaim: { player: number; count: number; newRound: boolean } | null;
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

/** Everyone still in puts their stake in a neat stack inside the box. */
function startRound(match: ParokMatch, random: () => number): ParokMatch {
  const players = match.players.map((p) => ({ ...p, out: p.out || p.cards <= 0 }));
  const inGame = players.filter((p) => !p.out);
  const rounds = match.length === "short" && match.round >= PAROK.shortRounds;
  if (inGame.length < 2 || rounds) return { ...match, players, over: true };

  const ground: Card[] = [];
  let nextId = match.nextId;
  for (const player of players) {
    if (player.out) continue;
    // With fewer left than the stake, a player puts in all they have.
    const stake = Math.min(match.ante, player.cards);
    player.cards -= stake;
    for (let i = 0; i < stake; i++) {
      ground.push({
        id: nextId++,
        x: (random() - 0.5) * 0.03,
        z: (random() - 0.5) * 0.03,
        angle: (random() - 0.5) * 0.1,
        y: ground.length * PAROK.card.thickness,
        faceUp: random() < 0.85,
        design: Math.floor(random() * CARD_DESIGNS),
      });
    }
  }
  restack(ground);
  return { ...match, players, ground, nextId, round: match.round + 1 };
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
  return startRound(
    {
      players: names.map((name, i) => ({ name, bot: i > 0, cards: PAROK.startingCards, out: false, won: 0, kolok: null })),
      ground: [],
      round: 0,
      length,
      ante: stake,
      order,
      turn: 0,
      cycle: 0,
      nextId: 0,
      over: false,
      lastClaim: null,
    },
    random,
  );
}

export const thrower = (match: ParokMatch) => match.order[match.turn];

/** The first round of turns is from side 1, the next from across, and so on. */
export const throwSide = (match: ParokMatch): 1 | -1 => (match.cycle % 2 ? -1 : 1);

/** Applies a throw once everything has come to rest. */
export function finishThrow(
  match: ParokMatch,
  rest: { cards: readonly Card[]; kolok: { x: number; z: number; angle: number } },
  random: () => number,
): ParokMatch {
  if (match.over) return match;
  const who = thrower(match);
  const won = new Set(claimable(rest.cards).map((c) => c.id));
  const ground = rest.cards.filter((c) => !won.has(c.id)).map((c) => ({ ...c }));
  restack(ground);
  const players = match.players.map((p, i) =>
    i === who ? { ...p, cards: p.cards + won.size, won: p.won + won.size, kolok: { x: rest.kolok.x, z: rest.kolok.z, angle: rest.kolok.angle } } : p,
  );
  const lastClaim = { player: who, count: won.size, newRound: ground.length === 0 };
  const after = { ...match, players, ground, lastClaim };

  // A cleared box is filled again at once; the cycle of turns carries on.
  const next = ground.length === 0 ? startRound(after, random) : after;
  if (next.over) return next;
  const order = match.order.filter((i) => !next.players[i].out);
  const waiting = match.order.slice(match.turn + 1).find((i) => !next.players[i].out);
  // Only when everyone has thrown is the order set again by where the koloks lie.
  if (waiting === undefined) return { ...next, order: orderByDistance(next.players, order), turn: 0, cycle: next.cycle + 1 };
  return { ...next, order, turn: order.indexOf(waiting) };
}

/** Player indexes with the most cards; more than one means a draw. */
export function parokWinners(match: ParokMatch): number[] {
  const most = Math.max(...match.players.map((p) => p.cards));
  return match.players.flatMap((p, i) => (p.cards === most ? [i] : []));
}

export const totalCards = (match: ParokMatch) => match.ground.length + match.players.reduce((sum, p) => sum + p.cards, 0);

/** The players agree to stop: whoever holds the most cards wins. */
export const stopMatch = (match: ParokMatch): ParokMatch => ({ ...match, over: true });
