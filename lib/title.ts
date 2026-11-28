/**
 * Words that mark a bracket or "| …" segment as video packaging rather
 * than part of the song name. "(Baby Please Come Home)", "(Live At …)",
 * "(… Cover)" and "(from …)" carry none of them and stay.
 */
const TAG =
  /\b(official|video|audio|lyrics?|mv|m\/v|hd|4k|visuali[sz]er|animation|remaster(ed)?|anniversary)\b|뮤직\s*비디오|가사|공식/i;

/** Pipes as typed and as yt-dlp writes them into Windows filenames (fullwidth). */
const TRAILING_SEGMENT = /\s*[|｜]\s*([^|｜]*)$/;

/**
 * "Mariah Carey - O Holy Night (Official Video)" → "Mariah Carey - O Holy Night".
 * Falls back to the original when nothing would be left.
 */
export function cleanVideoTitle(raw: string): string {
  let s = raw.replace(/[([]([^()[\]]*)[)\]]/g, (m, inner: string) => (TAG.test(inner) ? " " : m));

  // Repeatedly drop trailing "| Official Music Video"-style segments, but keep
  // "► Ariana Grande | Last Christmas" where the pipe separates artist and title.
  for (let m = s.match(TRAILING_SEGMENT); m && TAG.test(m[1]); m = s.match(TRAILING_SEGMENT)) {
    s = s.slice(0, m.index);
  }

  s = s
    .replace(/^[►▶\s]+/, "")
    .replace(/\s+/g, " ")
    .replace(/[\s\-–—|｜.]+$/, "")
    .trim();
  return s || raw.trim();
}
