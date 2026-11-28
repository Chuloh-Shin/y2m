import { describe, expect, it } from "vitest";
import { cleanVideoTitle } from "./title";

describe("cleanVideoTitle", () => {
  it.each([
    ["Mariah Carey - All I Want For Christmas Is You (Official Video)", "Mariah Carey - All I Want For Christmas Is You"],
    ["Sia - Snowman [Official Video]", "Sia - Snowman"],
    ["Michael Bublé - Winter Wonderland (Official Audio) [HD]", "Michael Bublé - Winter Wonderland"],
    ["Shakin' Stevens - Merry Christmas Everyone (Snow is Falling) (Official 4K Video)", "Shakin' Stevens - Merry Christmas Everyone (Snow is Falling)"],
    ["Holly Jolly Christmas - Michael Buble (Lyrics)", "Holly Jolly Christmas - Michael Buble"],
    ["[Official Video] Little Drummer Boy - Pentatonix", "Little Drummer Boy - Pentatonix"],
    ["The Pogues -  Fairytale Of New York (Official Video) [HD]", "The Pogues - Fairytale Of New York"],
    ["Michael Bublé - Let It Snow! (Official Music Video) | 10th Anniversary", "Michael Bublé - Let It Snow!"],
    ["Ed Sheeran - Under the Tree (from “That Christmas”) | Official Music Video", "Ed Sheeran - Under the Tree (from “That Christmas”)"],
    ["Gwen Stefani - You Make It Feel Like Christmas (Official Music Video) ft. Blake Shelton", "Gwen Stefani - You Make It Feel Like Christmas ft. Blake Shelton"],
    ["Wonderful Christmastime (Full Length Version / Remastered 2011)", "Wonderful Christmastime"],
    ["[MV] 아이유 - 홀씨 (뮤직비디오)", "아이유 - 홀씨"],
  ])("%s", (raw, clean) => {
    expect(cleanVideoTitle(raw)).toBe(clean);
  });

  it("keeps brackets that are part of the song name or version", () => {
    for (const t of [
      "Mariah Carey - Christmas (Baby Please Come Home)",
      "Olivia Dean - The Christmas Song (Live At Westminster Abbey)",
      "Pentatonix - White Winter Hymnal (Fleet Foxes Cover)",
      "Sore - Have Yourself A Merry Little Christmas [Cover]",
    ]) {
      expect(cleanVideoTitle(t)).toBe(t);
    }
  });

  it("keeps a pipe that separates artist and title", () => {
    expect(cleanVideoTitle("► Ariana Grande  | Last Christmas")).toBe("Ariana Grande | Last Christmas");
  });

  it("handles the fullwidth pipe yt-dlp writes into Windows filenames", () => {
    expect(cleanVideoTitle("Ed Sheeran - Under the Tree ｜ Official Music Video")).toBe("Ed Sheeran - Under the Tree");
  });

  it("falls back to the original when everything is a tag", () => {
    expect(cleanVideoTitle("(Official Video)")).toBe("(Official Video)");
  });
});
