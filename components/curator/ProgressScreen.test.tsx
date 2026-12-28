import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProgressScreen } from "./ProgressScreen";
import type { JobStatus, SongJobItem, SongStatus } from "@/types/song";

function makeItem(status: SongStatus, over: Partial<SongJobItem> = {}): SongJobItem {
  return {
    title: "Hype Boy",
    artist: "NewJeans",
    youtubeUrl: "https://yt.example/x",
    thumbnailUrl: "",
    selected: true,
    status,
    ...over,
  };
}

function job(items: SongJobItem[], terminated: boolean): JobStatus {
  return { id: "j1", mode: "url", items, terminated };
}

describe("ProgressScreen", () => {
  it("shows '변환 진행' header while not terminated", () => {
    const j = job([makeItem("downloading")], false);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("변환 진행");
  });

  it("names the folder the files were actually saved to", () => {
    const j = job(
      [
        makeItem("done", { filePath: "C:\\매장음악\\20261128\\Wham! - Last Christmas.mp3" }),
        makeItem("done", { filePath: "C:\\매장음악\\20261128\\Sia - Snowman.mp3" }),
        makeItem("failed"),
      ],
      true,
    );
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByText("mp3 파일은 C:\\매장음악\\20261128 에 저장되었습니다.")).toBeInTheDocument();
    expect(screen.queryByText(/Downloads/)).not.toBeInTheDocument();
  });

  it("lists both folders when a job crosses the day rollover", () => {
    const j = job(
      [
        makeItem("done", { filePath: "C:\\매장음악\\20261128\\a.mp3" }),
        makeItem("done", { filePath: "C:\\매장음악\\20261129\\b.mp3" }),
      ],
      true,
    );
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByText(/20261128, C:\\매장음악\\20261129 에 저장/)).toBeInTheDocument();
  });

  it("shows '변환 완료' header when all items terminal", () => {
    const j = job([makeItem("done")], true);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("변환 완료");
  });

  it("renders exactly one card for a 1-item URL job", () => {
    const j = job([makeItem("downloading")], false);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getAllByTestId("song-progress-card")).toHaveLength(1);
  });

  it("'새 입력으로' button is disabled while in progress", () => {
    const j = job([makeItem("downloading")], false);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByRole("button", { name: /새 입력으로/ })).toBeDisabled();
  });

  it("'새 입력으로' button is enabled once terminated", () => {
    const j = job([makeItem("done")], true);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByRole("button", { name: /새 입력으로/ })).toBeEnabled();
  });

  it("shows '완료 N · 실패 N · 진행 중 N' count while in progress", () => {
    const j = job(
      [makeItem("done"), makeItem("failed"), makeItem("downloading"), makeItem("converting"), makeItem("pending")],
      false,
    );
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByText(/1 완료 · 1 실패 · 3 진행 중/)).toBeInTheDocument();
  });

  it("shows '완료 N · 실패 N' count (no in-progress) once terminated", () => {
    const j = job(
      [makeItem("done"), makeItem("done"), makeItem("failed"), makeItem("done")],
      true,
    );
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByText(/3 완료 · 1 실패/)).toBeInTheDocument();
  });

  it("renders a progress bar reflecting completion ratio", () => {
    const j = job([makeItem("done"), makeItem("done"), makeItem("pending"), makeItem("pending")], false);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByTestId("overall-progress")).toHaveAttribute("data-percent", "50");
  });

  it("progress bar is 100% once every item is terminal (incl. failures)", () => {
    const j = job([makeItem("done"), makeItem("failed")], true);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByTestId("overall-progress")).toHaveAttribute("data-percent", "100");
  });

  it("renders exactly N cards for an N-item playlist", () => {
    const j = job([makeItem("downloading"), makeItem("pending"), makeItem("pending")], false);
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getAllByTestId("song-progress-card")).toHaveLength(3);
  });

  it("shows a failure reason on a failed card", () => {
    const j = job(
      [makeItem("done"), makeItem("failed", { failureReason: "YouTube에서 못 찾음" })],
      true,
    );
    render(<ProgressScreen job={j} onReset={vi.fn()} />);
    expect(screen.getByText(/실패 — YouTube에서 못 찾음/)).toBeInTheDocument();
  });

  describe("retry failed songs", () => {
    const finished = () =>
      job(
        [
          makeItem("done", { title: "With", youtubeUrl: "https://yt/1" }),
          makeItem("failed", { title: "BAD", artist: "ATEEZ", youtubeUrl: "https://yt/2", failureReason: "n challenge" }),
          makeItem("failed", { title: "RUDE!", artist: "Hearts2Hearts", youtubeUrl: "https://yt/3" }),
        ],
        true,
      );

    it("offers 실패한 N곡 다시 받기 and passes only the failed songs", async () => {
      const onRetryFailed = vi.fn();
      render(<ProgressScreen job={finished()} onReset={vi.fn()} onRetryFailed={onRetryFailed} />);
      await userEvent.setup().click(screen.getByRole("button", { name: "실패한 2곡 다시 받기" }));
      expect(onRetryFailed).toHaveBeenCalledWith([
        { title: "BAD", artist: "ATEEZ", youtubeUrl: "https://yt/2", thumbnailUrl: "" },
        { title: "RUDE!", artist: "Hearts2Hearts", youtubeUrl: "https://yt/3", thumbnailUrl: "" },
      ]);
    });

    it("hides the retry button while running or when nothing failed", () => {
      const { rerender } = render(
        <ProgressScreen job={job([makeItem("failed"), makeItem("downloading")], false)} onReset={vi.fn()} onRetryFailed={vi.fn()} />,
      );
      expect(screen.queryByRole("button", { name: /다시 받기/ })).not.toBeInTheDocument();
      rerender(<ProgressScreen job={job([makeItem("done")], true)} onReset={vi.fn()} onRetryFailed={vi.fn()} />);
      expect(screen.queryByRole("button", { name: /다시 받기/ })).not.toBeInTheDocument();
    });
  });
});
