import { describe, expect, it } from "vitest";
import { buildPlaylistArgs, parsePlaylistOutput, playlistIdFromUrl } from "./playlist";

const LIST = "PLWUXmX2htJ7OzJNLeLuw6_Q-AJDzcJ_R2";

describe("playlistIdFromUrl", () => {
  it("reads list= from a watch URL opened inside a playlist", () => {
    expect(playlistIdFromUrl(`https://www.youtube.com/watch?v=yXQViqx6GMY&list=${LIST}`)).toBe(LIST);
  });

  it("reads list= from a playlist URL", () => {
    expect(playlistIdFromUrl(`https://www.youtube.com/playlist?list=${LIST}`)).toBe(LIST);
    expect(playlistIdFromUrl(`https://music.youtube.com/playlist?list=${LIST}`)).toBe(LIST);
  });

  it("returns null for a single video or a non-YouTube URL", () => {
    expect(playlistIdFromUrl("https://www.youtube.com/watch?v=yXQViqx6GMY")).toBeNull();
    expect(playlistIdFromUrl(`https://example.com/watch?list=${LIST}`)).toBeNull();
    expect(playlistIdFromUrl("not a url")).toBeNull();
  });
});

describe("buildPlaylistArgs", () => {
  it("asks for the first N entries of the playlist as UTF-8", () => {
    const args = buildPlaylistArgs(LIST, 20);
    expect(args).toContain("--flat-playlist");
    expect(args[args.indexOf("--playlist-items") + 1]).toBe("1:20");
    expect(args[args.indexOf("--encoding") + 1]).toBe("utf-8");
    expect(args.at(-1)).toBe(`https://www.youtube.com/playlist?list=${LIST}`);
  });
});

describe("parsePlaylistOutput", () => {
  const TITLE = "한국인이 가장 사랑하는 크리스마스 캐롤 베스트 100곡";
  const out = [
    `yXQViqx6GMY\tMariah Carey - All I Want For Christmas Is You (Official Video)\tMariah Carey\t${TITLE}`,
    `0bhsXykXxfg\tMichael Bublé - It's Beginning to Look a Lot Like Christmas\tMichael Bublé\t${TITLE}`,
    `pWMRDUkjynU\tI Can't Wait for Christmas (feat. Matt Hutchison)\tMatt Crafton - Topic\t${TITLE}`,
    `aaaaaaaaaaa\t[Deleted video]\tNA\t${TITLE}`,
    "",
  ].join("\r\n");

  it("leaves the title empty when yt-dlp prints NA", () => {
    expect(parsePlaylistOutput("yXQViqx6GMY\tA - B\tA\tNA").title).toBe("");
  });

  it("keeps the playlist title and order", () => {
    const { title, songs } = parsePlaylistOutput(out);
    expect(title).toBe(TITLE);
    expect(songs.map((s) => s.youtubeUrl)).toEqual([
      "https://www.youtube.com/watch?v=yXQViqx6GMY",
      "https://www.youtube.com/watch?v=0bhsXykXxfg",
      "https://www.youtube.com/watch?v=pWMRDUkjynU",
    ]);
  });

  it("uses the video title and channel, without the Topic suffix", () => {
    const { songs } = parsePlaylistOutput(out);
    expect(songs[1]).toMatchObject({
      title: "Michael Bublé - It's Beginning to Look a Lot Like Christmas",
      artist: "Michael Bublé",
      thumbnailUrl: "https://i.ytimg.com/vi/0bhsXykXxfg/hqdefault.jpg",
    });
    expect(songs[2].artist).toBe("Matt Crafton");
  });

  it("skips deleted and private videos", () => {
    expect(parsePlaylistOutput(out).songs).toHaveLength(3);
  });
});
