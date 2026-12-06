# Chromatic Succession — COLONISE

Independent BJR implementation of a cyclic cellular automaton. The mathematical
inspiration is `pastafariancode/Rock-Paper-Scissors`, commit
`578b61f3a3d95ad804526034148a88f5e8578f09`; no licence was identified and no
source from that project is incorporated.

- 64 × 36 finite lattice, eight cyclic species and neutral substrate; orthogonal
  neighbours, synchronous generations, coordinate-addressed integer decisions.
- 20 generations per second. Fixed grid and texture independent of DPR, FPS and
  presentation size. Preserve square cells by cropping to fill the viewport.
- Musical interventions are bounded to one colony per four generations (at
  most 13 cells), with no injection during paused or pending-seek playback.
  Quiet recovery changes at most one cell per 20 generations.
- Track progress progressively opens seeded, scattered 3 × 3 micro-habitats
  with cell-level threshold jitter; dominance rules remain unchanged. Early
  injections and quiet recovery prefer isolated empty territory, with eligible
  fallback cells when space is scarce. New instances and seeks deterministically construct a
  chapter-appropriate starting state, with at most 72 silent warm-up steps.
- A continuous realtime instance preserves the grid through presentation
  changes, ordinary resize, pause/resume and music silence. Recording identity
  is supplied by the media surface; explicit seek completion is supplied by
  PlayerState's visual context. Large backward progress discontinuities also
  reset the chapter (including repeats). Genuine recreation is not exact
  restoration. Suspended realtime frames catch up at most five generations.
- Realtime seed is a stable hash of the recording ID. Offline uses the supplied
  export seed. A sequential offline export is deterministic given identical
  seed, frame times, progress and audio samples. A clipped export or scrub
  initializes at its chapter; it does not replay earlier unseen music. A gap
  greater than 0.5 seconds in offline scene time is treated as a discontinuity.
- The simulation uses the last observed audio sample at each fixed step (sample
  and hold). Exact parity is conditional on identical step-aligned inputs;
  realtime and offline feature calibration and FPS-dependent sampling differ.
  Exact parity across independent modes, arbitrary FPS or unknown history is
  not guaranteed.

The display uses one packed RG8 state texture (previous/current species) and a
single presentation shader. The palette uses muted mineral, oceanic and nebular hues with restrained
cell relief; injection pressure and progression remain theme-local defaults; verify on actual music, portrait and landscape,
mobile, lyric compositions, preview scrubbing and final export.
