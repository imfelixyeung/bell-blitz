import { formatMs, formatPercent, formatRate } from "@/format";
import { useGame } from "@/game";
import {
    COMPARISON_OPTIONS,
    computeBaselineMetrics,
    computeComparison,
    computePersonalBests,
    computeSummary,
    mean,
    type BaselineMetrics,
    type ComparisonKind,
} from "@/stats";
import { Button } from "@heroui/react";
import { cn } from "@heroui/styles";
import { Award, Scale, TrendingUp, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { LineChart, type LineChartPoint } from "./line-chart";
import {
    DeltaBadge,
    EmptyState,
    formatMsAbs,
    formatPpAbs,
    formatScoreAbs,
    selectClassName,
} from "./shared";

type RangeOption = 10 | 25 | "all";

type MetricRowSpec = {
    key: keyof Omit<BaselineMetrics, "sessionCount">;
    label: string;
    higherIsBetter: boolean;
    formatValue: (v: number) => string;
    formatAbs: (absDelta: number) => string;
};

const METRIC_ROWS: MetricRowSpec[] = [
    {
        key: "avgReactionTime",
        label: "Avg reaction time (correct)",
        higherIsBetter: false,
        formatValue: (v) => formatMs(v),
        formatAbs: formatMsAbs,
    },
    {
        key: "hitRate",
        label: "Hit rate",
        higherIsBetter: true,
        formatValue: (v) => formatPercent(v),
        formatAbs: formatPpAbs(1),
    },
    {
        key: "falseAlarmRate",
        label: "False alarm rate",
        higherIsBetter: false,
        formatValue: (v) => formatPercent(v),
        formatAbs: formatPpAbs(1),
    },
    {
        key: "correctRejectionRate",
        label: "Correct rejection rate",
        higherIsBetter: true,
        formatValue: (v) => formatPercent(v),
        formatAbs: formatPpAbs(1),
    },
    {
        key: "overallAccuracy",
        label: "Overall decision accuracy",
        higherIsBetter: true,
        formatValue: (v) => formatPercent(v),
        formatAbs: formatPpAbs(1),
    },
    {
        key: "score",
        label: "Performance score (secondary)",
        higherIsBetter: true,
        formatValue: (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
        formatAbs: formatScoreAbs,
    },
];

const formatPbDate = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });

const PBCard = ({
    label,
    value,
    sessionNumber,
    startedAt,
    note,
}: {
    label: string;
    value: string;
    sessionNumber?: number;
    startedAt?: number;
    note: string;
}) => (
    <div className="flex flex-col justify-between rounded-xl border border-border bg-surface-secondary/50 p-3.5">
        <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {label}
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums sm:text-3xl">
                {value}
            </div>
            {sessionNumber !== undefined && startedAt !== undefined ? (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-soft-foreground">
                    Session #{sessionNumber} · {formatPbDate(startedAt)}
                </div>
            ) : (
                <div className="mt-1 text-xs text-muted">Not set yet</div>
            )}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-muted">{note}</p>
    </div>
);

