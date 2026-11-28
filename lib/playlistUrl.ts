// No Node imports: the input screen uses this in the browser.

/** Most videos one playlist load brings in (top N of the playlist). */
export const MAX_PLAYLIST_ITEMS = 100;

/**
 * The `list=` id of a YouTube URL, or null when it is not a playlist link.
 * A watch URL carrying `list=` (opened from inside a playlist) counts too:
 * the user copied it from the playlist, so they mean the playlist.
 */
export function playlistIdFromUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null;
  const id = u.searchParams.get("list");
  return id && /^[\w-]+$/.test(id) ? id : null;
}
