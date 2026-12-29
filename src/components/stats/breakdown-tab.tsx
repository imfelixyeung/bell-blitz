import { formatMs, formatPercent, formatRate } from "@/format";
import { useGame } from "@/game";
import {
    analyzeTraining,
    computeDifficultyBreakdown,
    computeFruitBreakdown,
    computeReactionDistribution,
    computeSummary,
    type DifficultyRow,
    type ReactionDistributionMode,
    type ScopedStatsData,
} from "@/stats";
import { cn } from "@heroui/styles";
import { BarChart3, Brain, Grid3X3, Shapes, Split } from "lucide-react";
import { useMemo, useState } from "react";
import { fruitVisuals } from "../fruit-visuals";
import {
    EmptyState,
    InsightCard,
    RateBar,
    ScopeSelector,
    SectionCard,
} from "./shared";

const DifficultyTable = ({
    title,
    subtitle,
    rows,
    labelFor,
}: {
    title: string;
    subtitle: string;
    rows: DifficultyRow[];
    labelFor?: (row: DifficultyRow) => string;
}) => {
    const nonEmpty = rows.filter((row) => row.summary.totalCards > 0);
    return (
        <div className="rounded-xl border border-border bg-surface-secondary/40 p-3 sm:p-4">
            <h4 className="text-sm font-bold text-foreground">{title}</h4>
            <p className="mt-0.5 mb-3 text-xs text-muted">{subtitle}</p>
            {nonEmpty.length === 0 ? (
                <p className="py-3 text-xs text-muted">
                    No rounds recorded for this dimension yet.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                            <tr className="border-b border-border text-[11px] font-semibold text-muted">
                                <th className="py-2 pr-2 font-semibold">
                                    Situation
                                </th>
                                <th className="px-1.5 py-2 text-right font-semibold">
                                    Rounds
                                </th>
                                <th className="px-1.5 py-2 text-right font-semibold">
                                    Accuracy
                                </th>
                                <th className="px-1.5 py-2 text-right font-semibold">
                                    Hit rate
                                </th>
                                <th className="px-1.5 py-2 text-right font-semibold">
                                    False alarm
                                </th>
                                <th className="py-2 pl-2 text-right font-semibold">
                                    Avg reaction
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {nonEmpty.map((row) => {
                                const s = row.summary;
                                return (
                                    <tr
                                        key={row.value}
                                        className="border-b border-border/60 last:border-0"
                                    >
                                        <td className="py-2 pr-2 font-semibold whitespace-nowrap text-foreground">
                                            {labelFor
                                                ? labelFor(row)
                                                : row.label}
                                        </td>
                                        <td className="px-1.5 py-2 text-right tabular-nums">
                                            {s.totalCards}
                                        </td>
                                        <td className="px-1.5 py-2 text-right font-semibold tabular-nums">
                                            {formatPercent(s.overallAccuracy)}
                                        </td>
                                        <td className="px-1.5 py-2 text-right tabular-nums">
                                            {formatRate(
                                                s.hitRate,
                                                s.validOpportunities,
                                            )}
                                        </td>
                                        <td className="px-1.5 py-2 text-right tabular-nums">
                                            {formatRate(
                                                s.falseAlarmRate,
                                                s.nonOpportunities,
                                            )}
                                        </td>
                                        <td className="py-2 pl-2 text-right tabular-nums">
                                            {formatMs(s.avgReactionTime)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export const BreakdownTab = ({ data }: { data: ScopedStatsData }) => {
    const { closeStats } = useGame();
    const [distMode, setDistMode] =
        useState<ReactionDistributionMode>("correct");

    // Always compute breakdown tables from the exact pooled events shown so
    // every row/cell sums consistently.
    const events = data.events;
    const summary = useMemo(() => computeSummary(events), [events]);
    const fruitRows = useMemo(() => computeFruitBreakdown(events), [events]);
    const dist = useMemo(
        () => computeReactionDistribution(events, distMode),
        [events, distMode],
    );
    const difficulty = useMemo(
        () => computeDifficultyBreakdown(events),
        [events],
    );
    const training = useMemo(() => analyzeTraining(events), [events]);

    const hardest = useMemo(() => {
        const candidates = [
            ...difficulty.byCardsVisible,
            ...difficulty.byFruitTypes,
            ...difficulty.byTriggerFruits,
        ].filter((row) => row.summary.totalCards >= 3);

        candidates.sort(
            (a, b) =>
                a.summary.overallAccuracy - b.summary.overallAccuracy ||
                b.summary.totalCards - a.summary.totalCards,
        );
        return candidates[0] ?? null;
    }, [difficulty]);

    return (
        <div className="flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-surface">
                <ScopeSelector />
                <span className="text-xs font-medium text-muted">
                    {data.sublabel}
                </span>
            </div>

            {data.missingEventLogs > 0 && (
                <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-xs text-warning-soft-foreground">
                    Showing detailed breakdowns computed from {events.length}{" "}
                    cards with retained raw event logs (older sessions beyond
                    the 25-session log window store summaries only).
                </p>
            )}

            {events.length === 0 ? (
                <EmptyState
                    title="No rounds to break down yet"
                    description="Play a few rounds and answer each board with Bell or Skip. Fruit recognition, confusion matrix, reaction distribution, and situation difficulty all appear here."
                    actionLabel="Back to game"
                    onAction={closeStats}
                />
            ) : (
                <>
                    {/* A. Fruit recognition matrix */}
                    <SectionCard
                        icon={Shapes}
                        title="Fruit recognition matrix"
                        subtitle="How reliably you ring when each fruit totals exactly five"
                    >
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead>
                                    <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted">
                                        <th className="py-2 pr-2 font-semibold">
                                            Fruit
                                        </th>
                                        <th className="px-2 py-2 text-right font-semibold">
                                            Opportunities
                                        </th>
                                        <th className="px-2 py-2 font-semibold">
                                            Hit rate
                                        </th>
                                        <th className="px-2 py-2 text-right font-semibold">
                                            Avg reaction
                                        </th>
                                        <th className="hidden py-2 pl-2 text-right font-semibold sm:table-cell">
                                            False bells*
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {fruitRows.map((row) => {
                                        const visual = fruitVisuals[row.fruit];
                                        const Icon = visual.Icon;
                                        return (
                                            <tr
                                                key={row.fruit}
                                                className="border-b border-border/60 last:border-0"
                                            >
                                                <td className="py-3 pr-2 font-semibold whitespace-nowrap text-foreground">
                                                    <span className="inline-flex items-center gap-2">
                                                        <Icon
                                                            className={cn(
                                                                "size-4 shrink-0 sm:size-5",
                                                                visual.className,
                                                            )}
                                                        />
                                                        {row.label}
                                                    </span>
                                                </td>
                                                <td className="px-2 py-3 text-right tabular-nums">
                                                    <span className="font-semibold">
                                                        {row.opportunities}
                                                    </span>
                                                    <span className="block text-[11px] text-muted">
                                                        {row.misses} missed
                                                    </span>
                                                </td>
                                                <td className="min-w-24 px-2 py-3 sm:min-w-32">
                                                    <div className="font-semibold tabular-nums">
                                                        {formatRate(
                                                            row.hitRate,
                                                            row.opportunities,
                                                        )}
                                                    </div>
                                                    <RateBar
                                                        className="mt-1.5"
                                                        value={
                                                            row.opportunities >
                                                            0
                                                                ? row.hitRate
                                                                : 0
                                                        }
                                                        barClassName={
                                                            row.hitRate >=
                                                                0.9 &&
                                                            row.opportunities >
                                                                0
                                                                ? "bg-success"
                                                                : row.hitRate <
                                                                        0.75 &&
                                                                    row.opportunities >
                                                                        0
                                                                  ? "bg-danger"
                                                                  : "bg-accent"
                                                        }
                                                    />
                                                </td>
                                                <td className="px-2 py-3 text-right tabular-nums">
                                                    <span className="font-semibold">
                                                        {formatMs(
                                                            row.avgReactionTime,
                                                        )}
                                                    </span>
                                                    <span className="block text-[11px] text-muted">
                                                        Best{" "}
                                                        {formatMs(
                                                            row.fastestHitReactionTime,
                                                        )}
                                                    </span>
                                                </td>
                                                <td className="hidden py-3 pl-2 text-right tabular-nums sm:table-cell">
                                                    <span className="font-semibold">
                                                        {formatRate(
                                                            row.falseAlarms,
                                                            row.nonOpportunitiesVisible,
                                                        )}
                                                    </span>
                                                    <span className="block text-[11px] text-muted">
                                                        {row.falseAlarms} of{" "}
                                                        {
                                                            row.nonOpportunitiesVisible
                                                        }
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <p className="mt-3 text-xs text-muted">
                            Opportunities and hit rate count boards where this
                            fruit totalled five (avg reaction is for correct
                            hits on it). *False bells shows boards with no five
                            where this fruit was visible and you rang anyway —
                            it hints at counting mixed fruits together. If two
                            fruits both total five, the board counts for both.
                        </p>
                    </SectionCard>

                    {/* B. Confusion matrix */}
                    <SectionCard
                        icon={Grid3X3}
                        title="Confusion matrix & decision rates"
                        subtitle={`Exactly five vs. not five × your press or skip decision (${summary.totalCards} cards)`}
                    >
                        <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
                            <div className="flex items-end pr-1 pb-1 text-[10px] leading-tight font-semibold text-muted sm:text-xs">
                                Board state / Your move
                            </div>
                            <div className="pb-1 text-center text-xs font-bold text-foreground sm:text-sm">
                                You press Bell
                            </div>
                            <div className="pb-1 text-center text-xs font-bold text-foreground sm:text-sm">
                                Don't press (Skip)
                            </div>

                            {/* Row: Exactly five */}
                            <div className="flex flex-col justify-center rounded-xl bg-surface-secondary px-2.5 py-3">
                                <span className="text-xs font-bold text-foreground sm:text-sm">
                                    Exactly five
                                </span>
                                <span className="mt-0.5 text-[11px] text-muted tabular-nums">
                                    {summary.validOpportunities} boards
                                </span>
                            </div>
                            <div className="rounded-xl bg-success-soft p-3 text-success-soft-foreground sm:p-4">
                                <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">
                                    {summary.hits}
                                </div>
                                <div className="mt-0.5 text-xs font-bold sm:text-sm">
                                    Correct hit
                                </div>
                                <div className="mt-1 text-[11px] font-medium tabular-nums sm:text-xs">
                                    {formatRate(
                                        summary.hitRate,
                                        summary.validOpportunities,
                                    )}{" "}
                                    hit rate
                                </div>
                            </div>
                            <div className="rounded-xl bg-danger-soft p-3 text-danger-soft-foreground sm:p-4">
                                <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">
                                    {summary.misses}
                                </div>
                                <div className="mt-0.5 text-xs font-bold sm:text-sm">
                                    Miss
                                </div>
                                <div className="mt-1 text-[11px] font-medium tabular-nums sm:text-xs">
                                    {formatRate(
                                        summary.missRate,
                                        summary.validOpportunities,
                                    )}{" "}
                                    miss rate
                                </div>
                            </div>

                            {/* Row: Not five */}
                            <div className="flex flex-col justify-center rounded-xl bg-surface-secondary px-2.5 py-3">
                                <span className="text-xs font-bold text-foreground sm:text-sm">
                                    Not five
                                </span>
                                <span className="mt-0.5 text-[11px] text-muted tabular-nums">
                                    {summary.nonOpportunities} boards
                                </span>
                            </div>
                            <div className="rounded-xl bg-danger-soft p-3 text-danger-soft-foreground sm:p-4">
                                <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">
                                    {summary.falseAlarms}
                                </div>
                                <div className="mt-0.5 text-xs font-bold sm:text-sm">
                                    False alarm
                                </div>
                                <div className="mt-1 text-[11px] font-medium tabular-nums sm:text-xs">
                                    {formatRate(
                                        summary.falseAlarmRate,
                                        summary.nonOpportunities,
                                    )}{" "}
                                    false alarm rate
                                </div>
                            </div>
                            <div className="rounded-xl bg-success-soft p-3 text-success-soft-foreground sm:p-4">
                                <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">
                                    {summary.correctRejections}
                                </div>
                                <div className="mt-0.5 text-xs font-bold sm:text-sm">
                                    Correct rejection
                                </div>
                                <div className="mt-1 text-[11px] font-medium tabular-nums sm:text-xs">
                                    {formatRate(
                                        summary.correctRejectionRate,
                                        summary.nonOpportunities,
                                    )}{" "}
                                    CR rate
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                            {[
                                {
                                    label: "Hit rate",
                                    rate: summary.hitRate,
                                    denom: summary.validOpportunities,
                                    num: summary.hits,
                                    hint: "Target ≥ 90% · higher is better",
                                },
                                {
                                    label: "Miss rate",
                                    rate: summary.missRate,
                                    denom: summary.validOpportunities,
                                    num: summary.misses,
                                    hint: "Lower is better",
                                },
                                {
                                    label: "False alarm rate",
                                    rate: summary.falseAlarmRate,
                                    denom: summary.nonOpportunities,
                                    num: summary.falseAlarms,
                                    hint: "Target ≤ 8% · lower is better",
                                },
                                {
                                    label: "Correct rejection rate",
                                    rate: summary.correctRejectionRate,
                                    denom: summary.nonOpportunities,
                                    num: summary.correctRejections,
                                    hint: "Target ≥ 92% · higher is better",
                                },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="rounded-xl border border-border bg-surface-secondary/50 p-3"
                                >
                                    <div className="text-xs font-semibold text-muted">
                                        {item.label}
                                    </div>
                                    <div className="mt-1 text-xl font-extrabold text-foreground tabular-nums sm:text-2xl">
                                        {formatRate(item.rate, item.denom)}
                                    </div>
                                    <div className="mt-0.5 text-xs text-muted tabular-nums">
                                        {item.num} of {item.denom} boards
                                    </div>
                                    <div className="mt-1 text-[11px] font-medium text-foreground/80">
                                        {item.hint}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </SectionCard>

                    {/* C. Reaction time histogram */}
                    <SectionCard
                        icon={BarChart3}
                        title="Reaction time histogram"
                        subtitle="How long correct decisions take from the card appearing"
                        actions={
                            <div className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 text-xs font-semibold">
                                {(
                                    [
                                        ["correct", "Correct decisions"],
                                        ["hits", "Correct hits only"],
                                    ] as const
                                ).map(([mode, label]) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => setDistMode(mode)}
                                        className={cn(
                                            "rounded-md px-2.5 py-1.5 transition-colors",
                                            distMode === mode
                                                ? "bg-surface text-foreground shadow-surface"
                                                : "text-muted hover:text-foreground",
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                            {[
                                {
                                    label: "Mean",
                                    value: formatMs(dist.mean),
                                },
                                {
                                    label: "Median",
                                    value: formatMs(dist.median),
                                },
                                {
                                    label: "Std deviation (SD)",
                                    value:
                                        dist.stdDev !== null
                                            ? `±${Math.round(dist.stdDev)} ms`
                                            : "—",
                                },
                                {
                                    label: "Fastest / slowest",
                                    value:
                                        dist.min !== null && dist.max !== null
                                            ? `${Math.round(dist.min)}–${Math.round(dist.max)} ms`
                                            : "—",
                                },
                                {
                                    label: "Sample size",
                                    value: `${dist.count} cards`,
                                },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="rounded-xl bg-surface-secondary/60 px-3 py-2.5"
                                >
                                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                                        {item.label}
                                    </div>
                                    <div className="mt-0.5 text-sm font-bold text-foreground tabular-nums sm:text-base">
                                        {item.value}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {dist.count === 0 ? (
                            <p className="mt-4 text-sm text-muted">
                                No matching decisions in this scope yet.
                            </p>
                        ) : (
                            <div className="mt-5">
                                <div className="grid grid-cols-5 items-end gap-2 sm:gap-4">
                                    {dist.buckets.map((bucket, index) => {
                                        const heightPct = Math.max(
                                            bucket.share * 100,
                                            bucket.count > 0 ? 4 : 0,
                                        );
                                        const barColor =
                                            index === 0
                                                ? "bg-success"
                                                : index === 1
                                                  ? "bg-accent"
                                                  : index === 2
                                                    ? "bg-accent"
                                                    : index === 3
                                                      ? "bg-warning"
                                                      : "bg-danger";
                                        return (
                                            <div
                                                key={bucket.label}
                                                className="flex flex-col items-center text-center"
                                                title={`${bucket.label}: ${bucket.count} (${formatPercent(bucket.share)})`}
                                            >
                                                <span className="mb-1.5 text-xs font-bold text-foreground tabular-nums sm:text-sm">
                                                    {bucket.count}
                                                </span>
                                                <div className="flex h-32 w-full items-end justify-center sm:h-40">
                                                    <div
                                                        className={cn(
                                                            "w-full max-w-16 rounded-t-lg transition-all",
                                                            barColor,
                                                        )}
                                                        style={{
                                                            height: `${heightPct}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="mt-1.5 text-[11px] font-medium text-muted tabular-nums">
                                                    {formatPercent(
                                                        bucket.share,
                                                        0,
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="mt-2 grid grid-cols-5 gap-2 border-t border-border pt-2 text-center text-[10px] leading-tight font-semibold text-muted sm:gap-4 sm:text-xs">
                                    {dist.buckets.map((bucket) => (
                                        <div key={bucket.label}>
                                            {bucket.label}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </SectionCard>

                    {/* D. Situation difficulty */}
                    <SectionCard
                        icon={Split}
                        title="Situation difficulty"
                        subtitle="Where you break down as the board changes — accuracy, hit rate, false alarms, and speed"
                    >
                        {hardest && (
                            <div className="mb-4 rounded-xl border border-border bg-warning-soft/60 px-4 py-3 text-xs text-warning-soft-foreground sm:text-sm">
                                <span className="font-bold">
                                    Hardest situation:{" "}
                                </span>
                                <span className="font-semibold">
                                    {hardest.label}
                                </span>{" "}
                                —{" "}
                                {formatPercent(hardest.summary.overallAccuracy)}{" "}
                                accuracy across {hardest.summary.totalCards}{" "}
                                rounds (vs.{" "}
                                {formatPercent(summary.overallAccuracy)} overall
                                for this scope).
                            </div>
                        )}
                        <div className="flex flex-col gap-3">
                            <DifficultyTable
                                title="Number of cards visible"
                                subtitle="More cards on the table usually means more scanning work"
                                rows={difficulty.byCardsVisible}
                            />
                            <DifficultyTable
                                title="Number of different fruit types visible"
                                subtitle="How many distinct fruit categories are on the board at once"
                                rows={difficulty.byFruitTypes}
                            />
                            <DifficultyTable
                                title="Number of fruits simultaneously totalling five"
                                subtitle="0 = no winning fruit (non-five board), 1 = single trigger, 2+ = multiple fruits at five at the same time"
                                rows={difficulty.byTriggerFruits}
                                labelFor={(row) =>
                                    row.value === 0
                                        ? "0 fruits (no five)"
                                        : row.value === 1
                                          ? "1 fruit"
                                          : `${row.value} fruits`
                                }
                            />
                        </div>
                    </SectionCard>

                    {/* Phase 4 training intelligence detail */}
                    <SectionCard
                        icon={Brain}
                        title="Training intelligence: weaknesses & strengths"
                        subtitle="Explainable patterns from this scope — speed advice is only given once accuracy is solid"
                    >
                        <div className="flex flex-col gap-4">
                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-muted">
                                    Areas to improve ({training.insights.length}
                                    )
                                </h4>
                                {training.insights.length === 0 ? (
                                    <p className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success-soft-foreground">
                                        No major weaknesses detected in this
                                        scope — keep up your accuracy and
                                        rhythm!
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                        {training.insights.map((insight) => (
                                            <InsightCard
                                                key={insight.id}
                                                insight={insight}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {training.strengths.length > 0 && (
                                <div>
                                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-muted">
                                        What you're doing well (
                                        {training.strengths.length})
                                    </h4>
                                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                                        {training.strengths.map((insight) => (
                                            <InsightCard
                                                key={insight.id}
                                                insight={insight}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </SectionCard>
                </>
            )}
        </div>
    );
};
