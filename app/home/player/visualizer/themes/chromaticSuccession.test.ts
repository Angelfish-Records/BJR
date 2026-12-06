import {
  canConquer,
  CELL_COUNT,
  ChromaticClock,
  ChromaticGrid,
  GRID_WIDTH,
  GRID_HEIGHT,
  habitatLimit,
  nextCell,
  recordingSeed,
  type ClockFrame,
} from "./chromaticSuccessionSimulation";

function assert(condition: boolean, description: string): void {
  if (!condition) throw new Error(description);
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

const silent = { energy: 0 };
const bass = { energy: 1, rms: 1, bass: 1, mid: 0, treble: 0, centroid: 0.1 };
for (let a = 0; a <= 8; a += 1) {
  for (let d = 0; d <= 8; d += 1) {
    assert(
      canConquer(a, d) === (a !== 0 && (d === 0 || d === (a % 8) + 1)),
      "dominance matrix",
    );
  }
}
const board = new Uint8Array(CELL_COUNT);
const i = GRID_WIDTH + 5;
for (let species = 1; species <= 8; species += 1) {
  board.fill(0);
  board[i] = (species % 8) + 1;
  board[i - 1] = species;
  let wins = 0;
  for (let tick = 1; tick < 200; tick += 1) {
    const result = nextCell(board, i, 7, tick, true);
    assert(result === species || result === board[i], "only legal conversions");
    if (result === species) wins += 1;
  }
  assert(wins > 0, "every species can conquer its successor");
}
board.fill(0);
board[GRID_WIDTH - 1] = 3;
for (let tick = 1; tick < 200; tick += 1) {
  assert(
    nextCell(board, GRID_WIDTH, 1, tick, true) === 0,
    "finite horizontal edge",
  );
  assert(
    nextCell(board, GRID_WIDTH - 2, 1, tick, false) === 0,
    "closed habitat",
  );
}
board.fill(0);
board[i] = 1;
let colonised = false;
for (let tick = 1; tick < 200; tick += 1) {
  colonised ||= nextCell(board, i + 1, 1, tick, true) === 1;
  assert(
    nextCell(board, i + 2, 1, tick, true) === 0,
    "no same-generation cascade",
  );
}
assert(colonised, "neutral colonisation");
for (let index = 0; index < CELL_COUNT; index += 1) board[index] = index % 9;
const forward = new Uint8Array(CELL_COUNT);
const reverse = new Uint8Array(CELL_COUNT);
for (let index = 0; index < CELL_COUNT; index += 1)
  forward[index] = nextCell(board, index, 5, 12, true);
for (let index = CELL_COUNT - 1; index >= 0; index -= 1)
  reverse[index] = nextCell(board, index, 5, 12, true);
assert(equal(forward, reverse), "traversal independence");

const first = new ChromaticGrid();
const second = new ChromaticGrid();
const quiet = new ChromaticGrid();
first.reset(42, 0.2);
second.reset(42, 0.2);
quiet.reset(42, 0.2);
assert(equal(first.current, second.current), "deterministic reset");
let audioDifference = false;
for (let tick = 0; tick < 400; tick += 1) {
  const progress = 0.2 + tick / 500;
  first.step(progress, bass);
  second.step(progress, bass);
  quiet.step(progress, silent);
  assert(
    equal(first.current, second.current),
    "deterministic injection trajectory",
  );
  audioDifference ||= !equal(first.current, quiet.current);
}
assert(audioDifference, "audio changes ecological trajectory");
assert(
  first.current.every((value) => value <= 8),
  "valid species values",
);
// Compare a single injected generation with the identical silent generation.
const a = new ChromaticGrid();
const b = new ChromaticGrid();
a.reset(13, 0.7);
b.reset(13, 0.7);
let injectionSeen = false;
for (let tick = 0; tick < 100; tick += 1) {
  a.current.set(b.current);
  a.step(0.7, bass);
  b.step(0.7, silent);
  const difference = a.current.reduce(
    (sum, value, index) => sum + Number(value !== b.current[index]),
    0,
  );
  // Recovery at a coincident generation can add at most one further cell.
  assert(difference <= 14, "bounded bass colony");
  injectionSeen ||= difference > 0;
}
assert(injectionSeen, "bounded injection observed");

for (const seed of [0, 1, 42, 12345]) {
  const grid = new ChromaticGrid();
  grid.reset(seed, 0.9);
  let changes = 0;
  for (let tick = 1; tick <= 1200; tick += 1) {
    grid.step(0.9, silent);
    if (!equal(grid.previous, grid.current)) changes += 1;
    if (tick % 100 === 0) {
      assert(
        changes > 0,
        "silent ecology must not stay frozen for five seconds",
      );
      changes = 0;
    }
  }
}
assert(
  habitatLimit(0.1) < habitatLimit(0.5) &&
    habitatLimit(0.5) < habitatLimit(0.9),
  "narrative habitat expansion",
);
const population = (progress: number) => {
  const grid = new ChromaticGrid();
  grid.reset(42, progress);
  for (let tick = 0; tick < 200; tick += 1) grid.step(progress, silent);
  return grid.current.reduce((sum, value) => sum + Number(value > 0), 0);
};
assert(
  population(0.1) < population(0.5) && population(0.5) < population(0.9),
  "chapter population distinction",
);

// Early treble interventions should found new colonies across the map, not
// merely paint the margins of the original settlements. Compare every birth
// with the previous generation; exclude births within two cells of old life.
const treble = { energy: 1, rms: 1, bass: 0, mid: 0, treble: 1, centroid: 0.7 };
for (const seed of [0, 1, 42, 12345]) {
  const grid = new ChromaticGrid();
  grid.reset(seed, 0);
  let isolatedBirths = 0;
  const regions = new Set<number>();
  for (let tick = 1; tick <= 200; tick += 1) {
    grid.step(tick / 2000, treble);
    for (let index = 0; index < CELL_COUNT; index += 1) {
      if (!grid.current[index] || grid.previous[index]) continue;
      const x = index % GRID_WIDTH;
      const y = Math.floor(index / GRID_WIDTH);
      let isolated = true;
      for (let dy = -2; dy <= 2 && isolated; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (
            nx >= 0 &&
            nx < GRID_WIDTH &&
            ny >= 0 &&
            ny < GRID_HEIGHT &&
            grid.previous[ny * GRID_WIDTH + nx]
          ) {
            isolated = false;
            break;
          }
        }
      }
      if (isolated) {
        isolatedBirths += 1;
        regions.add(Math.floor(x / 8) + 8 * Math.floor(y / 6));
      }
    }
  }
  assert(
    isolatedBirths >= 20 && regions.size >= 16,
    "early nucleation must scatter across the lattice",
  );
  console.log(
    `PASS_SCATTERED_NUCLEATION seed=${seed} births=${isolatedBirths} regions=${regions.size}`,
  );
}

