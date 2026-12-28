"use client";

import { useCallback, useEffect, useState } from "react";
import { RiHistoryLine } from "@remixicon/react";
import { toast } from "sonner";
import {
  generateSongList,
  getJobStatus,
  getLatestJob,
  listPlaylist,
  matchSongList,
  startPlaylistConversion,
  startUrlConversion,
} from "@/app/actions";
import { InputScreen } from "@/components/curator/InputScreen";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ListConfirmScreen } from "@/components/curator/ListConfirmScreen";
import { ProgressScreen } from "@/components/curator/ProgressScreen";
import type { JobStatus, Song } from "@/types/song";

type Mode = { kind: "input" } | { kind: "list" } | { kind: "progress"; jobId: string };

const POLL_INTERVAL_MS = 1000;
const DEFAULT_COUNT = 10;

export function CuratorApp() {
  const [mode, setMode] = useState<Mode>({ kind: "input" });

  // Taste-mode input state, preserved across "입력 수정".
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(DEFAULT_COUNT);

  // Pasted-list input state, preserved across "입력 수정".
  const [listText, setListText] = useState("");
  const [matching, setMatching] = useState(false);

  // List-mode state. `source` says which input produced the current list.
  const [songs, setSongs] = useState<Song[]>([]);
  const [requestedCount, setRequestedCount] = useState(0);
  const [suggestedCount, setSuggestedCount] = useState<number | undefined>(undefined);
  const [source, setSource] = useState<"taste" | "paste" | "playlist">("taste");
  const [playlistTitle, setPlaylistTitle] = useState("");
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [listError, setListError] = useState<string | undefined>(undefined);

  // Progress-mode state.
  const [job, setJob] = useState<JobStatus | null>(null);

  // The newest job the server remembers, found on page load. A page reload
  // (or dev-server refresh) loses client state but not the server's job, so
  // a running job is reopened and a finished one is offered as a banner.
  const [lastJob, setLastJob] = useState<JobStatus | null>(null);
  useEffect(() => {
    let cancelled = false;
    void getLatestJob()
      .then((latest) => {
        if (cancelled || !latest) return;
        if (latest.terminated) setLastJob(latest);
        else setMode({ kind: "progress", jobId: latest.id });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (mode.kind !== "progress") {
      setJob(null);
      return;
    }
    const jobId = mode.jobId;
    let cancelled = false;

    async function tick() {
      const status = await getJobStatus(jobId);
      if (cancelled || !status) return;
      setJob(status);
    }

    void tick();
    const id = window.setInterval(tick, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [mode]);

  const handleGenerateList = useCallback(async () => {
    setGenerating(true);
    setListError(undefined);
    try {
      const result = await generateSongList(query, count);
      if (!result.ok) {
        setListError(
          result.reason === "llm-failed"
            ? "LLM 호출이 실패했습니다. 잠시 후 다시 시도해주세요."
            : "취향을 입력해주세요.",
        );
        return;
      }
      if (result.songs.length === 0) {
        setListError("매칭되는 영상을 찾지 못했습니다. 취향을 더 구체적으로 적어보세요.");
        return;
      }
      setSongs(result.songs);
      setRequestedCount(result.requested);
      setSuggestedCount(result.suggested);
      setSource("taste");
      setUnmatched([]);
      setMode({ kind: "list" });
    } finally {
      setGenerating(false);
    }
  }, [query, count]);

  const handleMatchList = useCallback(async () => {
    setMatching(true);
    setListError(undefined);
    try {
      const result = await matchSongList(listText);
      if (!result.ok) {
        setListError("곡 목록을 한 줄에 한 곡씩 입력해주세요.");
        return;
      }
      if (result.songs.length === 0) {
        setListError("목록의 곡을 YouTube에서 하나도 찾지 못했습니다. 가수 이름을 함께 적어보세요.");
        return;
      }
      if (result.truncated > 0) {
        toast.info(`한 번에 최대 ${result.requested}곡까지 받을 수 있어 ${result.truncated}곡은 제외했습니다`);
      }
      setSongs(result.songs);
      setRequestedCount(result.requested);
      setSource("paste");
      setUnmatched(result.unmatched);
      setMode({ kind: "list" });
    } catch {
      setListError("곡 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setMatching(false);
    }
  }, [listText]);

  const handleSubmitUrl = useCallback(async (url: string) => {
    const result = await startUrlConversion(url);
    if (!result.ok) {
      if (result.reason === "busy") {
        toast.error("이미 변환이 진행 중입니다");
      } else {
        toast.error("유효한 YouTube URL이 아닙니다");
      }
      return;
    }
    setMode({ kind: "progress", jobId: result.jobId });
  }, []);

  const handleSubmitPlaylist = useCallback(async (url: string, n: number) => {
    setListError(undefined);
    const result = await listPlaylist(url, n);
    if (!result.ok) {
      toast.error(
        result.reason === "invalid"
          ? "재생목록 URL이 아닙니다"
          : "재생목록을 불러오지 못했습니다. 공개 재생목록인지 확인해주세요.",
      );
      return;
    }
    if (result.songs.length === 0) {
      toast.error("재생목록에 받을 수 있는 영상이 없습니다");
      return;
    }
    setSongs(result.songs);
    // Deleted/private videos are skipped, not "unmatched": only flag a
    // shortfall when the playlist itself is shorter than asked.
    setRequestedCount(result.songs.length);
    setSource("playlist");
    setPlaylistTitle(result.title);
    setUnmatched([]);
    setMode({ kind: "list" });
  }, []);

  const handleEditInput = useCallback(() => {
    setMode({ kind: "input" });
    setListError(undefined);
  }, []);

  const handleStartDownload = useCallback(async (selected: Song[]) => {
    const result = await startPlaylistConversion(selected);
    if (!result.ok) {
      toast.error(
        result.reason === "busy" ? "이미 변환이 진행 중입니다" : "곡 목록이 비어 있습니다",
      );
      return;
    }
    setMode({ kind: "progress", jobId: result.jobId });
  }, []);

  const handleReset = useCallback(() => {
    setMode({ kind: "input" });
    setLastJob(null);
  }, []);

  const handleRetryFailed = useCallback(async (failedSongs: Song[]) => {
    const result = await startPlaylistConversion(failedSongs);
    if (!result.ok) {
      toast.error(result.reason === "busy" ? "이미 변환이 진행 중입니다" : "다시 받을 곡이 없습니다");
      return;
    }
    setMode({ kind: "progress", jobId: result.jobId });
  }, []);

  if (mode.kind === "list") {
    return (
      <ListConfirmScreen
        query={
          source === "paste"
            ? `붙여넣은 목록 ${requestedCount}곡`
            : source === "playlist"
              ? `${playlistTitle || "재생목록"} — 상위 ${songs.length}곡`
              : query
        }
        songs={songs}
        requested={requestedCount}
        suggested={source === "taste" ? suggestedCount : undefined}
        unmatched={source === "paste" ? unmatched : undefined}
        regenerating={generating}
        onStartDownload={handleStartDownload}
        onRegenerate={source === "taste" ? handleGenerateList : undefined}
        onEditInput={handleEditInput}
      />
    );
  }

  if (mode.kind === "progress") {
    if (!job) {
      return (
        <div className="mx-auto max-w-2xl p-6 text-sm text-muted-foreground">
          시작 중…
        </div>
      );
    }
    return <ProgressScreen job={job} onReset={handleReset} onRetryFailed={handleRetryFailed} />;
  }

  const lastDone = lastJob?.items.filter((it) => it.status === "done").length ?? 0;
  const lastFailed = lastJob?.items.filter((it) => it.status === "failed").length ?? 0;

  return (
    <>
      {lastJob && (
        <div className="mx-auto max-w-2xl px-6 pt-6">
          <Alert>
            <RiHistoryLine />
            <AlertTitle>지난 변환 결과</AlertTitle>
            <AlertDescription>
              {lastDone}곡 완료 · {lastFailed}곡 실패
            </AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline" onClick={() => setMode({ kind: "progress", jobId: lastJob.id })}>
                결과 보기
              </Button>
            </AlertAction>
          </Alert>
        </div>
      )}
      <InputScreen
      query={query}
      count={count}
      onQueryChange={setQuery}
      onCountChange={setCount}
      onGenerateList={handleGenerateList}
      onSubmitUrl={handleSubmitUrl}
      onSubmitPlaylist={handleSubmitPlaylist}
      listText={listText}
      onListTextChange={setListText}
      onMatchList={handleMatchList}
      disabled={false}
      generating={generating}
      matching={matching}
      errorMessage={listError}
    />
    </>
  );
}
