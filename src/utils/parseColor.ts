const NAMED_COLORS: Record<string, number> = {
  red: 0xed4245,
  orange: 0xf26522,
  yellow: 0xfee75c,
  green: 0x57f287,
  blue: 0x5865f2,
  purple: 0x9b59b6,
  rust: 0xcd412b,
};

export function parseClanColor(input?: string | null): number | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (NAMED_COLORS[trimmed] !== undefined) return NAMED_COLORS[trimmed];
  const hex = trimmed.replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return parseInt(hex, 16);
}

export const DEFAULT_CLAN_COLOR = 0xcd412b;
