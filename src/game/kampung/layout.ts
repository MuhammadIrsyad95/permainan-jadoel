/** Every house, plant, pole and tuft of rice, sorted into squares and packed once. */
import * as THREE from "three";
import { BUILDINGS, ROADS, type Rect } from "@/config/guguak";
import { seeded } from "@/game/environment/builder";
import { OBSERVED } from "@/shared/kampung/observed";
import { chance, FENCES, FIELD, HOMES, onRect, PLAZA } from "@/shared/kampung/places";
import { deckY, groundY, KELOK } from "@/shared/kampung/terrain";
import { FEATURES } from "@/config/features";
import { BAMBOO, CHUNK, chunkKey, insideSolid, roadDistance, SAWAH, TREES, walkable } from "@/shared/kampung/world";
import { homeShape } from "@/shared/kampung/tops";
import { pack, type Piece } from "./pool";

export const KINDS = ["wall", "plank", "roof", "roofOld", "gable", "door", "window", "shutter", "gutter", "pipe", "porch", "terrace", "stilt", "fence", "tree", "fruit", "palm", "banana", "bamboo", "rice", "grass", "bush", "pole", "cable", "pot", "drum", "signboard", "cart", "scooter", "leaves", "tufts", "plinth", "steps", "dish", "laundry", "house", "crownA", "crownB", "thicket", "fern", "rock"] as const;
export type Kind = (typeof KINDS)[number];

const WALLS = ["#f3f0e7", "#f3f0e7", "#efe6cf", "#efe6cf", "#e4d0ac", "#cadbcb", "#a9c8c2", "#e8c8c0", "#e9d9a0", "#b9b4a9", "#bfd0da"];
const PLANKS = ["#e6e0cf", "#e6e0cf", "#d8d0b8", "#b7c1ae", "#8aa79c", "#6f9a78", "#a07c5a"];
const FENCE_TINTS = ["#ffffff", "#ffffff", "#f2b3c2", "#c9e0bd", "#f3e6c4"];
// Mostly corrugated sheet gone brown with rust, some painted red, some still bare.
const ROOFS = ["#8c5a45", "#7a4e40", "#976248", "#a07052", "#8a6654", "#8f5540", "#a34a3c", "#ab5a48", "#a2a3a1", "#93999a", "#6d846f"];

/** Around 1100: weathered timber and woven bamboo, under black palm fibre or straw-coloured sago leaf. */
const OLD_WOOD = ["#a07c5a", "#8b6a48", "#b59468", "#c2a878", "#7d5c3e"];
const THATCH = ["#54463a", "#4a3d33", "#8d7448", "#9c8254", "#6f5a3c"];

const UP = new THREE.Vector3(0, 1, 0);
function piece(x: number, y: number, z: number, turn: number, sx: number, sy: number, sz: number, color: string): Piece {
  return {
    matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(sx, sy, sz)),
    color: new THREE.Color(color),
  };
}

/** A unit-long bar stretched from one point to another. */
function beam(a: THREE.Vector3, b: THREE.Vector3): Piece {
  const dir = b.clone().sub(a);
  const length = dir.length();
  return {
    matrix: new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize()),
      new THREE.Vector3(1, 1, length),
    ),
    color: new THREE.Color("#ffffff"),
  };
}

const onOpenGround = (x: number, z: number) =>
  walkable(x, z) &&
  deckY(x, z) === null &&
  !insideSolid(x, z, 0.5) &&
  !(Math.abs(x - FIELD.x) < FIELD.w / 2 + 1 && Math.abs(z - FIELD.z) < FIELD.d / 2 + 1) &&
  !(Math.abs(x - PLAZA.x) < PLAZA.w / 2 && Math.abs(z - PLAZA.z) < PLAZA.d / 2);

