/** Errands, shopping and places to find. Pure: what someone says, and what each move changes. */
import { BRIDGE, LANDMARKS } from "../../config/guguak";
import { FIELD, PLAZA, SPOTS } from "./places";
import type { Point } from "./terrain";
import { onRoad, resolve } from "./world";

export type NpcId = "amak" | "datuak" | "penjual" | "ros" | "buyung" | "kelereng" | "parok" | "ujang" | "guru" | "wali" | "petani" | "penjahit" | "bola";

const free = (x: number, z: number): Point => resolve(x, z, 0.6);

/** Characters are invented; shops carry plain names. */
export const NPCS: Record<NpcId, { name: string; at: Point }> = {
  amak: { name: "Amak Rosna", at: free(8, -24) },
  datuak: { name: "Pak Datuak", at: onRoad(-24, -8, 1.8) },
  penjual: { name: "Uni Lapau", at: onRoad(LANDMARKS.lapau[0], LANDMARKS.lapau[1], 1.8) },
  ros: { name: "Tek Ros", at: onRoad(-105, -190, 1.8) },
  buyung: { name: "Buyung", at: onRoad(30, 34, 1.8) },
  kelereng: { name: "Anak Main Kelereng", at: onRoad(-34, 44, 1.8) },
  parok: { name: "Anak Main Parok", at: onRoad(46, -34, 1.8) },
  ujang: { name: "Ujang, Kawan Lama", at: free(FIELD.x + 20, FIELD.z + 14) },
  guru: { name: "Buk Guru", at: onRoad(34, -392, 2.6) },
  wali: { name: "Pak Wali", at: free(PLAZA.x + 8, PLAZA.z - 6) },
  petani: { name: "Mak Tani", at: onRoad(392, 150, 2.6) },
  penjahit: { name: "Uni Toko", at: onRoad(LANDMARKS.toko[0], LANDMARKS.toko[1], 1.8) },
  bola: { name: "Anak Main Bola", at: free(FIELD.x + 4, FIELD.z + 17) },
};

/** Where the dog lies, and the mosque yard where it gives up. */
export const DOG_HOME: Point = onRoad(92, 78);
export const SAFE = { at: onRoad(LANDMARKS.masjid[0], LANDMARKS.masjid[1]), radius: 16 };
export const SPAWN: Point = free(3, -30);
/** Where the bicycle waits the first time. */
export const BIKE_HOME: Point = onRoad(14, 22, 1.6);

export type Step =
  /** Speak to someone; `say` is what they answer, `ask` the button. */
  | { kind: "talk"; npc: NpcId; goal: string; say: string; ask: string }
  | { kind: "reach"; goal: string; at: Point; r: number; ride?: boolean }
  | { kind: "collect"; goal: string; items: readonly Point[]; what: "layang" | "kelapa" | "buku" | "ayam" | "umbul" }
  | { kind: "buy"; goal: string }
  | { kind: "goal"; goal: string }
  | { kind: "flee"; goal: string };

export interface Mission {
  title: string;
  /** Order in the main story; side errands have none. */
  main?: number;
  giver: NpcId;
  pitch: string;
  reward: number;
  steps: readonly Step[];
}

const bridgeMiddle: Point = [(BRIDGE[0][0] + BRIDGE[1][0]) / 2, (BRIDGE[0][1] + BRIDGE[1][1]) / 2];

