"use client";

import { RiArrowLeftLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SongProgressCard } from "@/components/curator/SongProgressCard";
import type { JobStatus, Song } from "@/types/song";
import { isTerminal } from "@/types/song";

type Props = {
  job: JobStatus;
  onReset: () => void;
  /** Start a new job with just these failed songs. Omit to hide the button. */
  onRetryFailed?: (songs: Song[]) => void;
};

/** Folder part of a Windows or POSIX path. */
function folderOf(filePath: string): string {
  const i = Math.max(filePath.lastIndexOf("\\"), filePath.lastIndexOf("/"));
  return i > 0 ? filePath.slice(0, i) : filePath;
}

export function ProgressScreen({ job, onReset, onRetryFailed }: Props) {
  const completed = job.items.filter((it) => it.status === "done").length;
  const failed = job.items.filter((it) => it.status === "failed").length;
  const inProgress = job.items.filter((it) => !isTerminal(it.status)).length;
  const total = job.items.length;
  const terminated = job.terminated;
  const percent = total === 0 ? 0 : Math.round(((completed + failed) / total) * 100);
  // Failed songs that still have a video to retry, as plain songs for a new job.
  const retryable: Song[] = job.items
    .filter((it) => it.status === "failed" && it.youtubeUrl)
    .map(({ title, artist, youtubeUrl, thumbnailUrl }) => ({ title, artist, youtubeUrl, thumbnailUrl }));
  // The folder comes from where the server actually copied each file, so it
  // follows DOWNLOAD_DIR and its date rollover (a job crossing it may use two).
  const savedDirs = [
    ...new Set(
      job.items
        .filter((it) => it.status === "done" && it.filePath)
        .map((it) => folderOf(it.filePath!)),
    ),
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="space-y-2">
        <h1 className="text-lg font-bold">{terminated ? "변환 완료" : "변환 진행"}</h1>
        <p className="text-xs text-muted-foreground">
          {terminated
            ? `${completed} 완료 · ${failed} 실패`
            : `${completed} 완료 · ${failed} 실패 · ${inProgress} 진행 중`}
        </p>
        <div data-testid="overall-progress" data-percent={percent}>
          <Progress value={percent} aria-label="전체 진행률" />
        </div>
        {terminated && completed > 0 && (
          <p className="text-xs text-muted-foreground">
            {savedDirs.length > 0
              ? `mp3 파일은 ${savedDirs.join(", ")} 에 저장되었습니다.`
              : "mp3 파일이 저장되었습니다."}
          </p>
        )}
      </header>

      <ul className="space-y-2">
        {job.items.map((item, i) => (
          <SongProgressCard key={`${item.youtubeUrl || "item"}-${i}`} item={item} />
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        {terminated && retryable.length > 0 && onRetryFailed && (
          <Button onClick={() => onRetryFailed(retryable)}>
            <RiRefreshLine data-icon="inline-start" />
            실패한 {retryable.length}곡 다시 받기
          </Button>
        )}
        <Button
          onClick={onReset}
          disabled={!terminated}
          variant={terminated && retryable.length === 0 ? "default" : "outline"}
        >
          <RiArrowLeftLine data-icon="inline-start" />
          새 입력으로
        </Button>
      </div>
    </div>
  );
}
