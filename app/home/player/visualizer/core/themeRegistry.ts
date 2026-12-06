// web/app/home/player/visualizer/core/themeRegistry.ts

import type { Theme, ThemePlaybackContext } from "../types";

export type ThemeFactory = (getPlayback?: () => ThemePlaybackContext) => Theme;

type NebulaMod = typeof import("../themes/nebula");
type LatticeMod = typeof import("../themes/gravitationalLattice");
type OrbitalMod = typeof import("../themes/orbitalScript");
type MhdMod = typeof import("../themes/mhdSilk");
type PressureMod = typeof import("../themes/pressureGlass");
type VeinsMod = typeof import("../themes/reactionVeins");
type Veins2Mod = typeof import("../themes/reactionVeins2");
type FilamentMod = typeof import("../themes/filamentStorm");
type MosaicMod = typeof import("../themes/mosaicDrift");
type MeaningMod = typeof import("../themes/meaningLeak");

type TopographicMod = typeof import("../themes/topographicMemory");
type MagneticMod = typeof import("../themes/magneticParticulate");
type HorizonMod = typeof import("../themes/eventHorizon");
type SignalMod = typeof import("../themes/signalDecay");
type CrystalMod = typeof import("../themes/crystallineGrowth");
type SingularityMod = typeof import("../themes/singularityNursery");
type ReefMod = typeof import("../themes/coralReefWall");
type CathedralMod = typeof import("../themes/temporalCrystalCathedral");
type WormholeMod = typeof import("../themes/wormholeThroat");
type ApparatusMod = typeof import("../themes/apparatus");
type CensoriumMod = typeof import("../themes/censorium");
type LockstepMod = typeof import("../themes/lockstep");

export type ThemeName =
  | "nebula"
  | "gravitational-lattice"
  | "filament-storm"
  | "mosaic-drift"
  | "meaning-leak"
  | "orbital-script"
  | "mhd-silk"
  | "pressure-glass"
  | "reaction-veins"
  | "reaction-veins-2"
  | "topographic-memory"
  | "magnetic-particulate"
  | "event-horizon"
  | "signal-decay"
  | "crystalline-growth"
  | "singularity-nursery"
  | "reef-wall"
  | "crystal-cathedral"
  | "wormhole-throat"
  | "apparatus"
  | "censorium"
  | "lockstep"
  | "chromatic-succession";

const themeCache = new Map<ThemeName, ThemeFactory>();

function normThemeKey(key: string | undefined | null): string {
  return (key ?? "").trim().toLowerCase();
}

export function canonicalThemeName(raw: string | undefined | null): ThemeName {
  const k = normThemeKey(raw);

  switch (k) {
    case "gravitational-lattice":
    case "lattice":
      return "gravitational-lattice";

    case "filament-storm":
    case "filament":
      return "filament-storm";

    case "mosaic-drift":
    case "mosaic":
      return "mosaic-drift";

    case "meaning-leak":
    case "meaning":
      return "meaning-leak";

    case "orbital-script":
    case "orbital":
      return "orbital-script";

    case "mhd-silk":
    case "mhd":
      return "mhd-silk";

    case "pressure-glass":
    case "pressure":
      return "pressure-glass";

    case "reaction-veins-2":
    case "reaction-veins-v2":
    case "veins-2":
    case "veins-v2":
    case "memory-skin":
      return "reaction-veins-2";

    case "reaction-veins":
    case "veins":
      return "reaction-veins";

    case "topographic-memory":
    case "topographic":
    case "topography":
    case "contour":
    case "contours":
      return "topographic-memory";

    case "magnetic-particulate":
    case "magnetic":
    case "particulate":
    case "iron-filings":
      return "magnetic-particulate";

    case "event-horizon":
    case "horizon":
    case "black-hole":
    case "singularity":
      return "event-horizon";

    case "signal-decay":
    case "ghost-trails":
    case "ghost-trail":
    case "decay":
      return "signal-decay";

    case "crystalline-growth":
    case "crystal-growth":
    case "crystalline":
    case "crystal":
    case "crystals":
      return "crystalline-growth";

    case "singularity-nursery":
      return "singularity-nursery";

    case "coral-reef-wall":
    case "reef-wall":
      return "reef-wall";

    case "crystal-cathedral":
    case "cathedral":
      return "crystal-cathedral";

    case "wormhole-throat":
    case "wormhole":
      return "wormhole-throat";

    case "the-apparatus":
    case "apparatus":
      return "apparatus";

    case "censorium":
    case "overprint":
      return "censorium";

    case "lockstep":
    case "phase-lock":
      return "lockstep";

    case "chromatic-succession":
      return "chromatic-succession";

    case "nebula":
    default:
      return "nebula";
  }
}