const TABLE = {
  pulang: {
    title: "Pulang Kampung",
    main: 1,
    giver: "amak",
    pitch: "Alhamdulillah, sampai juga di kampung! Sudah lama merantau. Jalan-jalanlah dulu ke jalan di selatan masjid, lalu kembali ke Amak.",
    reward: 10,
    steps: [
      { kind: "reach", goal: "Jalan ke jalan di selatan masjid", at: onRoad(4, 16), r: 9 },
      { kind: "talk", npc: "amak", goal: "Kembali ke Amak Rosna", say: "Masih ingat jalannya? Bagus. Kampung ini tidak ke mana-mana.", ask: "Iya, Mak" },
    ],
  },
  rambuti: {
    title: "Mengenal Masjid Rambuti",
    main: 2,
    giver: "datuak",
    pitch: "Anak rantau, sudah lihat masjid kita? Lihat menaranya dari dekat, lalu ceritakan padaku.",
    reward: 10,
    steps: [
      { kind: "reach", goal: "Lihat menara Masjid Rambuti dari dekat", at: free(-24, -22), r: 9 },
      { kind: "talk", npc: "datuak", goal: "Ceritakan ke Pak Datuak", say: "Kubah perak itu sudah menyambut perantau pulang dari tahun ke tahun.", ask: "Indah, Datuak" },
    ],
  },
  lapau: {
    title: "Singgah di Lapau",
    main: 3,
    giver: "amak",
    pitch: "Ini uang jajan. Pergilah ke Lapau Kelok, di timur lewat kelok bambu. Beli apa saja.",
    reward: 15,
    steps: [{ kind: "buy", goal: "Beli jajanan di Lapau Kelok" }],
  },
  kawan: {
    title: "Kawan Lama",
    main: 4,
    giver: "amak",
    pitch: "Si Ujang, kawanmu waktu kecil, sering di lapangan dekat sekolah. Temuilah dia.",
    reward: 15,
    steps: [{ kind: "talk", npc: "ujang", goal: "Temui Ujang di lapangan", say: "Oi! Kau pulang! Ingat kita dulu main bola sampai bedug? Kapan-kapan cetak gol lagi.", ask: "Tentu" }],
  },
  rantang: {
    title: "Rantang untuk Tek Ros",
    main: 5,
    giver: "datuak",
    pitch: "Tolong antarkan rantang ini ke Tek Ros, dekat Toko Pakaian.",
    reward: 20,
    steps: [{ kind: "talk", npc: "ros", goal: "Antar rantang ke Tek Ros", say: "Rantang dari Pak Datuak? Alhamdulillah, sampai juga.", ask: "Serahkan rantang" }],
  },
  sawah: {
    title: "Menjelajahi Sawah",
    main: 6,
    giver: "wali",
    pitch: "Layang-layang anak-anak putus dan jatuh di persawahan timur. Carikan, lalu beri tahu Mak Tani.",
    reward: 25,
    steps: [
      { kind: "collect", goal: "Cari layang-layang di sawah", what: "layang", items: [free(388, 120), free(430, 160), free(420, 240), free(400, 320)] },
      { kind: "talk", npc: "petani", goal: "Laporkan ke Mak Tani", say: "Dapat semua? Sawah ini sampai ke arah Kubu Parabek, jangan tersesat.", ask: "Sudah, Mak" },
    ],
  },
  jembatan: {
    title: "Jembatan Guranti",
    main: 7,
    giver: "wali",
    pitch: "Pergilah ke selatan, ke jembatan gantung. Berdirilah di tengahnya dan lihat ngarai kampung kita.",
    reward: 25,
    steps: [
      { kind: "reach", goal: "Berdiri di tengah Jembatan Guranti", at: bridgeMiddle, r: 8 },
      { kind: "talk", npc: "wali", goal: "Kembali ke Pak Wali", say: "Sejauh apa pun merantau, pemandangan itu yang dirindukan.", ask: "Betul, Pak" },
    ],
  },
  alek: {
    title: "Alek Nagari",
    main: 8,
    giver: "wali",
    pitch: "Sore ini kampung bersiap untuk alek nagari. Kumpulkan umbul-umbul, lalu kabari Pak Datuak.",
    reward: 40,
    steps: [
      { kind: "collect", goal: "Kumpulkan umbul-umbul", what: "umbul", items: [free(-30, -52), free(30, -40), free(46, 6), free(-44, 18)] },
      {
        kind: "talk",
        npc: "datuak",
        goal: "Kabari Pak Datuak",
        say: "Terima kasih, anakku. Sejauh apa pun kamu merantau, selalu ada jalan untuk pulang ke kampung halaman.",
        ask: "Aku pulang, Datuak",
      },
    ],
  },
  antar: {
    title: "Antar Rantang",
    giver: "datuak",
    pitch: "Ada rantang lagi untuk Tek Ros. Bisa antar?",
    reward: 12,
    steps: [{ kind: "talk", npc: "ros", goal: "Antar rantang ke Tek Ros", say: "Wah, datang lagi. Terima kasih.", ask: "Serahkan rantang" }],
  },
  surat: {
    title: "Surat untuk Buk Guru",
    giver: "wali",
    pitch: "Ada surat dari kantor wali nagari untuk Buk Guru di SD 16.",
    reward: 15,
    steps: [{ kind: "talk", npc: "guru", goal: "Antar surat ke Buk Guru", say: "Surat undangan rapat. Terima kasih sudah mengantarnya.", ask: "Serahkan surat" }],
  },
  ayam: {
    title: "Ayam Hilang",
    giver: "ros",
    pitch: "Ayam jagoku lepas! Terakhir kulihat lari ke arah kolam di timur.",
    reward: 18,
    steps: [
      { kind: "collect", goal: "Cari ayam di dekat kolam", what: "ayam", items: [free(368, 292)] },
      { kind: "talk", npc: "ros", goal: "Bawa ayam ke Tek Ros", say: "Si Jalu! Untung tidak masuk kolam.", ask: "Ini ayamnya" },
    ],
  },
  buku: {
    title: "Buku Tercecer",
    giver: "guru",
    pitch: "Tiga buku pelajaran tercecer di sekitar sekolah dan lapangan. Bisa bantu kumpulkan?",
    reward: 14,
    steps: [
      { kind: "collect", goal: "Kumpulkan buku", what: "buku", items: [free(FIELD.x - 20, FIELD.z - 14), free(FIELD.x + 8, FIELD.z + 2), onRoad(40, -404, 1.5)] },
      { kind: "talk", npc: "guru", goal: "Kembalikan ke Buk Guru", say: "Lengkap. Anak-anak bisa belajar lagi.", ask: "Ini bukunya" },
    ],
  },
  kelapa: {
    title: "Memungut Kelapa",
    giver: "petani",
    pitch: "Kelapa jatuh berserakan di pinggir sawah. Bantu kumpulkan, ada upahnya.",
    reward: 16,
    steps: [
      { kind: "collect", goal: "Pungut kelapa", what: "kelapa", items: [free(352, 130), free(380, 190), free(366, 214), free(392, 260), free(376, 330)] },
      { kind: "talk", npc: "petani", goal: "Antar ke Mak Tani", say: "Rajin sekali. Ini upahmu.", ask: "Ini kelapanya" },
    ],
  },
  bola: {
    title: "Cetak Gol",
    giver: "bola",
    pitch: "Kurang satu penyerang! Giring bolanya masuk gawang.",
    reward: 12,
    steps: [{ kind: "goal", goal: "Giring bola ke salah satu gawang" }],
  },
  sepeda: {
    title: "Keliling Bersepeda",
    giver: "ujang",
    pitch: "Berani keliling naik sepeda? Ke Masjid Tabek Sarojo, turun ke mushala, lalu balik ke lapangan.",
    reward: 30,
    steps: [
      { kind: "reach", goal: "Bersepeda ke Masjid Tabek Sarojo", at: onRoad(SPOTS.tabek[0], SPOTS.tabek[1]), r: 10, ride: true },
      { kind: "reach", goal: "Bersepeda ke mushala", at: onRoad(SPOTS.mushala[0], SPOTS.mushala[1]), r: 10, ride: true },
      { kind: "reach", goal: "Bersepeda kembali ke lapangan", at: free(FIELD.x + 22, FIELD.z + 16), r: 10, ride: true },
    ],
  },
  anjing: {
    title: "Lari dari Anjing",
    giver: "buyung",
    pitch: "Anjing di jalan tenggara galak sekali. Berani lewat dekatnya, lalu lari ke halaman masjid?",
    reward: 15,
    steps: [{ kind: "flee", goal: "Dekati anjing, lalu lari ke halaman masjid" }],
  },
} satisfies Record<string, Mission>;