export function layout() {
  const random = seeded(17);
  const chunks = new Map<string, Record<Kind, Piece[]>>();
  const of = (x: number, z: number) => {
    const key = chunkKey(x, z);
    let chunk = chunks.get(key);
    if (!chunk) chunks.set(key, (chunk = Object.fromEntries(KINDS.map((k) => [k, [] as Piece[]])) as Record<Kind, Piece[]>));
    return chunk;
  };

  /** A spot on one side of a house (0 front, 1 right, 2 back, 3 left), `along` it and `out` from it. */
  const onSide = (rect: Rect, side: number, along: number, out: number) => {
    const [hw, hd] = [rect[2] / 2 + out, rect[3] / 2 + out];
    return onRect(rect, ...([[along, hd], [hw, -along], [-along, -hd], [-hw, along]][side] as [number, number]));
  };

  for (const home of HOMES) {
    const { rect, building, main, form, porch, eaves, open } = home;
    const [x, z, w, d, turn] = rect;
    // Every part of one building shares its colours.
    const [bx, bz] = BUILDINGS[building];
    const look = (salt: number) => chance(bx, bz, salt);
    const choose = <T>(list: readonly T[], salt: number) => list[Math.floor(look(salt) * list.length)];
    const { boards, lifted, raised, height, rise } = homeShape(home);
    const wall = choose(FEATURES.ancient ? OLD_WOOD : boards ? PLANKS : WALLS, 12);
    const roof = choose(FEATURES.ancient ? THATCH : ROOFS, 13);
    const base = groundY(x, z);
    const chunk = of(x, z);
    // Modelled from observation elsewhere: only its sheet roof is laid here.
    const seen = FEATURES.ancient ? undefined : OBSERVED[building];
    if (seen) {
      // The ones built in full bring their own roof and distant form.
      if (seen.hero) continue;
      const long = w >= d;
      const covering = piece(x, base + seen.height + 0.04, z, long ? turn : turn + Math.PI / 2, (long ? w : d) + 0.5, seen.rise, (long ? d : w) + 0.5, seen.roof);
      chunk.gable.push(covering);
      chunk.house.push(piece(x, base - 0.8, z, turn, w, seen.height + 0.8, d, seen.roof));
      continue;
    }
    // The walls carry on a little into the ground, so a slope shows no gap.
    const foot = raised ? raised : -0.25;
    (boards ? chunk.plank : chunk.wall).push(piece(x, base + foot, z, turn, w, raised + height - foot, d, wall));

    // The roof overhangs only as far as there is room on each side.
    const [front, right, back, left] = eaves;
    const [rw, rd] = [w + right + left, d + front + back];
    const [cx, cz] = onRect(rect, (right - left) / 2, (front - back) / 2);
    const along = rw >= rd;
    const top = base + raised + height;
    const covering = piece(cx, top + 0.04, cz, along ? turn : turn + Math.PI / 2, along ? rw : rd, rise, along ? rd : rw, roof);
    (form === "gable" || form === "stilt" ? chunk.gable : look(16) < 0.4 ? chunk.roofOld : chunk.roof).push(covering);

    if (front >= 0.25 && !porch && !FEATURES.ancient) {
      const [gx, gz] = onSide(rect, 0, 0, front - 0.04);
      chunk.gutter.push(piece(gx, top - 0.1, gz, turn, w + left + right - 0.1, 1, 1, "#ffffff"));
      const [px, pz] = onSide(rect, 0, -w / 2 + 0.12, 0.07);
      chunk.pipe.push(piece(px, base, pz, turn, 1, height - 0.1, 1, "#ffffff"));
    }

    // Doors and windows at their real size, as many as each wall has room for.
    const storeys = form === "two" && !FEATURES.ancient ? 2 : 1;
    const frame = boards ? chunk.shutter : chunk.window;
    for (let side = 0; side < 4; side++) {
      if (!open[side]) continue;
      const length = side % 2 ? d : w;
      let bays = Math.floor((length - 0.3) / (side === 0 ? 2.1 : 2.9));
      if (bays < 1 && length >= 1.5) bays = 1;
      const spacing = length / Math.max(1, bays);
      const doorBay = main && side === 0 ? Math.floor(look(17) * bays) : -1;
      for (let level = 0; level < storeys; level++) {
        for (let i = 0; i < bays; i++) {
          const [fx, fz] = onSide(rect, side, (i - (bays - 1) / 2) * spacing, 0);
          const door = level === 0 && i === doorBay;
          const fitted = piece(fx, base + raised + (level * height) / storeys, fz, turn + (side * Math.PI) / 2, Math.min(1, spacing / 1.5), 1, 1, "#ffffff");
          (door ? chunk.door : frame).push(fitted);
        }
      }
    }
    if (form === "stilt" || FEATURES.ancient) chunk.stilt.push(piece(x, base, z, turn, w, 1, d, "#ffffff"));
    if (lifted) {
      chunk.plinth.push(piece(x, base - 0.25, z, turn, w, raised + 0.25, d, "#ffffff"));
      if (main && open[0] && front >= 0.25) {
        const length = w;
        let bays = Math.floor((length - 0.3) / 2.1);
        if (bays < 1) bays = 1;
        const [sx, sz] = onSide(rect, 0, (Math.floor(look(17) * bays) - (bays - 1) / 2) * (length / bays), 0);
        if (roadDistance(sx, sz).d > 2.4) chunk.steps.push(piece(sx, base, sz, turn, 0.85, 1, 0.6, "#ffffff"));
      }
    }
    // A dish on some roofs, washing behind some houses.
    if (main && look(19) < 0.14) {
      const [sx, sz] = onRect(rect, w * 0.22, 0);
      chunk.dish.push(piece(sx, top + rise * 0.45, sz, turn + look(20) * 2, 1, 1, 1, "#ffffff"));
    }
    if (main && open[2] && look(21) < 0.25) {
      const [sx, sz] = onSide(rect, 2, 0, 1.2);
      if (onOpenGround(sx, sz) && !insideSolid(sx, sz, 1.2) && roadDistance(sx, sz).d > 3) chunk.laundry.push(piece(sx, groundY(sx, sz), sz, turn, 1, 1, 1, "#ffffff"));
    }
    if (porch) {
      const [px, pz] = onSide(rect, 0, 0, 0);
      (!boards && look(18) < 0.45 ? chunk.terrace : chunk.porch).push(piece(px, groundY(px, pz), pz, turn, w * 0.86, 1, porch, FEATURES.ancient ? "#8f7350" : "#ffffff"));
    }

    // Something growing in whatever room is left behind and beside.
    for (const side of [1, 2, 3]) {
      const roll = chance(x, z, 30 + side);
      if (!open[side] || roll > 0.72) continue;
      const [vx, vz] = onSide(rect, side, ((roll * 7) % 1 - 0.5) * (side % 2 ? d : w) * 0.6, 1);
      if (!onOpenGround(vx, vz) || roadDistance(vx, vz).d < 3) continue;
      if (roll < 0.14 && !insideSolid(vx, vz, 0.9)) chunk.banana.push(piece(vx, groundY(vx, vz) - 0.1, vz, roll * 90, 0.75, 0.75, 0.75, "#ffffff"));
      else chunk.bush.push(piece(vx, groundY(vx, vz), vz, roll * 40, 0.9, 0.9, 0.9, roll < 0.25 ? "#ffd5e4" : roll < 0.3 ? "#fff2a8" : "#ffffff"));
    }
    chunk.house.push(piece(x, base - 0.8, z, turn, w, (height + rise) * 0.95 + 0.8 + raised, d, roof));
  }
  for (const [x, z, w, d, turn] of FENCES) of(x, z).fence.push(piece(x, groundY(x, z) - 0.05, z, turn, w, 1, d, FENCE_TINTS[Math.floor(chance(Math.round(x / 9), Math.round(z / 9), 40) * FENCE_TINTS.length)]));

  for (const [x, z, size] of TREES) {
    const roll = chance(x, z, 5);
    const kind = roll < 0.2 ? "palm" : roll < 0.38 ? "banana" : roll < 0.55 ? "fruit" : "tree";
    const scale = kind === "banana" ? 0.8 + size * 0.3 : size;
    of(x, z)[kind].push(piece(x, groundY(x, z) - 0.15, z, roll * 40, scale, scale, scale, "#ffffff"));
  }
  for (const [x, z, size] of BAMBOO) of(x, z).bamboo.push(piece(x, groundY(x, z) - 0.3, z, size * 11, size, size, size, "#ffffff"));
  for (const plot of SAWAH) {
    for (let i = 0; i < 28; i++) {
      const x = plot.x + (random() - 0.5) * (plot.w - 2);
      const z = plot.z + (random() - 0.5) * (plot.d - 2);
      of(x, z).rice.push(piece(x, groundY(x, z), z, random() * 6, 1, 0.8 + random() * 0.5, 1, "#ffffff"));
    }
  }

  // Grass along the verges, and a pole with its wires every so often.
  for (const [width, points] of ROADS) {
    let travelled = 12;
    let last: THREE.Vector3[] | null = null;
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      for (let t = 0; t < length; t += 1.6) {
        const side = random() < 0.5 ? -1 : 1;
        const off = width / 2 + 0.7 + random() * 1.4;
        const [x, z] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side];
        if (onOpenGround(x, z) && roadDistance(x, z).d > width / 2 + 0.4) of(x, z).grass.push(piece(x, groundY(x, z), z, random() * 6, 1, 0.8 + random() * 0.6, 1, "#ffffff"));
      }
      for (; travelled < length; travelled += 30) {
        const off = width / 2 + 1;
        const [x, z] = [ax + ux * travelled - uz * off, az + uz * travelled + ux * off];
        if (!onOpenGround(x, z)) {
          last = null;
          continue;
        }
        const y = groundY(x, z);
        const turn = Math.atan2(ux, uz);
        // The lamp arm (+z) reaches back over the road.
        of(x, z).pole.push(piece(x, y - 0.1, z, turn + Math.PI / 2, 1, 1, 1, "#ffffff"));
        const tops = [-0.55, 0.55].map((s) => new THREE.Vector3(x - uz * s, y + 6.65, z + ux * s));
        if (last && last[0].distanceTo(tops[0]) < 45) {
          const before: THREE.Vector3[] = last;
          tops.forEach((top, k) => of(x, z).cable.push(beam(before[k], top)));
        }
        last = tops;
      }
      travelled -= length;
    }
  }

  // Roadside clutter: pots and drums by the verge, now and then a sign, a cart or a parked motorbike.
  for (const [width, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      for (let t = 4; t < length - 2; t += 7) {
        const side = random() < 0.5 ? -1 : 1;
        const roll = random();
        const off = width / 2 + 0.95;
        const [x, z] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side];
        if (roll > 0.62 || !onOpenGround(x, z) || insideSolid(x, z, 0.75) || roadDistance(x, z).d < width / 2 + 0.6) continue;
        // Facing the road it stands beside.
        const facing = Math.atan2(uz * side, -ux * side);
        const along = Math.atan2(ux, uz);
        const y = groundY(x, z);
        const chunk = of(x, z);
        const put = (kind: Piece[], turn: number) => kind.push(piece(x, y, z, turn, 1, 1, 1, "#ffffff"));
        if (roll < 0.3) put(chunk.pot, roll * 20);
        // No drums, signboards or carts that long ago.
        else if (FEATURES.ancient) continue;
        else if (roll < 0.38) put(chunk.drum, roll * 9);
        else if (roll < 0.5) put(chunk.scooter, along + (roll < 0.44 ? 0 : Math.PI));
        else if (roll < 0.55) put(chunk.signboard, along);
        else put(chunk.cart, facing);
      }
    }
  }

  // The bend runs through thick growth: clumps, palms and tall trees crowd both banks.
  const jungle = seeded(23);
  for (let i = 1; i < KELOK.length; i++) {
    const [[ax, az], [bx, bz]] = [KELOK[i - 1], KELOK[i]];
    const length = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
    for (let t = 0; t < length; t += 1.7) {
      for (const side of [-1, 1]) {
        const near = 4.6 + jungle() * 2;
        for (const off of [near, near + 3 + jungle() * 4, near + 9 + jungle() * 7]) {
          const [x, z] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side];
          const roll = jungle();
          if (!onOpenGround(x, z) || insideSolid(x, z, 1) || roadDistance(x, z).d < 4.2) continue;
          const kind = off === near ? (roll < 0.55 ? "bush" : roll < 0.8 ? "banana" : "bamboo") : roll < 0.2 ? "bamboo" : roll < 0.28 ? "palm" : roll < 0.72 ? "bush" : "tree";
          const size = kind === "bush" ? (off === near ? 1.3 + jungle() : 2.4 + jungle() * 1.8) : kind === "banana" ? 0.7 + jungle() * 0.4 : 0.8 + jungle() * 0.6;
          of(x, z)[kind].push(piece(x, groundY(x, z) - 0.25, z, roll * 60, size, size, size, "#ffffff"));
        }
      }
    }
  }

  const meadow = seeded(41);
  for (const [width, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      for (let t = 0; t < length; t += 0.9) {
        const side = meadow() < 0.5 ? -1 : 1;
        const off = width / 2 + 0.8 + meadow() * meadow() * 12;
        const [x, z] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side];
        const size = 0.7 + meadow() * 1.1;
        if (onOpenGround(x, z) && !insideSolid(x, z, 0.4) && roadDistance(x, z).d > width / 2 + 0.5) of(x, z).grass.push(piece(x, groundY(x, z) - 0.03, z, meadow() * 6, size, size, size, "#ffffff"));
      }
    }
  }

  // The forest floor: ferns under the trees, and mossy stones along the paths.
  const floorRoll = seeded(67);
  for (const [x, z] of TREES) {
    for (let k = 0; k < 2; k++) {
      const [fx, fz] = [x + (floorRoll() - 0.5) * 5, z + (floorRoll() - 0.5) * 5];
      const size = 0.7 + floorRoll() * 0.9;
      if (!FEATURES.modern && onOpenGround(fx, fz) && !insideSolid(fx, fz, 0.6) && roadDistance(fx, fz).d > 3) of(fx, fz).fern.push(piece(fx, groundY(fx, fz) - 0.05, fz, floorRoll() * 6, size, size, size, "#ffffff"));
    }
  }
  for (const [width, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      for (let t = 2; t < length; t += 5.5) {
        const side = floorRoll() < 0.5 ? -1 : 1;
        const off = width / 2 + 0.8 + floorRoll() * 2.5;
        const [x, z] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side];
        const size = 0.35 + floorRoll() * 0.7;
        if (!FEATURES.modern && onOpenGround(x, z) && !insideSolid(x, z, 0.5) && roadDistance(x, z).d > width / 2 + 0.6) of(x, z).rock.push(piece(x, groundY(x, z) - 0.05, z, floorRoll() * 6, size, size, size, "#ffffff"));
      }
    }
  }

  // Leaves sit exactly where their trunks do.
  for (const c of chunks.values()) {
    c.leaves = [...c.tree, ...c.fruit];
    c.tufts = c.bamboo;
    // The same spots again, for the grown trees that stand in close by.
    for (const tree of [...c.tree, ...c.fruit]) (Math.abs(Math.round(tree.matrix.elements[12] * 7)) % 5 < 3 ? c.crownA : c.crownB).push(tree);
    c.thicket = c.bamboo;
  }

  return [...chunks].map(([key, c]) => {
    const [i, j] = key.split(",").map(Number);
    const centre = new THREE.Vector3((i + 0.5) * CHUNK, 0, (j + 0.5) * CHUNK);
    centre.y = groundY(centre.x, centre.z) + 4;
    return {
      key,
      sphere: new THREE.Sphere(centre, CHUNK * 0.9),
      packed: Object.fromEntries(KINDS.map((kind) => [kind, pack(c[kind])])) as Record<Kind, ReturnType<typeof pack>>,
    };
  });
}
