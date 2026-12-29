import { formatMs, formatPercent, formatRate } from "@/format";
import { useGame } from "@/game";
import {
    analyzeTraining,
    computePersonalBests,
    computeScoreBreakdown,
    computeSummary,
    type ScopedStatsData,
} from "@/stats";
import { Button } from "@heroui/react";
import {
    Crosshair,
    Gauge,
    Sparkles,
    Target,
    Timer,
    TriangleAlert,
} from "lucide-react";
import { useMemo } from "react";
import {
    EmptyState,
    OptimiseBanner,
    RateBar,
    ScopeSelector,
    SectionCard,
} from "./shared";
import { useFinishAndReviewSession } from "./use-finish-session";

const HeroMetricCard = ({
    label,
    value,
    subtext,
    footer,
    icon: Icon,
    children,
}: {
    label: string;
    value: string;
    subtext?: string;
    footer?: string;
    icon: typeof Timer;
    children?: React.ReactNode;
}) => (
    <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-surface sm:p-5">
        <div>
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                    {label}
                </span>
                <Icon className="size-4 shrink-0 text-muted" />
            </div>
            <div className="mt-2 text-3xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-4xl">
                {value}
            </div>
            {subtext && (
                <p className="mt-1.5 text-xs font-medium text-muted tabular-nums">
                    {subtext}
                </p>
            )}
            {children}
        </div>
        {footer && (
            <p className="mt-3 border-t border-border pt-2.5 text-xs text-muted">
                {footer}
            </p>
        )}
    </div>
);

const DetailTile = ({
    label,
    value,
    subtext,
}: {
    label: string;
    value: string;
    subtext?: string;
}) => (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            {label}
        </div>
        <div className="mt-1 text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {value}
        </div>
        {subtext && (
            <div className="mt-0.5 text-xs text-muted tabular-nums">
                {subtext}
            </div>
        )}
    </div>
);

