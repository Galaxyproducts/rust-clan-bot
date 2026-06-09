export function parseHexColor(input: string): number | null {
  const cleaned = input.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  return parseInt(cleaned, 16);
}

export function colorToHex(color: number): string {
  return `#${color.toString(16).padStart(6, "0").toUpperCase()}`;
}
