/** Card geometry on the ground, and the rule that decides which cards may be taken. */
import { PAROK } from "../../config/parok";

export interface Card {
  id: number;
  x: number;
  z: number;
  /** Turn about the vertical axis, radians. */
  angle: number;
  /** Height of the card's middle. */
  y: number;
  faceUp: boolean;
  design: number;
}

export const CARD_DESIGNS = 6;

interface Rect {
  x: number;
  z: number;
  angle: number;
  halfW: number;
  halfH: number;
}

export const cardRect = (c: { x: number; z: number; angle: number }): Rect => ({
  x: c.x,
  z: c.z,
  angle: c.angle,
  halfW: PAROK.card.halfW,
  halfH: PAROK.card.halfH,
});

export const BOX_RECT: Rect = { x: 0, z: 0, angle: 0, halfW: PAROK.box.halfX, halfH: PAROK.box.halfZ };

/**
 * Separating axis test on the whole outlines: true when any part of one rectangle
 * lies on, or within `gap` of, the other.
 */
export function touches(a: Rect, b: Rect, gap: number = PAROK.touch): boolean {
  const axes = [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2];
  for (const axis of axes) {
    const ux = Math.cos(axis);
    const uz = -Math.sin(axis);
    // Half length of each rectangle's shadow on this axis.
    const reach = (r: Rect) =>
      r.halfW * Math.abs(Math.cos(r.angle) * ux - Math.sin(r.angle) * uz) + r.halfH * Math.abs(Math.sin(r.angle) * ux + Math.cos(r.angle) * uz);
    const distance = Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz);
    if (distance > reach(a) + reach(b) + gap) return false;
  }
  return true;
}

export const cardsTouch = (a: Card, b: Card) => touches(cardRect(a), cardRect(b));
export const touchesBox = (c: Card) => touches(cardRect(c), BOX_RECT);

/**
 * The pile that is still "in play": every card on or in the box, plus every card
 * connected to one of those through touching cards, however long the chain.
 */
export function heldCards(cards: readonly Card[]): Set<number> {
  const held = new Set<number>();
  const queue = cards.filter(touchesBox);
  for (const card of queue) held.add(card.id);
  while (queue.length) {
    const card = queue.pop()!;
    for (const other of cards) {
      if (!held.has(other.id) && cardsTouch(card, other)) {
        held.add(other.id);
        queue.push(other);
      }
    }
  }
  return held;
}

/**
 * A card may be taken only when it is wholly outside the line and is no longer
 * connected to the pile. Its centre alone never decides.
 */
export function claimable(cards: readonly Card[]): Card[] {
  const held = heldCards(cards);
  return cards.filter((c) => !held.has(c.id));
}

/** Lays resting cards on top of the ones they cover, without moving them sideways. */
export function restack(cards: Card[]) {
  const placed: Card[] = [];
  for (const card of [...cards].sort((a, b) => a.y - b.y)) {
    let top = 0;
    for (const below of placed) {
      if (cardsTouch(card, below)) top = Math.max(top, below.y + PAROK.card.thickness / 2);
    }
    card.y = top + PAROK.card.thickness / 2;
    placed.push(card);
  }
}
