// sanity/schemaTypes/album.ts
import { defineType, defineField } from "sanity";

const THEME_OPTIONS = [
  { title: "Nebula", value: "nebula" },
  { title: "Gravitational Lattice", value: "gravitational-lattice" },
  { title: "Orbital Script", value: "orbital-script" },
  { title: "Reaction Veins", value: "reaction-veins" },
  { title: "Pressure Glass", value: "pressure-glass" },
  { title: "MHD Silk", value: "mhd-silk" },
  { title: "Filament Storm", value: "filament-storm" },
  { title: "Mosaic Drift", value: "mosaic-drift" },
  { title: "MeaningLeak", value: "meaning-leak" },
  { title: "Crystalline Growth", value: "crystalline-growth" },
  { title: "Event Horizon", value: "event-horizon" },
  { title: "Magnetic Particulate", value: "magnetic-particulate" },
  { title: "Reaction Veins 2", value: "reaction-veins-2" },
  { title: "Signal Decay", value: "signal-decay" },
  { title: "Topographic Memory", value: "topographic-memory" },
  { title: "Singularity Nursery", value: "singularity-nursery" },
  { title: "Coral Reef Wall", value: "reef-wall" },
  { title: "Temporal Crystal Cathedral", value: "crystal-cathedral" },
  { title: "Wormhole Throat", value: "wormhole-throat" },
  { title: "The Apparatus", value: "apparatus" },
  { title: "Censorium", value: "censorium" },
  { title: "Lockstep", value: "lockstep" },
  { title: "Chromatic Succession", value: "chromatic-succession" },
];

const TIER_OPTIONS = [
  { title: "Friend", value: "friend" },
  { title: "Patron", value: "patron" },
  { title: "Partner", value: "partner" },
] as const;

const STREAMING_PLATFORM_OPTIONS = [
  { title: "Spotify", value: "spotify" },
  { title: "Apple Music", value: "appleMusic" },
  { title: "YouTube Music", value: "youtubeMusic" },
  { title: "Amazon Music", value: "amazonMusic" },
  { title: "Tidal", value: "tidal" },
  { title: "Deezer", value: "deezer" },
  { title: "Bandcamp", value: "bandcamp" },
] as const;

type StreamingPlatform = (typeof STREAMING_PLATFORM_OPTIONS)[number]["value"];

type AlbumDocForVisibility = {
  earlyAccessEnabled?: boolean;
};

