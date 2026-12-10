/** The drawn figure used for the muscle map (no photo). Stored in profiles.avatar. */

export const BUILDS      = ['slim', 'regular', 'broad'] as const;
export const HAIR_STYLES = ['short', 'buzz', 'curly', 'long', 'bald'] as const;
export const SKINS       = ['#F1C9A5', '#E0AC86', '#C68B64', '#A06B47', '#7A4B2F', '#4E2F1E'] as const;
export const HAIR_COLORS = ['#1A1310', '#2B1D14', '#6B4226', '#C9A66B', '#8A8A8A'] as const;

export type Build     = (typeof BUILDS)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];

export type AvatarLook = { build: Build; skin: string; hairStyle: HairStyle; hairColor: string; beard: boolean };

export const DEFAULT_LOOK: AvatarLook = { build: 'regular', skin: '#C68B64', hairStyle: 'short', hairColor: '#2B1D14', beard: true };

/** Reads a stored value safely: anything unknown falls back to the default. */
export function parseLook(raw: unknown): AvatarLook {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    build:     (BUILDS as readonly string[]).includes(r.build as string) ? (r.build as Build) : DEFAULT_LOOK.build,
    skin:      (SKINS as readonly string[]).includes(r.skin as string) ? (r.skin as string) : DEFAULT_LOOK.skin,
    hairStyle: (HAIR_STYLES as readonly string[]).includes(r.hairStyle as string) ? (r.hairStyle as HairStyle) : DEFAULT_LOOK.hairStyle,
    hairColor: (HAIR_COLORS as readonly string[]).includes(r.hairColor as string) ? (r.hairColor as string) : DEFAULT_LOOK.hairColor,
    beard:     typeof r.beard === 'boolean' ? r.beard : DEFAULT_LOOK.beard,
  };
}
