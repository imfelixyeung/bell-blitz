import { formatDuration, formatMs, formatRate } from "@/format";
import { useGame } from "@/game";
import type { CardEvent, DecisionOutcome } from "@/stats";
import { computeSummary, getOutcome } from "@/stats";
import { Button, Sheet } from "@heroui/react";
import { cn } from "@heroui/styles";
import { BarChart3, HistoryIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { SettingsTriggerButton } from "./settings-modal";
import { useFinishAndReviewSession } from "./stats/use-finish-session";

const outcomeMeta: Record<
    DecisionOutcome,
    { label: string; description: string; correct: boolean }
> = {
    hit: { label: "Hit", description: "Bell on a five", correct: true },
    miss: { label: "Miss", description: "Skipped a five", correct: false },
    false_alarm: {
        label: "False bell",
        description: "Bell without a five (false alarm)",
        correct: false,
    },
    correct_rejection: {
        label: "Correct",
        description: "Correct rejection (skipped without a five)",
        correct: true,
    },
};

const Stat = ({ label, value }: { label: string; value: string }) => (
    <div className="flex flex-col gap-0.5">
        <span className="text-xs uppercase tracking-wide text-muted">
            {label}
        </span>
        <span className="font-bold tabular-nums">{value}</span>
    </div>
);

const StatsButton = ({ fullWidth = false }: { fullWidth?: boolean }) => {
    const { openStats } = useGame();
    return (
        <Button
            size="sm"
            variant="secondary"
            fullWidth={fullWidth}
            className="gap-1.5 touch-manipulation"
            onPress={() => openStats("overview")}
        >
            <BarChart3 className="size-3.5" />
            Stats
        </Button>
    );
};

const FinishButton = ({ fullWidth = false }: { fullWidth?: boolean }) => {
    const { history: entries } = useGame();
    const finishAndReview = useFinishAndReviewSession();
    return (
        <span
            className={fullWidth ? "block w-full" : "inline-block"}
            title="Save this session and view its post-session statistics"
        >
            <Button
                size="sm"
                variant="primary"
                fullWidth={fullWidth}
                isDisabled={entries.length === 0}
                className="touch-manipulation"
                onPress={finishAndReview}
            >
                Finish
            </Button>
        </span>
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
                "grid min-h-0 flex-1 grid-cols-[minmax(0,1.45fr)_auto_minmax(0,1fr)] content-start gap-x-2 gap-y-1 overflow-y-auto p-2",
                className,
            )}
        >
            {entries.length === 0 ? (
                <span className="col-span-3 text-sm text-muted">
                    No answers yet
                </span>
            ) : (
                entries.map((entry: CardEvent) => {
                    const outcome = getOutcome(entry);
                    const meta = outcomeMeta[outcome];
                    return (
                        <div
                            key={entry.id}
                            className={cn(
                                "col-span-3 grid animate-in grid-cols-subgrid items-center rounded px-2 py-1 text-xs font-bold uppercase fade-in",
                                meta.correct
                                    ? "bg-success text-success-foreground"
                                    : "bg-danger text-danger-foreground",
                            )}
                            title={`${meta.description} · You pressed ${
                                entry.userPressed ? "Bell" : "Skip"
                            } · ${Math.round(entry.reactionTime)} ms${
                                entry.triggerFruits.length > 0
                                    ? ` · Five: ${entry.triggerFruits.join(", ")}`
                                    : ""
                            }`}
                        >
                            <span className="truncate">{meta.label}</span>
                            <div>
                                <span
                                    className={cn(
                                        "rounded px-1 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                                        entry.validOpportunity
                                            ? "bg-warning text-warning-foreground"
                                            : "bg-black/15",
                                    )}
                                >
                                    {entry.userPressed ? "Bell" : "Skip"}
                                </span>
                            </div>
                            <span className="justify-self-end tabular-nums">
                                {formatDuration(entry.reactionTime)}
                            </span>
                        </div>
                    );
                })
            )}
        </div>
    );
};

const HistoryStats = () => {
    const { history: entries } = useGame();
    const stats = computeSummary(entries);

    return (
        <div className="flex shrink-0 flex-col gap-2 border-t p-3 text-xs">
            <div className="text-xs font-bold uppercase tracking-wide text-muted">
                Current session
            </div>
            <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Hit rate (five)</span>
                    <span className="font-bold tabular-nums">
                        {formatRate(stats.hitRate, stats.validOpportunities)}
                    </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Correct rejection</span>
                    <span className="font-bold tabular-nums">
                        {formatRate(
                            stats.correctRejectionRate,
                            stats.nonOpportunities,
                        )}
                    </span>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2">
                <Stat
                    label="Avg (correct)"
                    value={formatMs(stats.avgReactionTime)}
                />
                <Stat
                    label="Best time"
                    value={formatMs(stats.fastestReactionTime)}
                />
                <Stat label="Correct" value={String(stats.correctCount)} />
                <Stat label="Answers" value={String(stats.totalCards)} />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
                <StatsButton fullWidth />
                <FinishButton fullWidth />
            </div>
        </div>
    );
};

const History = () => (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-surface lg:flex">
        <div className="flex items-center justify-between border-b px-3 py-2 flex-wrap">
            <span className="text-sm font-bold uppercase tracking-wide">
                History
            </span>
            <div className="flex items-center gap-1">
                <StatsButton />
                <SettingsTriggerButton variant="secondary" />
            </div>
        </div>
        <HistoryList />
        <HistoryStats />
    </aside>
);

History.List = HistoryList;
History.Stats = HistoryStats;

export const HistorySheet = () => {
    const { isHistoryOpen, setHistoryOpen } = useGame();

    return (
        <Sheet isOpen={isHistoryOpen} onOpenChange={setHistoryOpen}>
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
                            <div className="flex items-center gap-1">
                                <StatsButton />
                                <SettingsTriggerButton variant="secondary" />
                            </div>
                        </Sheet.Header>
                        <Sheet.Body className="flex min-h-0 flex-col px-2 pb-3">
                            <History.List className="max-h-[45dvh]" />
                            <History.Stats />
                        </Sheet.Body>
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
};

export default History;
