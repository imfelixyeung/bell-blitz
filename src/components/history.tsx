import { formatDuration } from "@/format";
import { useGame, type HistoryEntry } from "@/game";
import { Button, Sheet } from "@heroui/react";
import { cn } from "@heroui/styles";
import { HistoryIcon } from "lucide-react";
import { useEffect, useRef } from "react";

const formatAccuracy = (entries: HistoryEntry[]) => {
    if (entries.length === 0) return "—";
    const correct = entries.filter((entry) => entry.correct).length;
    return `${Math.round((correct / entries.length) * 100)}%`;
};

const computeStats = (entries: HistoryEntry[]) => {
    const winning = entries.filter((entry) => entry.winningCombo);
    const nonWinning = entries.filter((entry) => !entry.winningCombo);
    const times = entries.map((entry) => entry.responseTime);

    return {
        winningAccuracy: formatAccuracy(winning),
        nonWinningAccuracy: formatAccuracy(nonWinning),
        average:
            times.length === 0
                ? "—"
                : formatDuration(
                      times.reduce((sum, time) => sum + time, 0) / times.length,
                  ),
        best: times.length === 0 ? "—" : formatDuration(Math.min(...times)),
        correct: entries.filter((entry) => entry.correct).length,
        total: entries.length,
    };
};

const Stat = ({ label, value }: { label: string; value: string }) => (
    <div className="flex flex-col gap-0.5">
        <span className="text-xs uppercase tracking-wide text-muted">
            {label}
        </span>
        <span className="font-bold tabular-nums">{value}</span>
    </div>
);

const ResetButton = () => {
    const { history: entries, resetHistory: onReset } = useGame();
    return (
        <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs uppercase"
            isDisabled={entries.length === 0}
            onPress={onReset}
        >
            Reset
        </Button>
    );
};

const HistoryList = ({ className }: { className?: string }) => {
    const { history: entries } = useGame();
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
    }, [entries.length]);

    return (
        <div
            ref={listRef}
            className={cn(
                "grid min-h-0 flex-1 grid-cols-[1fr_auto_1fr] content-start gap-x-2 gap-y-1 overflow-y-auto p-2",
                className,
            )}
        >
            {entries.length === 0 ? (
                <span className="col-span-3 text-sm text-muted">
                    No answers yet
                </span>
            ) : (
                entries.map((entry, index) => (
                    <div
                        key={index}
                        className={cn(
                            "col-span-3 grid animate-in grid-cols-subgrid items-center rounded px-2 py-1 text-sm font-bold uppercase fade-in",
                            entry.correct
                                ? "bg-success text-success-foreground"
                                : "bg-danger text-danger-foreground",
                        )}
                        title={
                            entry.winningCombo
                                ? "Board had 5 of the same fruit"
                                : "Board had no winning combo"
                        }
                    >
                        <span>{entry.correct ? "Correct" : "Wrong"}</span>
                        <div>
                            <span
                                className={cn(
                                    "rounded px-1 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                                    entry.winningCombo
                                        ? "bg-warning text-warning-foreground"
                                        : "bg-black/15",
                                )}
                            >
                                {entry.winningCombo ? "Win" : "No win"}
                            </span>
                        </div>
                        <span className="justify-self-end tabular-nums">
                            {formatDuration(entry.responseTime)}
                        </span>
                    </div>
                ))
            )}
        </div>
    );
};

const HistoryStats = () => {
    const { history: entries } = useGame();
    const stats = computeStats(entries);

    return (
        <div className="flex shrink-0 flex-col gap-2 border-t p-3">
            <div className="text-xs font-bold uppercase tracking-wide text-muted">
                Accuracy
            </div>
            <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Winning combo</span>
                    <span className="font-bold tabular-nums">
                        {stats.winningAccuracy}
                    </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">No winning combo</span>
                    <span className="font-bold tabular-nums">
                        {stats.nonWinningAccuracy}
                    </span>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2">
                <Stat label="Avg time" value={stats.average} />
                <Stat label="Best time" value={stats.best} />
                <Stat label="Correct" value={String(stats.correct)} />
                <Stat label="Answers" value={String(stats.total)} />
            </div>
        </div>
    );
};

const History = () => (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-surface lg:flex">
        <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-sm font-bold uppercase tracking-wide">
                History
            </span>
            <ResetButton />
        </div>
        <HistoryList />
        <HistoryStats />
    </aside>
);

History.Reset = ResetButton;
History.List = HistoryList;
History.Stats = HistoryStats;

export const HistorySheet = () => (
    <Sheet>
        <Sheet.Trigger>
            <Button
                size="sm"
                variant="ghost"
                className="h-8 gap-1.5 px-2.5 touch-manipulation"
            >
                <HistoryIcon className="size-4" />
                History
            </Button>
        </Sheet.Trigger>
        <Sheet.Backdrop>
            <Sheet.Content className="mx-auto max-w-md">
                <Sheet.Dialog>
                    <Sheet.Handle />
                    <Sheet.CloseTrigger />
                    <Sheet.Header className="flex-row items-center justify-between pr-10">
                        <Sheet.Heading className="text-sm font-bold uppercase tracking-wide">
                            History
                        </Sheet.Heading>
                        <History.Reset />
                    </Sheet.Header>
                    <Sheet.Body className="flex min-h-0 flex-col px-2 pb-3">
                        <History.List />
                        <History.Stats />
                    </Sheet.Body>
                </Sheet.Dialog>
            </Sheet.Content>
        </Sheet.Backdrop>
    </Sheet>
);

export default History;
