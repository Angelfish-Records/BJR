import type { AudioFeatures } from "../types";

export const GRID_WIDTH = 64;
export const GRID_HEIGHT = 36;
export const CELL_COUNT = GRID_WIDTH * GRID_HEIGHT;
export const STEP_SECONDS = 1 / 20;

const SILENCE: AudioFeatures = { energy: 0 };

export function unit(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 0;
}

// Stateless integer mixing: a decision belongs to a cell and generation,
// never to the order in which the caller visits cells.
export function hash(seed: number, a: number, b: number): number {
  let x = (seed ^ Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca77)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function recordingSeed(id: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    value = Math.imul(value ^ id.charCodeAt(i), 0x01000193);
  }
  return value >>> 0;
}

export function canConquer(attacker: number, defender: number): boolean {
  return (
    attacker >= 1 &&
    attacker <= 8 &&
    (defender === 0 || defender === (attacker % 8) + 1)
  );
}

export function nextCell(
  previous: Uint8Array,
  index: number,
  seed: number,
  generation: number,
  accessible: boolean,
): number {
  const defender = previous[index];
  if (!accessible) return defender;
  const x = index % GRID_WIDTH;
  const y = Math.floor(index / GRID_WIDTH);
  const left = x > 0 ? previous[index - 1] : 0;
  const right = x + 1 < GRID_WIDTH ? previous[index + 1] : 0;
  const up = y > 0 ? previous[index - GRID_WIDTH] : 0;
  const down = y + 1 < GRID_HEIGHT ? previous[index + GRID_WIDTH] : 0;
  const l = canConquer(left, defender) ? left : 0;
  const r = canConquer(right, defender) ? right : 0;
  const u = canConquer(up, defender) ? up : 0;
  const d = canConquer(down, defender) ? down : 0;
  const count = Number(l > 0) + Number(r > 0) + Number(u > 0) + Number(d > 0);
  if (count === 0) return defender;
  // A boundary advances probabilistically, but the probability is fixed and
  // every draw is reproducible. Multiple attacking neighbours add pressure.
  const chance = defender === 0 ? 0.22 : 0.34;
  if (
    hash(seed, generation, index * 2) / 4294967296 >=
    1 - (1 - chance) ** count
  )
    return defender;
  let choice = hash(seed, generation, index * 2 + 1) % count;
  if (l && choice-- === 0) return l;
  if (r && choice-- === 0) return r;
  if (u && choice-- === 0) return u;
  return d;
}

// Seeded micro-habitats open across the whole lattice, rather than expanding
// outwards from a handful of founding centres. The small correlated patches
// give local competition room to develop without a large radial silhouette.
function makeHabitat(seed: number): Uint16Array {
  const thresholds = new Uint16Array(CELL_COUNT);
  const patchWidth = Math.ceil(GRID_WIDTH / 3);
  for (let i = 0; i < CELL_COUNT; i += 1) {
    const x = i % GRID_WIDTH;
    const y = Math.floor(i / GRID_WIDTH);
    const patch = Math.floor(y / 3) * patchWidth + Math.floor(x / 3);
    const base = hash(seed, patch, 811) % 1001;
    const jitter = (hash(seed, i, 812) % 81) - 40;
    thresholds[i] = Math.max(0, Math.min(1000, base + jitter));
  }
  return thresholds;
}

export function habitatLimit(progress: number): number {
  const p = unit(progress);
  return Math.floor(70 + 930 * (1 - (1 - p) ** 2.2));
}

export class ChromaticGrid {
  previous = new Uint8Array(CELL_COUNT);
  current = new Uint8Array(CELL_COUNT);
  generation = 0;
  private habitat = new Uint16Array(CELL_COUNT);
  private seed = 0;
  private quietSteps = 0;
  private readonly counts = new Uint16Array(9);

