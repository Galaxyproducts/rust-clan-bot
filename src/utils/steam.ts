/** Steam64 IDs are always 17 digits and start with 7656119. */
const STEAM64_REGEX = /^7656119\d{10}$/;

export function isValidSteamId(id: string): boolean {
  return STEAM64_REGEX.test(id.trim());
}

export function steamIdValidationError(id: string): string | null {
  const trimmed = id.trim();

  if (!trimmed) {
    return "Please enter your Steam64 ID.";
  }

  if (!/^\d+$/.test(trimmed)) {
    return (
      "Your Steam ID should only contain numbers.\n\n" +
      "**How to find it:**\n" +
      "1. Open your Steam profile in a browser\n" +
      "2. Copy the number from the URL, or use [steamid.io](https://steamid.io)\n" +
      "3. Use the **Steam64 ID** (17 digits, starts with `7656119`)"
    );
  }

  if (trimmed.length !== 17) {
    return (
      `Steam64 IDs are exactly **17 digits** — you entered ${trimmed.length}.\n\n` +
      "**Example:** `76561198012345678`\n" +
      "Find yours at [steamid.io](https://steamid.io) — paste your profile URL and copy **steamID64**."
    );
  }

  if (!trimmed.startsWith("7656119")) {
    return (
      "Steam64 IDs always start with `7656119`.\n\n" +
      "You may have copied a different ID type (Steam3, Steam32, etc.). " +
      "Use [steamid.io](https://steamid.io) and copy the **steamID64** value."
    );
  }

  if (!STEAM64_REGEX.test(trimmed)) {
    return "That doesn't look like a valid Steam64 ID. Double-check at [steamid.io](https://steamid.io).";
  }

  return null;
}