export const ProgressTab = () => {
    const { sessions, history, finishSession, statsSessionKey } = useGame();

    const sortedSessions = useMemo(
        () =>
            [...sessions].sort(
                (a, b) => a.startedAt - b.startedAt || a.number - b.number,
            ),
        [sessions],
    );

    const liveSummary = useMemo(() => computeSummary(history), [history]);

    const defaultTargetId =
        statsSessionKey !== "current" &&
        statsSessionKey !== "last7" &&
        statsSessionKey !== "all" &&
        sortedSessions.some((s) => s.id === statsSessionKey)
            ? statsSessionKey
            : (sortedSessions[sortedSessions.length - 1]?.id ?? "live");

    const [targetId, setTargetId] = useState<string>(defaultTargetId);
    const [comparisonKind, setComparisonKind] =
        useState<ComparisonKind>("previous");
    const [range, setRange] = useState<RangeOption>(10);
    const [includeLive, setIncludeLive] = useState(true);

    // Follow external session selection (e.g. finishing a session from Overview).
    useEffect(() => {
        if (
            statsSessionKey !== "current" &&
            statsSessionKey !== "last7" &&
            statsSessionKey !== "all" &&
            sortedSessions.some((s) => s.id === statsSessionKey)
        ) {
            setTargetId(statsSessionKey);
        }
    }, [statsSessionKey, sortedSessions]);

    const resolvedTargetId =
        targetId === "live" || sortedSessions.some((s) => s.id === targetId)
            ? targetId
            : (sortedSessions[sortedSessions.length - 1]?.id ?? "live");

    const targetSession =
        resolvedTargetId === "live"
            ? undefined
            : sortedSessions.find((s) => s.id === resolvedTargetId);
    const targetLabel = targetSession
        ? `Session #${targetSession.number}`
        : "Current session (live)";
    const targetSummary = targetSession ? targetSession.summary : liveSummary;

    const comparison = useMemo(
        () =>
            computeComparison(
                sortedSessions,
                {
                    id: targetSession ? targetSession.id : null,
                    summary: targetSummary,
                },
                comparisonKind,
            ),
        [sortedSessions, targetSession, targetSummary, comparisonKind],
    );

    const pb = useMemo(
        () =>
            computePersonalBests(
                sortedSessions.map((s) => ({
                    number: s.number,
                    startedAt: s.startedAt,
                    summary: s.summary,
                })),
            ),
        [sortedSessions],
    );

    const completedBaseline = useMemo(
        () =>
            computeBaselineMetrics(
                sortedSessions
                    .filter((s) => s.summary.totalCards > 0)
                    .map((s) => s.summary),
            ),
        [sortedSessions],
    );

    const buildPoints = (
        pick: (s: (typeof sortedSessions)[number]["summary"]) => number | null,
        context: (s: (typeof sortedSessions)[number]["summary"]) => string[],
    ): LineChartPoint[] => {
        const points: LineChartPoint[] = sortedSessions.map((session) => ({
            label: `Session #${session.number}`,
            shortLabel: `#${session.number}`,
            value:
                session.summary.totalCards > 0 ? pick(session.summary) : null,
            contextLines: context(session.summary),
        }));
        if (includeLive && history.length > 0) {
            points.push({
                label: "Current session",
                shortLabel: "Live",
                isLive: true,
                value: pick(liveSummary),
                contextLines: context(liveSummary),
            });
        }
        return range === "all" ? points : points.slice(-range);
    };

    const contextCommon = (s: (typeof sortedSessions)[number]["summary"]) => [
        `Hit rate: ${formatRate(s.hitRate, s.validOpportunities)}`,
        `False alarm rate: ${formatRate(s.falseAlarmRate, s.nonOpportunities)}`,
        `Accuracy: ${formatPercent(s.overallAccuracy)} (${s.correctCount}/${s.totalCards})`,
    ];

    const rtPoints = buildPoints(
        (s) => s.avgReactionTime,
        (s) => contextCommon(s),
    );
    const hitRatePoints = buildPoints(
        (s) => (s.validOpportunities > 0 ? s.hitRate : null),
        (s) => [
            `Hits: ${s.hits} of ${s.validOpportunities} five-boards`,
            `Avg reaction (correct): ${formatMs(s.avgReactionTime)}`,
        ],
    );
    const faRatePoints = buildPoints(
        (s) => (s.nonOpportunities > 0 ? s.falseAlarmRate : null),
        (s) => [
            `False alarms: ${s.falseAlarms} of ${s.nonOpportunities} non-five boards`,
            `Correct rejection rate: ${formatRate(
                s.correctRejectionRate,
                s.nonOpportunities,
            )}`,
        ],
    );
    const scorePoints = buildPoints(
        (s) => s.score,
        (s) => contextCommon(s),
    );

    const lastNonNull = (pts: LineChartPoint[]) => {
        for (let i = pts.length - 1; i >= 0; i -= 1) {
            const v = pts[i]?.value;
            if (v !== null && v !== undefined) return v;
        }
        return null;
    };

    const handleSaveLive = () => {
        if (history.length === 0) return;
        const record = finishSession();
        if (record) {
            setTargetId(record.id);
        }
    };

    return (
        <div className="flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-surface">
                <div>
                    <h2 className="text-sm font-bold text-foreground sm:text-base">
                        Progress &amp; long-term trends
                    </h2>
                    <p className="text-xs text-muted">
                        {sortedSessions.length} completed session
                        {sortedSessions.length === 1 ? "" : "s"} saved in this
                        browser · summaries kept for up to 500 sessions
                    </p>
                </div>
                {history.length > 0 && (
                    <Button
                        size="sm"
                        variant="secondary"
                        onPress={handleSaveLive}
                    >
                        Save live session ({history.length} cards)
                    </Button>
                )}
            </div>

            {sortedSessions.length === 0 ? (
                <EmptyState
                    icon={TrendingUp}
                    title="No completed sessions recorded yet"
                    description={
                        history.length > 0
                            ? `You already have ${history.length} answered cards in your live session. Finish and save it to record Session #1 and start tracking progress over time.`
                            : "Play some rounds, then press Finish in the sidebar to save Session #1. Charts, personal bests, and comparisons against your previous, last 7, all-time, and first sessions unlock from there."
                    }
                    actionLabel={
                        history.length > 0
                            ? "Finish & save current session"
                            : undefined
                    }
                    onAction={history.length > 0 ? handleSaveLive : undefined}
                />
            ) : (
                <>
                    {/* Personal bests */}
                    <section className="rounded-2xl border border-border bg-surface shadow-surface">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
                                    <Trophy className="size-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                                        Personal bests &amp; highlights
                                    </h3>
                                    <p className="text-xs text-muted">
                                        {pb.usedFallbackThreshold
                                            ? `No session has ${pb.minQualifyingCards}+ cards yet — temporarily showing records from your smaller sessions until one qualifies.`
                                            : `Session records qualify with ≥ ${pb.minQualifyingCards} cards so a lucky 1-card run never sets an unrepresentative record.`}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
                            <PBCard
                                label="Personal best reaction (session avg)"
                                value={formatMs(
                                    pb.bestAvgReaction?.value ?? null,
                                )}
                                sessionNumber={
                                    pb.bestAvgReaction?.sessionNumber
                                }
                                startedAt={pb.bestAvgReaction?.startedAt}
                                note="Lowest average correct reaction in a qualifying session"
                            />
                            <PBCard
                                label="Fastest single reaction"
                                value={formatMs(
                                    pb.fastestSingleReaction?.value ?? null,
                                )}
                                sessionNumber={
                                    pb.fastestSingleReaction?.sessionNumber
                                }
                                startedAt={pb.fastestSingleReaction?.startedAt}
                                note="Fastest single correct answer (no session minimum)"
                            />
                            <PBCard
                                label="Best accuracy"
                                value={
                                    pb.bestAccuracy
                                        ? formatPercent(pb.bestAccuracy.value)
                                        : "—"
                                }
                                sessionNumber={pb.bestAccuracy?.sessionNumber}
                                startedAt={pb.bestAccuracy?.startedAt}
                                note="Highest share of correct decisions in a qualifying session"
                            />
                            <PBCard
                                label="Best performance score"
                                value={
                                    pb.bestScore
                                        ? String(pb.bestScore.value)
                                        : "—"
                                }
                                sessionNumber={pb.bestScore?.sessionNumber}
                                startedAt={pb.bestScore?.startedAt}
                                note="Highest combined 0–100 score in a qualifying session"
                            />
                        </div>
                    </section>

                    {/* Comparisons */}
                    <section className="rounded-2xl border border-border bg-surface shadow-surface">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
                                    <Scale className="size-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                                        Compare sessions
                                    </h3>
                                    <p className="text-xs text-muted">
                                        Lower reaction time, miss rate &amp;
                                        false alarm rate is better; higher hit
                                        &amp; correct rejection rate is better
                                    </p>
                                </div>
                            </div>
                            <select
                                aria-label="Session to compare"
                                className={selectClassName}
                                value={resolvedTargetId}
                                onChange={(e) => setTargetId(e.target.value)}
                            >
                                <option value="live">
                                    Current session (live ·{" "}
                                    {liveSummary.totalCards} cards)
                                </option>
                                {[...sortedSessions].reverse().map((s) => (
                                    <option key={s.id} value={s.id}>
                                        Session #{s.number} ·{" "}
                                        {s.summary.totalCards} cards
                                        {s.id ===
                                        sortedSessions[
                                            sortedSessions.length - 1
                                        ]?.id
                                            ? " (latest)"
                                            : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-4 p-4 sm:p-5">
                            <div className="flex flex-wrap gap-2">
                                {COMPARISON_OPTIONS.map((opt) => {
                                    const active = comparisonKind === opt.kind;
                                    return (
                                        <button
                                            key={opt.kind}
                                            type="button"
                                            onClick={() =>
                                                setComparisonKind(opt.kind)
                                            }
                                            className={cn(
                                                "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                                                active
                                                    ? "border-accent bg-accent-soft text-accent-soft-foreground"
                                                    : "border-border bg-surface text-foreground hover:bg-surface-secondary",
                                            )}
                                        >
                                            <span className="hidden sm:inline">
                                                {opt.label}
                                            </span>
                                            <span className="sm:hidden">
                                                {opt.shortLabel}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {!comparison.target && (
                                <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-xs text-warning-soft-foreground">
                                    {targetLabel} has no answered cards yet.
                                    Play a few rounds or choose another session
                                    above.
                                </p>
                            )}

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead>
                                        <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted">
                                            <th className="py-2 pr-2 font-semibold">
                                                Metric
                                            </th>
                                            <th className="px-2 py-2 text-right font-semibold">
                                                {targetLabel}
                                            </th>
                                            <th className="px-2 py-2 text-right font-semibold">
                                                {comparison.baselineTitle}
                                            </th>
                                            <th className="py-2 pl-2 text-right font-semibold">
                                                Change
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {METRIC_ROWS.map((row) => {
                                            const t = comparison.target
                                                ? comparison.target[row.key]
                                                : null;
                                            const b = comparison.baseline
                                                ? comparison.baseline[row.key]
                                                : null;
                                            const delta =
                                                t !== null && b !== null
                                                    ? t - b
                                                    : null;
                                            return (
                                                <tr
                                                    key={row.key}
                                                    className="border-b border-border/60 last:border-0"
                                                >
                                                    <td className="py-2.5 pr-2 font-semibold text-foreground">
                                                        {row.label}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right font-bold tabular-nums">
                                                        {t !== null
                                                            ? row.formatValue(t)
                                                            : "—"}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right text-muted tabular-nums">
                                                        {b !== null
                                                            ? row.formatValue(b)
                                                            : "—"}
                                                    </td>
                                                    <td className="py-2.5 pl-2 text-right">
                                                        <DeltaBadge
                                                            delta={delta}
                                                            higherIsBetter={
                                                                row.higherIsBetter
                                                            }
                                                            formatAbs={
                                                                row.formatAbs
                                                            }
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <p className="text-xs text-muted">
                                {comparison.baselineDetail}. Multi-session
                                baselines (previous, last 7, all-time) use
                                sessions completed before the selected session,
                                so a session is never compared against itself.
                                Rates are shown in percentage points (pp).
                            </p>
                        </div>
                    </section>

                    {/* Trend charts */}
                    <section className="rounded-2xl border border-border bg-surface p-4 shadow-surface sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
                                    <Award className="size-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                                        Trend lines over sessions
                                    </h3>
                                    <p className="text-xs text-muted">
                                        Track speed, hit rate, false alarms, and
                                        overall score together
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 text-xs font-semibold">
                                    {(
                                        [
                                            [10, "Last 10"],
                                            [25, "Last 25"],
                                            ["all", "All"],
                                        ] as const
                                    ).map(([value, label]) => (
                                        <button
                                            key={String(value)}
                                            type="button"
                                            onClick={() => setRange(value)}
                                            className={cn(
                                                "rounded-md px-2.5 py-1.5 transition-colors",
                                                range === value
                                                    ? "bg-surface text-foreground shadow-surface"
                                                    : "text-muted hover:text-foreground",
                                            )}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                {history.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIncludeLive((v) => !v)
                                        }
                                        className={cn(
                                            "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                                            includeLive
                                                ? "border-accent bg-accent-soft text-accent-soft-foreground"
                                                : "border-border bg-surface text-muted",
                                        )}
                                    >
                                        {includeLive
                                            ? "✓ Live session"
                                            : "Include live"}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <LineChart
                                title="Avg reaction time (ms) · correct decisions"
                                points={rtPoints}
                                formatValue={(v) => `${Math.round(v)}`}
                                colorVar="var(--accent)"
                                domainFloor={0}
                                minSpan={80}
                                padRatio={0.2}
                                baselineValue={
                                    completedBaseline.avgReactionTime
                                }
                                baselineLabel="All-time avg"
                                footer={`Latest: ${formatMs(lastNonNull(rtPoints))}`}
                            />
                            <LineChart
                                title="Hit rate"
                                points={hitRatePoints}
                                formatValue={(v) => `${Math.round(v * 100)}%`}
                                colorVar="var(--success)"
                                domainFloor={0}
                                domainCeiling={1}
                                minSpan={0.25}
                                padRatio={0.2}
                                baselineValue={mean(
                                    sortedSessions
                                        .map((s) =>
                                            s.summary.validOpportunities > 0
                                                ? s.summary.hitRate
                                                : null,
                                        )
                                        .filter((v): v is number => v !== null),
                                )}
                                baselineLabel="Avg"
                                footer={`Latest: ${formatPercent(lastNonNull(hitRatePoints))}`}
                            />
                            <LineChart
                                title="False alarm rate"
                                points={faRatePoints}
                                formatValue={(v) => `${Math.round(v * 100)}%`}
                                colorVar="var(--danger)"
                                domainFloor={0}
                                domainCeiling={1}
                                minSpan={0.2}
                                padRatio={0.2}
                                baselineValue={mean(
                                    sortedSessions
                                        .map((s) =>
                                            s.summary.nonOpportunities > 0
                                                ? s.summary.falseAlarmRate
                                                : null,
                                        )
                                        .filter((v): v is number => v !== null),
                                )}
                                baselineLabel="Avg"
                                footer={`Latest: ${formatPercent(lastNonNull(faRatePoints))}`}
                            />
                            <LineChart
                                title="Session performance score (0–100)"
                                points={scorePoints}
                                formatValue={(v) => `${Math.round(v)}`}
                                colorVar="var(--accent)"
                                fixedMin={0}
                                fixedMax={100}
                                minSpan={100}
                                baselineValue={completedBaseline.score}
                                baselineLabel="All-time avg"
                                footer={`Latest: ${
                                    lastNonNull(scorePoints) !== null
                                        ? Math.round(lastNonNull(scorePoints)!)
                                        : "—"
                                }`}
                            />
                        </div>
                        <p className="mt-3 text-xs text-muted">
                            Reaction time is averaged over correct decisions
                            (hits + correct rejections) and its hover tooltip
                            includes hit rate and accuracy so speed is never
                            read in isolation.
                        </p>
                    </section>
                </>
            )}
        </div>
    );
};