export type MissionId = keyof typeof TABLE;
export const MISSIONS: Record<MissionId, Mission> = TABLE;
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
export const MAIN = MISSION_IDS.filter((id) => MISSIONS[id].main);

export const SNACKS = [
  { id: "godok", name: "Godok", price: 3 },
  { id: "pisang", name: "Pisang Goreng", price: 4 },
  { id: "es", name: "Es Lilin", price: 2 },
  { id: "kawa", name: "Kawa Daun", price: 5 },
] as const;
export type SnackId = (typeof SNACKS)[number]["id"];

export const WARES = [
  { id: "topi", name: "Topi", price: 20, slot: "hat" },
  { id: "peci", name: "Peci", price: 20, slot: "hat" },
  { id: "destar", name: "Destar", price: 45, slot: "hat" },
  { id: "kaos", name: "Kaos Kampung", price: 30, slot: "outfit" },
  { id: "pramuka", name: "Seragam Pramuka", price: 40, slot: "outfit" },
  { id: "rudi", name: "Baju Adat", price: 60, slot: "outfit" },
] as const;
export type WareId = (typeof WARES)[number]["id"];

export interface Progress {
  coins: number;
  done: MissionId[];
  /** `got`: which things of a collect step are picked up. `chasing`: the dog is after the player. */
  active: { id: MissionId; step: number; got: number[]; chasing?: boolean } | null;
  bag: Partial<Record<SnackId, number>>;
  owned: WareId[];
  worn: { hat?: WareId; outfit?: WareId };
  found: string[];
}