export default defineType({
  name: "album",
  title: "Album",
  type: "document",
  fields: [
    defineField({
      name: "catalogueId",
      title: "Catalogue ID",
      type: "string",
      description:
        "Stable canonical ID for this album (label catalogue). Used for entitlements and future variants. Example: AF-ALB-0001",
      validation: (r) =>
        r
          .required()
          .min(3)
          .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{2,}$/)
          .warning("Use a stable ID: letters/numbers plus . _ : -"),
    }),

    defineField({
      name: "title",
      type: "string",
      validation: (r) => r.required(),
    }),
    defineField({ name: "artist", type: "string" }),
    defineField({ name: "year", type: "number" }),

    defineField({
      name: "slug",
      type: "slug",
      options: { source: "title" },
      validation: (r) => r.required(),
    }),

    defineField({
      name: "artwork",
      type: "image",
      options: { hotspot: true },
    }),

    defineField({ name: "description", type: "text" }),

    defineField({
      name: "platformLinks",
      title: "Streaming platform links",
      type: "array",
      description:
        "Outbound links to major streaming platforms for this release. Rendered in neutral monochrome on the website.",
      of: [
        {
          type: "object",
          name: "platformLink",
          title: "Platform link",
          fields: [
            defineField({
              name: "platform",
              title: "Platform",
              type: "string",
              options: {
                list: STREAMING_PLATFORM_OPTIONS as unknown as {
                  title: string;
                  value: string;
                }[],
              },
              validation: (r) => r.required(),
            }),
            defineField({
              name: "url",
              title: "URL",
              type: "url",
              description: "Full https URL to the release on this platform.",
              validation: (r) =>
                r
                  .required()
                  .uri({ scheme: ["https"] })
                  .custom((v) => {
                    if (!v) return true;
                    try {
                      const u = new URL(String(v));
                      if (!u.hostname) return "Invalid URL";
                      return true;
                    } catch {
                      return "Invalid URL";
                    }
                  }),
            }),
          ],
          preview: {
            select: { platform: "platform", url: "url" },
            prepare({
              platform,
              url,
            }: {
              platform?: StreamingPlatform;
              url?: string;
            }) {
              return { title: platform ?? "Platform", subtitle: url ?? "" };
            },
          },
        },
      ],
      validation: (r) =>
        r.custom((arr) => {
          if (!arr) return true;
          const items = arr as Array<{ platform?: string; url?: string }>;
          const plats = items
            .map((x) => x.platform)
            .filter(Boolean) as string[];
          const dup = plats.find((p, i) => plats.indexOf(p) !== i);
          if (dup) return `Duplicate platform: ${dup}`;
          return true;
        }),
    }),

    // ---- Release + access policy (Approach A) ----

    defineField({
      name: "publicPageVisible",
      title: "Public page visible",
      type: "boolean",
      description:
        "If disabled, hide from browse and block direct load (useful for drafts).",
      initialValue: true,
    }),

    defineField({
      name: "releaseAt",
      title: "Public release date/time",
      type: "datetime",
      description:
        "If set in the future, playback is embargoed for the public unless entitlements grant access.",
    }),

    defineField({
      name: "embargoNote",
      title: "Embargo note (UI)",
      type: "text",
      rows: 3,
      description:
        "Optional message shown on embargoed albums explaining why playback is disabled (public users).",
      hidden: ({ document }) => {
        const d = document as { releaseAt?: string } | undefined;
        return !d?.releaseAt;
      },
    }),

    defineField({
      name: "earlyAccessEnabled",
      title: "Enable early access during embargo",
      type: "boolean",
      initialValue: true,
      description:
        "Editorial flag. If enabled and releaseAt is in the future, selected tiers may be granted early access.",
    }),

    defineField({
      name: "earlyAccessTiers",
      title: "Early access tiers",
      type: "array",
      of: [{ type: "string" }],
      options: {
        list: TIER_OPTIONS as unknown as { title: string; value: string }[],
      },
      initialValue: ["patron", "partner"],
      hidden: ({ document }) =>
        !(document as AlbumDocForVisibility | undefined)?.earlyAccessEnabled,
      description:
        "Editorial guidance for which tiers should bypass embargo (entitlements still decide).",
    }),

    defineField({
      name: "minTierToLoad",
      title: "Minimum tier to load album",
      type: "string",
      options: {
        list: [
          { title: "None", value: "" },
          ...(TIER_OPTIONS as unknown as { title: string; value: string }[]),
        ],
      },
      description:
        "If set, the album is locked in Browse and via /api/albums/:slug unless the viewer is at this tier or higher.",
    }),

    // ✅ Album default theme (track can override)
    defineField({
      name: "visualTheme",
      title: "Visualizer Theme (Default)",
      type: "string",
      description:
        "Default visualizer theme for tracks on this album (tracks can override).",
      options: {
        list: THEME_OPTIONS,
        layout: "radio",
      },
      initialValue: "nebula",
    }),

    defineField({
      name: "tracks",
      title: "Tracks",
      type: "array",
      of: [
        {
          type: "object",
          name: "albumTrack",
          title: "Track",
          fields: [
            defineField({
              name: "recordingId",
              title: "Recording ID",
              type: "string",
              description:
                "Globally unique, stable identifier for this recording. Used for lyrics, exegesis, analytics, and internal wiring. E.g. AFR-R-0001",
              validation: (r) =>
                r
                  .required()
                  .min(3)
                  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{2,}$/)
                  .warning("Use a stable ID: letters/numbers plus . _ : -"),
            }),

            defineField({
              name: "displayId",
              title: "Display ID",
              type: "string",
              description:
                "Per-album unique URL identifier for this track. Used in /:slug/:displayId.",
              validation: (r) =>
                r
                  .required()
                  .min(2)
                  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
                  .error(
                    "Use lowercase URL-safe slug format: letters/numbers + hyphens.",
                  ),
            }),

            defineField({
              name: "title",
              type: "string",
              validation: (r) => r.required(),
            }),
            defineField({ name: "artist", type: "string" }),
            defineField({ name: "durationMs", type: "number" }),

            defineField({
              name: "muxPlaybackId",
              type: "string",
              description: "Mux playback ID for HLS streaming.",
              validation: (r) => r.required(),
            }),

            defineField({
              name: "explicit",
              title: "Explicit",
              type: "boolean",
              initialValue: false,
              description:
                "If enabled, the UI can show an Explicit (E) badge next to this track title.",
            }),

            defineField({
              name: "visualTheme",
              title: "Visualizer Theme (Override)",
              type: "string",
              description:
                "Optional override for this track. If empty, album default is used.",
              options: {
                list: [
                  { title: "Use album default", value: "" },
                  ...THEME_OPTIONS,
                ],
              },
            }),
          ],
          preview: {
            select: {
              title: "title",
              subtitle: "muxPlaybackId",
              theme: "visualTheme",
              cat: "catalogueId",
              explicit: "explicit",
            },
            prepare({
              title,
              subtitle,
              theme,
              cat,
              explicit,
            }: {
              title?: string;
              subtitle?: string;
              theme?: string;
              cat?: string;
              explicit?: boolean;
            }) {
              const t =
                typeof theme === "string" && theme.trim().length
                  ? theme.trim()
                  : "album default";
              const cid =
                typeof cat === "string" && cat.trim().length
                  ? cat.trim()
                  : "no catalogueId";
              const e = explicit ? " · E" : "";
              return {
                title,
                subtitle: `${subtitle ?? ""}${subtitle ? " · " : ""}${t} · ${cid}${e}`,
              };
            },
          },
        },
      ],
      validation: (r) => r.min(1),
    }),
  ],
  preview: {
    select: {
      title: "title",
      cat: "catalogueId",
      artist: "artist",
      year: "year",
    },
    prepare({
      title,
      cat,
      artist,
      year,
    }: {
      title?: string;
      cat?: string;
      artist?: string;
      year?: number;
    }) {
      const bits = [
        artist,
        typeof year === "number" ? String(year) : undefined,
        cat,
      ].filter(Boolean);
      return { title: title ?? "Untitled", subtitle: bits.join(" · ") };
    },
  },
});
