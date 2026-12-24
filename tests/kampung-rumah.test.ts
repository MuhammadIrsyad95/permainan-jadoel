import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILDINGS, FOOTPRINTS, LANDMARKS, type Rect } from "../src/config/guguak";
import { onRoadBy } from "../src/shared/kampung/houses";
import { FENCES, HOMES, KIOSKS, LAPAU, MINARET, MOSQUE, SCHOOL, SPOTS } from "../src/shared/kampung/places";
import { corners, onRect, overlapArea } from "../src/shared/kampung/shapes";

/** Every pair of rectangles (from two different owners) covering more than `area` m² of one another. */
function overlapping(rects: readonly Rect[], area: number, owner: (i: number) => unknown = (i) => i) {
  const reach = rects.map(([x, z, w, d]) => [x, z, Math.hypot(w, d) / 2]);
  const found: string[] = [];
  rects.forEach((a, i) => {
    for (let j = i + 1; j < rects.length; j++) {
      const [p, q] = [reach[i], reach[j]];
      if (owner(i) === owner(j) || Math.hypot(p[0] - q[0], p[1] - q[1]) > p[2] + q[2]) continue;
      const shared = overlapArea(a, rects[j]);
      if (shared > area) found.push(`${i} & ${j} at ${a[0].toFixed(0)},${a[1].toFixed(0)}: ${shared.toFixed(2)} m²`);
    }
  });
  return found;
}

const BLOCKS = [...HOMES.map((h) => h.rect), ...SCHOOL];

test("no two house or school walls share ground", () => {
  assert.deepEqual(overlapping(BLOCKS, 0.05), []);
});

test("roofs of different buildings do not run into each other", () => {
  const roofs = HOMES.map(({ rect, eaves: [front, right, back, left] }): Rect => {
    const [x, z] = onRect(rect, (right - left) / 2, (front - back) / 2);
    return [x, z, rect[2] + right + left, rect[3] + front + back, rect[4]];
  });
  assert.deepEqual(overlapping(roofs, 0.5, (i) => HOMES[i].building), []);
});

test("houses keep off roads, landmarks, stalls and fences", () => {
  assert.deepEqual(BLOCKS.filter((r) => onRoadBy(r, 0) > 0), []);
  const solid: Rect[] = [MOSQUE, MINARET, LAPAU, LANDMARKS.toko, ...KIOSKS, ...Object.values(SPOTS), ...FENCES];
  for (const other of solid) assert.deepEqual(BLOCKS.filter((r) => overlapArea(r, other) > 0.6), [], `under ${other}`);
  for (const other of [MOSQUE, LAPAU, ...KIOSKS]) assert.ok(onRoadBy(other, 0) <= 0, `on the road: ${other}`);
  assert.equal(KIOSKS.length, 3);
  assert.equal(corners(MOSQUE).length, 4);
});

test("nearly every mapped building still stands", () => {
  const standing = new Set(HOMES.map((h) => h.building));
  assert.equal(FOOTPRINTS.length, BUILDINGS.length);
  assert.ok(standing.size > BUILDINGS.length * 0.95, `${standing.size} of ${BUILDINGS.length}`);
});