export const NEW_PROGRESS: Progress = { coins: 0, done: [], active: null, bag: {}, owned: [], worn: {}, found: [] };

/** Anything saved by an older version, or damaged, falls back field by field. */
export function restore(saved: unknown): Progress {
  const p = (typeof saved === "object" && saved ? saved : {}) as Partial<Progress>;
  const active = p.active && p.active.id in MISSIONS && p.active.step < MISSIONS[p.active.id].steps.length ? p.active : null;
  return {
    coins: Number.isFinite(p.coins) ? Math.max(0, p.coins!) : 0,
    done: Array.isArray(p.done) ? p.done.filter((id) => id in MISSIONS) : [],
    active: active ? { id: active.id, step: active.step, got: Array.isArray(active.got) ? active.got : [] } : null,
    bag: typeof p.bag === "object" && p.bag ? p.bag : {},
    owned: Array.isArray(p.owned) ? p.owned : [],
    worn: typeof p.worn === "object" && p.worn ? p.worn : {},
    found: Array.isArray(p.found) ? p.found : [],
  };
}

export type Action = `accept:${MissionId}` | `buy:${SnackId}` | `eat:${SnackId}` | `ware:${WareId}` | "next" | "play:kelereng" | "play:parok" | "close";

export interface Dialog {
  name: string;
  text: string;
  options: { label: string; action: Action }[];
}

export const stepOf = (p: Progress): Step | null => (p.active ? MISSIONS[p.active.id].steps[p.active.step] : null);

/** Main story errands open one after another; side errands are always there. */
export function offers(p: Progress, npc: NpcId): MissionId[] {
  return MISSION_IDS.filter((id) => {
    const m = MISSIONS[id];
    if (m.giver !== npc) return false;
    if (!m.main) return true;
    return !p.done.includes(id) && (m.main === 1 || p.done.includes(MAIN[m.main - 2]));
  });
}

/** Whether someone should wear the yellow mark. */
export function wanted(p: Progress, npc: NpcId) {
  if (p.active) {
    const step = stepOf(p);
    return (step?.kind === "talk" && step.npc === npc) || (step?.kind === "buy" && npc === "penjual");
  }
  return offers(p, npc).some((id) => !p.done.includes(id));
}

const bye = (label = "Sampai nanti") => ({ label, action: "close" as const });