export const OverviewTab = ({ data }: { data: ScopedStatsData }) => {
    const { sessions, history, closeStats, setStatsTab } = useGame();
    const finishAndReview = useFinishAndReviewSession();

    const { summary } = data;
    const pbSources = useMemo(
        () =>
            sessions.map((s) => ({
                number: s.number,
                startedAt: s.startedAt,
                summary: s.summary,
            })),
        [sessions],
    );
    const pb = useMemo(() => computePersonalBests(pbSources), [pbSources]);

    const liveSummary = useMemo(() => computeSummary(history), [history]);
    const allTimeFastestSingle = useMemo(() => {
        const values = [
            pb.fastestSingleReaction?.value ?? null,
            liveSummary.fastestReactionTime,
        ].filter((v): v is number => v !== null);
        return values.length > 0 ? Math.min(...values) : null;
    }, [pb.fastestSingleReaction, liveSummary.fastestReactionTime]);

    const scoreBreakdown = useMemo(
        () => computeScoreBreakdown(summary),
        [summary],
    );
    const training = useMemo(() => analyzeTraining(data.events), [data.events]);

    const sdText =
        summary.stdDevReactionTime !== null
            ? `±${Math.round(summary.stdDevReactionTime)} ms`
            : "—";

    return (
        <div className="flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-surface">
                <ScopeSelector />
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    {data.isLive && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-success-soft-foreground">
                            <span className="size-1.5 rounded-full bg-success" />
                            Live
                        </span>
                    )}
                    <span className="font-medium">{data.sublabel}</span>
                </div>
            </div>

            {data.missingEventLogs > 0 && (
                <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-xs text-warning-soft-foreground">
                    Detailed event logs are retained for the most recent 25
                    sessions. Headline totals above include all{" "}
                    {data.sessionCount} sessions; breakdowns and coaching tips
                    use the {data.sessionCount - data.missingEventLogs} sessions
                    with raw event logs.
                </p>
            )}

            {summary.totalCards === 0 ? (
                <EmptyState
                    icon={Timer}
                    title={
                        data.isLive
                            ? "No answers in this scope yet"
                            : "No completed sessions yet"
                    }
                    description={
                        data.isLive
                            ? "Deal cards and answer with Bell or Skip. Your live reaction times, hit rate, false alarms, and misses will appear here immediately."
                            : "Complete a session and press Finish to save it. You can also pick a completed session from the menu above."
                    }
                    actionLabel={
                        data.isLive
                            ? "Back to game"
                            : history.length > 0
                              ? "Finish current session"
                              : "Back to game"
                    }
                    onAction={() => {
                        if (!data.isLive && history.length > 0) {
                            finishAndReview();
                        } else {
                            closeStats();
                        }
                    }}
                />
            ) : (
                <>
                    {/* Primary four metrics */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <HeroMetricCard
                            label="Avg reaction time"
                            value={formatMs(summary.avgReactionTime)}
                            subtext={`Median ${formatMs(
                                summary.medianReactionTime,
                            )} · SD ${sdText}`}
                            footer={`Across ${
                                summary.correctCount
                            } correct decisions (hits + correct rejections)`}
                            icon={Timer}
                        />
                        <HeroMetricCard
                            label="Hit rate"
                            value={formatRate(
                                summary.hitRate,
                                summary.validOpportunities,
                            )}
                            subtext={`${summary.hits} of ${
                                summary.validOpportunities
                            } valid bell opportunities`}
                            icon={Target}
                        >
                            <div className="mt-2.5">
                                <RateBar
                                    value={summary.hitRate}
                                    barClassName="bg-success"
                                />
                            </div>
                        </HeroMetricCard>
                        <HeroMetricCard
                            label="False alarms"
                            value={String(summary.falseAlarms)}
                            subtext={`False alarm rate: ${formatRate(
                                summary.falseAlarmRate,
                                summary.nonOpportunities,
                            )}`}
                            footer={`${summary.correctRejections} correct rejections on ${summary.nonOpportunities} non-five boards`}
                            icon={TriangleAlert}
                        />
                        <HeroMetricCard
                            label="Missed opportunities"
                            value={String(summary.misses)}
                            subtext={`Miss rate: ${formatRate(
                                summary.missRate,
                                summary.validOpportunities,
                            )}`}
                            footer={`${summary.validOpportunities} boards had a fruit totalling five`}
                            icon={Crosshair}
                        />
                    </div>

                    {/* Supporting session details + personal best */}
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                        <DetailTile
                            label="Total cards played"
                            value={String(summary.totalCards)}
                            subtext={`${summary.correctCount} correct · ${
                                summary.totalCards - summary.correctCount
                            } incorrect`}
                        />
                        <DetailTile
                            label="Valid bell opportunities"
                            value={String(summary.validOpportunities)}
                            subtext={`${summary.nonOpportunities} non-five boards`}
                        />
                        <DetailTile
                            label="Correct rejections"
                            value={String(summary.correctRejections)}
                            subtext={`CR rate ${formatRate(
                                summary.correctRejectionRate,
                                summary.nonOpportunities,
                            )}`}
                        />
                        <DetailTile
                            label="Decision accuracy"
                            value={formatPercent(summary.overallAccuracy)}
                            subtext="Share of all cards answered correctly"
                        />
                        <DetailTile
                            label="Personal best reaction"
                            value={formatMs(allTimeFastestSingle)}
                            subtext={
                                pb.bestAvgReaction
                                    ? `Best session avg ${formatMs(
                                          pb.bestAvgReaction.value,
                                      )}`
                                    : "Fastest single correct answer"
                            }
                        />
                    </div>

                    {/* Secondary combined score */}
                    <SectionCard
                        icon={Gauge}
                        title="Performance score (secondary)"
                        subtitle="A compact 0–100 summary — always read alongside hit rate and false alarms above"
                        actions={
                            <div className="flex items-baseline gap-1">
                                <span className="text-3xl font-extrabold text-foreground tabular-nums">
                                    {summary.score}
                                </span>
                                <span className="text-sm font-semibold text-muted">
                                    / 100
                                </span>
                            </div>
                        }
                    >
                        <div className="flex flex-col gap-3">
                            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-secondary">
                                {scoreBreakdown.accuracyPoints > 0 && (
                                    <div
                                        className="h-full bg-success"
                                        style={{
                                            width: `${scoreBreakdown.accuracyPoints}%`,
                                        }}
                                        title={`Accuracy: ${scoreBreakdown.accuracyPoints}/50`}
                                    />
                                )}
                                {scoreBreakdown.speedPoints > 0 && (
                                    <div
                                        className="h-full bg-accent"
                                        style={{
                                            width: `${scoreBreakdown.speedPoints}%`,
                                        }}
                                        title={`Speed: ${scoreBreakdown.speedPoints}/35`}
                                    />
                                )}
                                {scoreBreakdown.consistencyPoints > 0 && (
                                    <div
                                        className="h-full bg-warning"
                                        style={{
                                            width: `${scoreBreakdown.consistencyPoints}%`,
                                        }}
                                        title={`Consistency: ${scoreBreakdown.consistencyPoints}/15`}
                                    />
                                )}
                            </div>
                            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                                <div className="rounded-lg bg-surface-secondary/70 px-3 py-2">
                                    <div className="flex items-center justify-between font-semibold text-foreground">
                                        <span className="flex items-center gap-1.5">
                                            <span className="size-2 rounded-full bg-success" />
                                            Accuracy
                                        </span>
                                        <span className="tabular-nums">
                                            {scoreBreakdown.accuracyPoints}/50
                                        </span>
                                    </div>
                                    <p className="mt-1 text-muted">
                                        Balanced accuracy{" "}
                                        {formatPercent(
                                            scoreBreakdown.balancedAccuracy,
                                        )}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-surface-secondary/70 px-3 py-2">
                                    <div className="flex items-center justify-between font-semibold text-foreground">
                                        <span className="flex items-center gap-1.5">
                                            <span className="size-2 rounded-full bg-accent" />
                                            Speed (gated)
                                        </span>
                                        <span className="tabular-nums">
                                            {scoreBreakdown.speedPoints}/35
                                        </span>
                                    </div>
                                    <p className="mt-1 text-muted">
                                        Avg bell hit{" "}
                                        {formatMs(summary.avgHitReactionTime)}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-surface-secondary/70 px-3 py-2">
                                    <div className="flex items-center justify-between font-semibold text-foreground">
                                        <span className="flex items-center gap-1.5">
                                            <span className="size-2 rounded-full bg-warning" />
                                            Consistency (gated)
                                        </span>
                                        <span className="tabular-nums">
                                            {scoreBreakdown.consistencyPoints}
                                            /15
                                        </span>
                                    </div>
                                    <p className="mt-1 text-muted">
                                        SD {sdText} · CV{" "}
                                        {summary.consistencyCv !== null
                                            ? `${Math.round(
                                                  summary.consistencyCv * 100,
                                              )}%`
                                            : "—"}
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-muted">
                                Speed and consistency points are multiplied by
                                your accuracy quality factor, so fast guessing
                                with false alarms or misses never beats calm,
                                accurate play.
                            </p>
                        </div>
                    </SectionCard>

                    <OptimiseBanner />

                    {/* Phase 4 preview: what to practise next */}
                    {data.events.length > 0 && (
                        <SectionCard
                            icon={Sparkles}
                            title="What to practise next"
                            subtitle="Your top 3 priorities from this scope — accuracy before speed"
                            actions={
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onPress={() => setStatsTab("breakdown")}
                                >
                                    Full breakdown
                                </Button>
                            }
                            bodyClassName="p-4 sm:p-5"
                        >
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                {training.plan.map((goal, index) => (
                                    <div
                                        key={goal.id}
                                        className="flex flex-col rounded-xl border border-border bg-surface-secondary/50 p-3.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold uppercase tracking-wide text-muted">
                                                Priority {index + 1}
                                            </span>
                                            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent-soft-foreground tabular-nums">
                                                {goal.target}
                                            </span>
                                        </div>
                                        <h4 className="mt-2 text-sm font-bold text-foreground">
                                            {goal.label}
                                        </h4>
                                        <p className="mt-0.5 text-xs font-medium text-muted tabular-nums">
                                            Current: {goal.current}
                                        </p>
                                        <p className="mt-2 text-xs leading-relaxed text-foreground/90">
                                            {goal.detail}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </SectionCard>
                    )}
                </>
            )}

            {/* Session lifecycle action */}
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                <div>
                    <p className="text-sm font-semibold text-foreground">
                        {data.isLive
                            ? "Playing a live session"
                            : `Viewing ${data.label}`}
                    </p>
                    <p className="text-xs text-muted">
                        {data.isLive
                            ? "Finishing archives this session permanently, deals a fresh board, and opens its post-session report. Closing your browser mid-session also auto-saves on next load."
                            : "Switch to Current session to watch live metrics while you play, or press Finish in the sidebar after your next run."}
                    </p>
                </div>
                <div className="flex shrink-0 gap-2">
                    {data.isLive ? (
                        <Button
                            size="sm"
                            variant="primary"
                            isDisabled={history.length === 0}
                            onPress={finishAndReview}
                        >
                            Finish & start new session
                        </Button>
                    ) : (
                        <Button
                            size="sm"
                            variant="secondary"
                            onPress={closeStats}
                        >
                            Back to game
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
};
