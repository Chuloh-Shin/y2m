import { describe, expect, it } from "vitest";
import { mergeCandidates, parseMelonChart, parseSongGenre } from "./melon";

function row(
  rank: number,
  title: string,
  artistsHtml: string,
  cls = "lst50",
  imgStamp?: string,
) {
  const img = imgStamp
    ? `<td><a href="/album/detail.htm?albumId=1"><img src="https://cdnimg.melon.co.kr/cm2/album/images/150/82/293/15082293_${imgStamp}_500.jpg/melon/resize/120/quality/80/optimize"/></a></td>`
    : "";
  return `<tr class="${cls}" id="${cls}" data-song-no="${rank}00">
    <td><div class="wrap t_center"><span class="rank ">${rank}</span><span class="none">위</span></div></td>
    ${img}
    <td><div class="wrap_song_info">
      <div class="ellipsis rank01"><span>
        <a href="javascript:melon.play.playSong('1',1);" title="${title} 재생">${title}</a>
      </span></div><br>
      <div class="ellipsis rank02">
        ${artistsHtml}<span class="checkEllipsis" style="display:none">${artistsHtml}</span>
      </div>
    </div></td>
  </tr>`;
}

const a = (name: string) => `<a href="/artist/detail.htm?artistId=1" title="${name} - 페이지 이동">${name}</a>`;

describe("parseMelonChart", () => {
  it("extracts rank, title and artist from lst50 and lst100 rows", () => {
    const html = `<table>${row(1, "With", a("RESCENE&nbsp;(리센느)"))}${row(51, "Drama", a("aespa"), "lst100")}</table>`;
    expect(parseMelonChart(html)).toEqual([
      { rank: 1, title: "With", artist: "RESCENE (리센느)", songId: "100" },
      { rank: 51, title: "Drama", artist: "aespa", songId: "5100" },
    ]);
  });

  it("joins multiple artists with a comma", () => {
    const html = row(2, "NEON", `${a("A2O")}, ${a("A2O&nbsp;LITE")}`);
    expect(parseMelonChart(html)).toEqual([
      { rank: 2, title: "NEON", artist: "A2O, A2O LITE", songId: "200" },
    ]);
  });

  it("decodes HTML entities in titles", () => {
    const html = row(3, "Rock &amp; Roll It&#39;s Me", a("ILLIT"));
    expect(parseMelonChart(html)[0].title).toBe("Rock & Roll It's Me");
  });

  it("reads the approximate release date from the album art URL", () => {
    const html = row(80, "Whiplash", a("aespa"), "lst100", "20241018093012");
    expect(parseMelonChart(html)[0]).toEqual({
      rank: 80,
      title: "Whiplash",
      artist: "aespa",
      songId: "8000",
      releasedOn: "2024-10-18",
    });
  });

  it("leaves releasedOn undefined when the album art has no timestamp", () => {
    expect(parseMelonChart(row(5, "X", a("Y")))[0].releasedOn).toBeUndefined();
  });

  it("returns [] when the markup has no chart rows", () => {
    expect(parseMelonChart("<html><body>점검 중</body></html>")).toEqual([]);
  });
});

describe("parseSongGenre", () => {
  it("reads the genre from a song detail page", () => {
    const html = `<dl class="list">
							<dt>앨범</dt>
							<dd><a href="javascript:melon.link.goAlbumDetail('15082293');">PULSE</a></dd>
							<dt>발매일</dt>
							<dd>2026.11.03</dd>
							<dt>장르</dt>
							<dd>댄스</dd>
						</dl>`;
    expect(parseSongGenre(html)).toBe("댄스");
  });

  it("decodes entities such as R&amp;B/Soul", () => {
    expect(parseSongGenre("<dt>장르</dt><dd>R&amp;B/Soul</dd>")).toBe("R&B/Soul");
  });

  it("returns undefined when there is no genre field", () => {
    expect(parseSongGenre("<dt>발매일</dt><dd>2026.11.03</dd>")).toBeUndefined();
  });
});

// Genre-list rows (song_listPaging.htm) are a bare <tr> with the song id
// only in goSongDetail(), as captured from Melon on 2026-12-29.
const genreRow = (rank: number, songId: string, title: string, artist: string, stamp?: string) => `<tr>
  <td><div class="wrap t_right"><input type="checkbox" title="${title} 곡 선택" class="input_check "  name="input_check" value="${songId}"></div></td>
  <td><div class="wrap t_center"><span class="rank ">${rank}</span><span class="none">위</span></div></td>
  <td><div class="wrap"><a href="javascript:melon.link.goAlbumDetail('1');" class="image_typeAll">
    <img src="https://cdnimg.melon.co.kr/cm2/album/images/159/55/086/15955086${stamp ? `_${stamp}` : ""}_500.jpg/melon/resize/120"/></a></div></td>
  <td><div class="wrap"><a href="javascript:melon.link.goSongDetail('${songId}');" title="${title} 곡정보" class="btn button_icons type03 song_info"><span class="none">곡정보</span></a></div></td>
  <td><div class="wrap"><div class="wrap_song_info">
    <div class="ellipsis rank01"><span><a href="javascript:melon.play.playSong('1',${songId});" title="${title} 재생">${title}</a></span></div><br>
    <div class="ellipsis rank02">${a(artist)}<span class="checkEllipsis" style="display:none">${a(artist)}</span></div>
  </div></div></td>
</tr>`;

describe("parseMelonChart on a genre list", () => {
  const html = `<table><thead><tr><th>순위</th></tr></thead><tbody>
    ${genreRow(1, "4277838", "연애의 조건 (Love Options)", "베스티")}
    ${genreRow(2, "604427779", "Gravity", "더보이즈 (THE BOYZ)", "20261223173016")}
  </tbody></table>`;

  it("reads bare <tr> rows, skipping the header row", () => {
    expect(parseMelonChart(html)).toEqual([
      { rank: 1, title: "연애의 조건 (Love Options)", artist: "베스티", songId: "4277838" },
      {
        rank: 2,
        title: "Gravity",
        artist: "더보이즈 (THE BOYZ)",
        songId: "604427779",
        releasedOn: "2026-12-23",
      },
    ]);
  });
});

describe("mergeCandidates", () => {
  const chart = [
    { rank: 1, title: "With", artist: "RESCENE", songId: "1" },
    { rank: 7, title: "NEON", artist: "A2O", songId: "2" },
  ];
  const dance = [
    { rank: 1, title: "NEON", artist: "A2O", songId: "2", genre: "댄스" },
    { rank: 2, title: "BAD", artist: "X", songId: "3", genre: "댄스" },
  ];

  it("keeps chart songs first, drops repeats, and renumbers 1..n", () => {
    expect(mergeCandidates(chart, dance).map((e) => [e.rank, e.title])).toEqual([
      [1, "With"],
      [2, "NEON"],
      [3, "BAD"],
    ]);
  });

  it("takes a genre from a later copy of the same song", () => {
    expect(mergeCandidates(chart, dance)[1].genre).toBe("댄스");
  });

  it("matches repeats by title and artist when there is no songId", () => {
    const merged = mergeCandidates(
      [{ rank: 1, title: "With", artist: "RESCENE" }],
      [{ rank: 1, title: "with", artist: "rescene", genre: "댄스" }],
    );
    expect(merged).toHaveLength(1);
  });
});