export function talk(p: Progress, npc: NpcId): Dialog {
  const name = NPCS[npc].name;
  const step = stepOf(p);
  if (step?.kind === "talk" && step.npc === npc) return { name, text: step.say, options: [{ label: step.ask, action: "next" }] };

  if (npc === "penjual") {
    const free = step?.kind === "buy";
    return {
      name,
      text: free ? "Disuruh Amak jajan? Pilih satu, sudah dibayar." : `Mau beli apa? Koinmu ${p.coins}.`,
      options: [...SNACKS.map((s) => ({ label: free ? s.name : `${s.name} · ${s.price} koin`, action: `buy:${s.id}` as const })), bye("Tidak jadi")],
    };
  }
  if (npc === "penjahit") {
    return {
      name,
      text: `Baju dan tutup kepala baru? Koinmu ${p.coins}.`,
      options: [
        ...WARES.map((w) => ({
          label: p.worn[w.slot] === w.id ? `Lepas ${w.name}` : p.owned.includes(w.id) ? `Pakai ${w.name}` : `${w.name} · ${w.price} koin`,
          action: `ware:${w.id}` as const,
        })),
        bye("Sudah"),
      ],
    };
  }

  const game = npc === "kelereng" ? "kelereng" : npc === "parok" ? "parok" : null;
  if (game) {
    return {
      name,
      text: game === "kelereng" ? "Ayo main kelereng, kurang satu orang!" : "Berani adu Parok-Parok?",
      options: [{ label: "Ayo main!", action: `play:${game}` }, bye("Nanti saja")],
    };
  }

  const open = offers(p, npc);
  if (p.active) return { name, text: open.includes(p.active.id) ? "Sudah paham, kan? Ayo berangkat." : "Selesaikan dulu urusanmu yang sekarang, ya.", options: [bye("Baik")] };
  if (!open.length) return { name, text: "Hari yang cerah. Jangan pulang lewat Magrib, ya.", options: [bye()] };
  const first = MISSIONS[open.find((id) => !p.done.includes(id)) ?? open[0]];
  return {
    name,
    text: first.pitch,
    options: [
      ...open.map((id) => ({
        label: `${MISSIONS[id].main ? "★ " : ""}${MISSIONS[id].title}${p.done.includes(id) ? " (lagi)" : ""} · +${MISSIONS[id].reward}`,
        action: `accept:${id}` as const,
      })),
      bye("Nanti dulu"),
    ],
  };
}

export interface Change {
  progress: Progress;
  /** Shown to the player. */
  note?: string;
  caught?: boolean;
}

/** The current step is done: on to the next, or paid. */
function advance(p: Progress): Change {
  const active = p.active!;
  const m = MISSIONS[active.id];
  if (active.step + 1 < m.steps.length) {
    return { progress: { ...p, active: { id: active.id, step: active.step + 1, got: [] } }, note: m.steps[active.step + 1].goal };
  }
  return {
    progress: { ...p, active: null, coins: p.coins + m.reward, done: p.done.includes(active.id) ? p.done : [...p.done, active.id] },
    note: `${m.title} selesai! +${m.reward} koin`,
  };
}

/** What choosing an answer does. */
export function choose(p: Progress, action: Action): Change {
  const [verb, arg] = action.split(":");
  if (verb === "accept" && !p.active) {
    const id = arg as MissionId;
    return { progress: { ...p, active: { id, step: 0, got: [] } }, note: MISSIONS[id].steps[0].goal };
  }
  if (action === "next" && stepOf(p)?.kind === "talk") return advance(p);
  if (verb === "buy") {
    const snack = SNACKS.find((s) => s.id === arg)!;
    const bag = { ...p.bag, [snack.id]: (p.bag[snack.id] ?? 0) + 1 };
    if (stepOf(p)?.kind === "buy") return advance({ ...p, bag });
    if (p.coins < snack.price) return { progress: p, note: "Koinmu belum cukup." };
    return { progress: { ...p, coins: p.coins - snack.price, bag }, note: `${snack.name} masuk tas.` };
  }
  if (verb === "eat") {
    const snack = SNACKS.find((s) => s.id === arg)!;
    const left = p.bag[snack.id] ?? 0;
    if (!left) return { progress: p };
    return { progress: { ...p, bag: { ...p.bag, [snack.id]: left - 1 } }, note: `Nyam! ${snack.name} enak.` };
  }
  if (verb === "ware") {
    const ware = WARES.find((w) => w.id === arg)!;
    if (p.worn[ware.slot] === ware.id) return { progress: { ...p, worn: { ...p.worn, [ware.slot]: undefined } } };
    const worn = { ...p.worn, [ware.slot]: ware.id };
    if (p.owned.includes(ware.id)) return { progress: { ...p, worn }, note: `${ware.name} dipakai.` };
    if (p.coins < ware.price) return { progress: p, note: "Koinmu belum cukup." };
    return { progress: { ...p, coins: p.coins - ware.price, owned: [...p.owned, ware.id], worn }, note: `${ware.name} baru! Cocok sekali.` };
  }
  return { progress: p };
}