  private chooseCell(
    limit: number,
    salt: number,
    emptyOnly = false,
    scattered = false,
  ): number {
    const start = hash(this.seed, this.generation, salt) % CELL_COUNT;
    // 235 is coprime to 2304: visit every cell once in a spatially dispersed
    // order. Prefer isolated empty substrate, with an ordinary eligible cell
    // as fallback when open territory is scarce.
    let fallback = -1;
    for (let offset = 0; offset < CELL_COUNT; offset += 1) {
      const index = (start + offset * 235) % CELL_COUNT;
      if (
        this.habitat[index] > limit ||
        (emptyOnly && this.current[index] !== 0)
      )
        continue;
      if (!scattered) return index;
      if (
        fallback < 0 ||
        (this.current[fallback] !== 0 && this.current[index] === 0)
      )
        fallback = index;
      if (this.current[index] !== 0) continue;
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
            this.current[ny * GRID_WIDTH + nx] !== 0
          ) {
            isolated = false;
            break;
          }
        }
      }
      if (isolated) return index;
    }
    return fallback;
  }

  reset(seed: number, progress: number): void {
    this.seed = seed >>> 0;
    this.generation = 0;
    this.quietSteps = 0;
    this.habitat.set(makeHabitat(this.seed));
    this.current.fill(0);
    this.previous.fill(0);
    const limit = habitatLimit(progress);
    for (let species = 1; species <= 8; species += 1) {
      const index = this.chooseCell(limit, 100 + species, true, true);
      if (index >= 0) this.current[index] = species;
    }
    // A recreated/scrubbed scene is a deterministic chapter approximation,
    // not a replay of musical events the renderer did not observe.
    const warmup = Math.floor(unit(progress) * 72);
    for (let i = 0; i < warmup; i += 1) this.step(progress, SILENCE);
    this.previous.set(this.current);
  }

  private inject(limit: number, audio: AudioFeatures): void {
    if (this.generation % 4 !== 0) return;
    const pressure = Math.max(unit(audio.rms), unit(audio.energy));
    if (pressure < 0.035) return;
    if (
      hash(this.seed, this.generation, 901) / 4294967296 >
      Math.min(0.8, pressure * 1.3)
    )
      return;
    const bass = unit(audio.bass);
    const mid = unit(audio.mid);
    const treble = unit(audio.treble);
    const total = bass + mid + treble;
    if (total <= 0.001) return;
    const selector =
      (hash(this.seed, this.generation, 902) / 4294967296) * total;
    const band = selector < bass ? 0 : selector < bass + mid ? 1 : 2;
    const radius = band === 0 ? 2 : band === 1 ? 1 : 0;
    const first = band === 0 ? 1 : band === 1 ? 3 : 6;
    const count = 3;
    const centroid = unit(audio.centroid);
    const variant = Math.min(
      count - 1,
      Math.floor(
        (centroid * 0.45 +
          (hash(this.seed, this.generation, 903) / 4294967296) * 0.55) *
          count,
      ),
    );
    const species = first + variant;
    const centre = this.chooseCell(
      limit,
      904,
      false,
      limit < habitatLimit(0.35),
    );
    if (centre < 0) return;
    const cx = centre % GRID_WIDTH;
    const cy = Math.floor(centre / GRID_WIDTH);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (
          x < 0 ||
          x >= GRID_WIDTH ||
          y < 0 ||
          y >= GRID_HEIGHT ||
          dx * dx + dy * dy > radius * radius
        )
          continue;
        const index = y * GRID_WIDTH + x;
        if (this.habitat[index] <= limit) this.current[index] = species;
      }
    }
  }

  private recover(limit: number): void {
    if (this.generation % 20 !== 0) return;
    this.counts.fill(0);
    for (const cell of this.current) this.counts[cell] += 1;
    const start = hash(this.seed, this.generation, 1001) % 8;
    let missing = 0;
    for (let i = 0; i < 8; i += 1) {
      const species = ((start + i) % 8) + 1;
      if (this.counts[species] === 0) {
        missing = species;
        break;
      }
    }
    if (!missing && this.quietSteps < 20) return;
    const index = this.chooseCell(
      limit,
      1002,
      false,
      limit < habitatLimit(0.35),
    );
    if (index < 0) return;
    const resident = this.current[index];
    this.current[index] =
      missing || (resident > 0 ? ((resident + 6) % 8) + 1 : start + 1);
    this.quietSteps = 0;
  }

  step(progress: number, audio: AudioFeatures): void {
    const limit = habitatLimit(progress);
    this.generation += 1;
    let changed = 0;
    for (let i = 0; i < CELL_COUNT; i += 1) {
      const next = nextCell(
        this.current,
        i,
        this.seed,
        this.generation,
        this.habitat[i] <= limit,
      );
      this.previous[i] = next;
      if (next !== this.current[i]) changed += 1;
    }
    const old = this.current;
    this.current = this.previous;
    this.previous = old;
    this.quietSteps = changed > 0 ? 0 : this.quietSteps + 1;
    this.inject(limit, audio);
    this.recover(limit);
  }
}

export type ClockFrame = {
  time: number;
  progress: number;
  seed: number;
  identity: string;
  seekVersion: number;
  seeking: boolean;
  audio: AudioFeatures;
  injectAudio: boolean;
  offline: boolean;
};

export class ChromaticClock {
  readonly grid = new ChromaticGrid();
  private last: ClockFrame | null = null;
  private remainder = 0;
  revision = 0;
  interpolation = 1;

  advance(frame: ClockFrame): void {
    if (!Number.isFinite(frame.time)) return;
    // Wait for the authoritative seek completion/progress update.
    if (frame.seeking) return;
    const last = this.last;
    const delta = last ? frame.time - last.time : 0;
    const progressDelta = last ? frame.progress - last.progress : 0;
    const discontinuity =
      !last ||
      frame.identity !== last.identity ||
      frame.seed !== last.seed ||
      frame.seekVersion !== last.seekVersion ||
      delta < -0.000001 ||
      progressDelta < -0.004 ||
      (frame.offline && delta > 0.5) ||
      (!frame.offline && progressDelta > 0.035);
    if (discontinuity) {
      this.grid.reset(frame.seed, frame.progress);
      this.remainder = 0;
      this.interpolation = 1;
      this.revision += 1;
    } else if (delta > 0) {
      // A suspended tab must not cause an unbounded burst of generations.
      // Resume from the retained ecosystem without fabricating missing audio.
      const elapsed = Math.min(delta, frame.offline ? 0.5 : 0.25);
      this.remainder += elapsed;
      const steps = Math.floor((this.remainder + 1e-9) / STEP_SECONDS);
      for (let i = 0; i < steps; i += 1) {
        const fraction = unit(
          (elapsed - this.remainder + (i + 1) * STEP_SECONDS) / elapsed,
        );
        const progress = last.progress + progressDelta * fraction;
        this.grid.step(
          progress,
          frame.injectAudio && last.injectAudio ? last.audio : SILENCE,
        );
      }
      this.remainder = Math.max(0, this.remainder - steps * STEP_SECONDS);
      if (steps > 0) this.revision += 1;
      this.interpolation = unit(this.remainder / STEP_SECONDS);
    }
    // Realtime audioSurface mutates its feature object; snapshot the values.
    this.last = { ...frame, audio: { ...frame.audio } };
  }
}