const frame = (
  time: number,
  overrides: Partial<ClockFrame> = {},
): ClockFrame => ({
  time,
  progress: 0.5,
  seed: 42,
  identity: "recording-a",
  seekVersion: 0,
  seeking: false,
  audio: bass,
  injectAudio: true,
  offline: false,
  ...overrides,
});
const run = (fps: number) => {
  const clock = new ChromaticClock();
  for (let index = 0; index <= fps * 5; index += 1)
    clock.advance(frame(index / fps));
  return clock;
};
const at24 = run(24);
const at60 = run(60);
assert(
  at24.grid.generation === at60.grid.generation &&
    equal(at24.grid.current, at60.grid.current),
  "fixed-step constant-input FPS parity",
);
const before = at60.grid.generation;
at60.advance(frame(5));
assert(at60.grid.generation === before, "duplicate render does not step");
at60.advance(frame(5.05, { seeking: true, seekVersion: 1 }));
assert(at60.grid.generation === before, "pending seek freezes simulation");
at60.advance(frame(5.1, { progress: 0.2, seekVersion: 1 }));
const reconstructed = new ChromaticClock();
reconstructed.advance(frame(0, { progress: 0.2, seekVersion: 1 }));
assert(
  equal(at60.grid.current, reconstructed.grid.current),
  "seek recomposes chapter deterministically",
);
at60.advance(
  frame(5.15, {
    identity: "recording-b",
    seed: recordingSeed("recording-b"),
    progress: 0,
  }),
);
assert(at60.grid.generation === 0, "new recording resets");
const checkpoint = at60.grid.generation;
at60.advance(
  frame(1000, {
    identity: "recording-b",
    seed: recordingSeed("recording-b"),
    progress: 0,
  }),
);
assert(at60.grid.generation - checkpoint <= 5, "bounded realtime catch-up");
const offline = new ChromaticClock();
offline.advance(frame(120, { offline: true, progress: 0.8 }));
const offlineFresh = new ChromaticClock();
offlineFresh.advance(frame(120, { offline: true, progress: 0.8 }));
assert(
  equal(offline.grid.current, offlineFresh.grid.current),
  "deterministic excerpt initialization",
);
console.log(
  "PASS_CHROMATIC_SIMULATION: dominance, finite topology, synchronous cells, deterministic injections, silent activity, chapter distinction, clock, seek, identity, excerpt",
);