export const CHASE_FROM = 14;
export const CAUGHT_AT = 1.1;
export const PICKUP = 1.8;

/** Out-of-the-way corners; finding one pays once. */
export const SECRETS: readonly { id: string; name: string; at: Point; reward: number }[] = [
  { id: "ngarai", name: "Bibir Ngarai", at: free(-168, 4), reward: 5 },
  { id: "jembatan", name: "Ujung seberang jembatan", at: [BRIDGE[1][0], BRIDGE[1][1]], reward: 10 },
  { id: "kolam", name: "Kolam tersembunyi", at: free(362, 262), reward: 5 },
  { id: "surau", name: "Surau Sawah", at: onRoad(SPOTS.surau[0], SPOTS.surau[1]), reward: 5 },
  { id: "tabek", name: "Masjid Tabek Sarojo", at: onRoad(SPOTS.tabek[0], SPOTS.tabek[1]), reward: 8 },
  { id: "utara", name: "Ujung utara nagari", at: onRoad(100, -722), reward: 8 },
];

const within = (a: Point, b: Point, r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;

/** Everything that happens by simply being somewhere. `dog` is where the dog is now. */
export function tick(p: Progress, player: Point, riding: boolean, dog: Point): Change {
  const secret = SECRETS.find((s) => !p.found.includes(s.id) && within(player, s.at, 7));
  if (secret) return { progress: { ...p, coins: p.coins + secret.reward, found: [...p.found, secret.id] }, note: `Tempat ditemukan: ${secret.name}! +${secret.reward} koin` };
  const step = stepOf(p);
  const active = p.active;
  if (!step || !active) return { progress: p };
  if (step.kind === "reach" && within(player, step.at, step.r) && (!step.ride || riding)) return advance(p);
  if (step.kind === "collect") {
    const hit = step.items.findIndex((at, i) => !active.got.includes(i) && within(player, at, PICKUP));
    if (hit < 0) return { progress: p };
    const got = [...active.got, hit];
    if (got.length === step.items.length) return advance(p);
    return { progress: { ...p, active: { ...active, got } }, note: `${got.length}/${step.items.length}` };
  }
  if (step.kind === "flee") {
    if (!active.chasing) {
      return within(player, dog, CHASE_FROM) ? { progress: { ...p, active: { ...active, chasing: true } }, note: "Guk! Guk! Lari ke halaman masjid!" } : { progress: p };
    }
    if (within(player, SAFE.at, SAFE.radius)) return advance(p);
    if (within(player, dog, CAUGHT_AT)) return { progress: { ...p, active: { ...active, chasing: false } }, note: "Kena kejar! Kamu kaget. Coba lagi.", caught: true };
  }
  return { progress: p };
}

/** The ball crossed a goal line between the posts. */
export function scored(p: Progress): Change {
  return stepOf(p)?.kind === "goal" ? advance(p) : { progress: p, note: "GOL!" };
}

/** Where the current errand points, and what to say about it. */
export function objective(p: Progress): { title: string | null; text: string; at: Point | null } {
  const step = stepOf(p);
  if (!step || !p.active) {
    const next = MAIN.find((id) => !p.done.includes(id));
    if (!next) return { title: null, text: "Cerita utama tamat. Jelajahilah kampungmu.", at: null };
    const giver = MISSIONS[next].giver;
    return { title: null, text: `Temui ${NPCS[giver].name}: ${MISSIONS[next].title}`, at: NPCS[giver].at };
  }
  const { got, chasing } = p.active;
  let at: Point | null;
  if (step.kind === "talk") at = NPCS[step.npc].at;
  else if (step.kind === "reach") at = step.at;
  else if (step.kind === "buy") at = NPCS.penjual.at;
  else if (step.kind === "collect") at = step.items.find((_, i) => !got.includes(i)) ?? null;
  else if (step.kind === "goal") at = [FIELD.x, FIELD.z];
  else at = chasing ? SAFE.at : DOG_HOME;
  const count = step.kind === "collect" ? ` (${got.length}/${step.items.length})` : "";
  return { title: MISSIONS[p.active.id].title, text: (step.kind === "flee" && chasing ? "LARI ke halaman Masjid Rambuti!" : step.goal) + count, at };
}