const THEME_LOADERS: Record<ThemeName, () => Promise<ThemeFactory>> = {
  nebula: async () =>
    ((await import("../themes/nebula")) as NebulaMod).createNebulaTheme,

  "gravitational-lattice": async () =>
    ((await import("../themes/gravitationalLattice")) as LatticeMod)
      .createGravitationalLatticeTheme,

  "filament-storm": async () =>
    ((await import("../themes/filamentStorm")) as FilamentMod)
      .createFilamentStormTheme,

  "mosaic-drift": async () =>
    ((await import("../themes/mosaicDrift")) as MosaicMod)
      .createMosaicDriftTheme,

  "meaning-leak": async () =>
    ((await import("../themes/meaningLeak")) as MeaningMod)
      .createMeaningLeakTheme,

  "orbital-script": async () =>
    ((await import("../themes/orbitalScript")) as OrbitalMod)
      .createOrbitalScriptTheme,

  "mhd-silk": async () =>
    ((await import("../themes/mhdSilk")) as MhdMod).createMHDSilkTheme,

  "pressure-glass": async () =>
    ((await import("../themes/pressureGlass")) as PressureMod)
      .createPressureGlassTheme,

  "reaction-veins": async () =>
    ((await import("../themes/reactionVeins")) as VeinsMod)
      .createReactionVeinsTheme,

  "reaction-veins-2": async () =>
    ((await import("../themes/reactionVeins2")) as Veins2Mod)
      .createReactionVeins2Theme,

  "topographic-memory": async () =>
    ((await import("../themes/topographicMemory")) as TopographicMod)
      .createTopographicMemoryTheme,

  "magnetic-particulate": async () =>
    ((await import("../themes/magneticParticulate")) as MagneticMod)
      .createMagneticParticulateTheme,

  "event-horizon": async () =>
    ((await import("../themes/eventHorizon")) as HorizonMod)
      .createEventHorizonTheme,

  "signal-decay": async () =>
    ((await import("../themes/signalDecay")) as SignalMod)
      .createSignalDecayTheme,

  "crystalline-growth": async () =>
    ((await import("../themes/crystallineGrowth")) as CrystalMod)
      .createCrystallineGrowthTheme,

  "singularity-nursery": async () =>
    ((await import("../themes/singularityNursery")) as SingularityMod)
      .createSingularityNurseryTheme,

  "reef-wall": async () =>
    ((await import("../themes/coralReefWall")) as ReefMod)
      .createCoralReefWallTheme,

  "crystal-cathedral": async () =>
    ((await import("../themes/temporalCrystalCathedral")) as CathedralMod)
      .createTemporalCrystalCathedralTheme,

  "wormhole-throat": async () =>
    ((await import("../themes/wormholeThroat")) as WormholeMod)
      .createWormholeThroatTheme,

  apparatus: async () =>
    ((await import("../themes/apparatus")) as ApparatusMod)
      .createApparatusTheme,

  censorium: async () =>
    ((await import("../themes/censorium")) as CensoriumMod)
      .createCensoriumTheme,

  lockstep: async () =>
    ((await import("../themes/lockstep")) as LockstepMod).createLockstepTheme,

  "chromatic-succession": async () =>
    (await import("../themes/chromaticSuccession"))
      .createChromaticSuccessionTheme,
};

export async function loadThemeFactory(
  themeName: ThemeName,
): Promise<ThemeFactory> {
  const cached = themeCache.get(themeName);
  if (cached) return cached;

  const factory = await THEME_LOADERS[themeName]();
  themeCache.set(themeName, factory);

  return factory;
}

export function clearThemeFactoryCache(themeName?: ThemeName): void {
  if (themeName) {
    themeCache.delete(themeName);
    return;
  }

  themeCache.clear();
}

export function createBlankTheme(): Theme {
  return { name: "blank", init() {}, render() {}, dispose() {} };
}
