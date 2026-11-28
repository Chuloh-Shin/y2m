import { spawn } from "node:child_process";
import type { Song } from "@/types/song";

import { MAX_PLAYLIST_ITEMS } from "./playlistUrl";
import { cleanVideoTitle } from "./title";

export { MAX_PLAYLIST_ITEMS, playlistIdFromUrl } from "./playlistUrl";

const YT_DLP = process.env.YT_DLP_PATH || "yt-dlp";

/**
 * One line per video, tab-separated, so titles with "|" or "-" stay intact.
 * The playlist title rides on every line: with --flat-playlist a separate
 * "playlist:" print comes out as "NA".
 */
const PRINT_FORMAT = "%(id)s\t%(title)s\t%(channel)s\t%(playlist_title)s";

export function buildPlaylistArgs(listId: string, count: number): string[] {
  return [
    // Windows consoles default to cp949, which drops characters like "é".
    "--encoding",
    "utf-8",
    "--flat-playlist",
    "--playlist-items",
    `1:${count}`,
    "--print",
    PRINT_FORMAT,
    `https://www.youtube.com/playlist?list=${listId}`,
  ];
}

export type PlaylistResult = { title: string; songs: Song[] };

const UNAVAILABLE = /^\[(deleted|private) video\]$/i;

/** Parse `buildPlaylistArgs` output. Unavailable videos are skipped. */
export function parsePlaylistOutput(stdout: string): PlaylistResult {
  let title = "";
  const songs: Song[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [id, videoTitle, channel, listTitle] = line.split("\t");
    if (videoTitle === undefined) continue;
    if (!title && listTitle && listTitle.trim() !== "NA") title = listTitle.trim();
    if (!/^[\w-]{11}$/.test(id) || UNAVAILABLE.test(videoTitle.trim())) continue;
    songs.push({
      title: cleanVideoTitle(videoTitle),
      artist: cleanChannel(channel ?? ""),
      youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
  }
  return { title, songs };
}

/** "Matt Crafton - Topic" → "Matt Crafton"; yt-dlp prints "NA" when unknown. */
function cleanChannel(channel: string): string {
  const c = channel.trim();
  if (c === "NA") return "";
  return c.replace(/\s+-\s+Topic$/, "");
}

/** The first `count` videos of a playlist, in playlist order. */
export function fetchPlaylist(listId: string, count: number): Promise<PlaylistResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(YT_DLP, buildPlaylistArgs(listId, count), { windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (c: Buffer) => (stdout += c.toString("utf8")));
    child.stderr.on("data", (c: Buffer) => (stderr += c.toString("utf8")));
    child.on("error", (err) => reject(new Error(`Failed to spawn yt-dlp: ${err.message}`)));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`yt-dlp exited ${code}: ${stderr.slice(0, 300)}`));
        return;
      }
      resolve(parsePlaylistOutput(stdout));
    });
  });
}
