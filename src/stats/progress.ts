import { mean } from "./compute";
import type {
    BaselineMetrics,
    ComparisonKind,
    ComparisonResult,
    PersonalBestMetric,
    PersonalBests,
    SessionRecord,
    SessionSummary,
} from "./types";

export const MIN_QUALIFYING_CARDS = 10;

export const COMPARISON_OPTIONS: {
    kind: ComparisonKind;
    label: string;
    shortLabel: string;
}[] = [
    { kind: "previous", label: "Previous session", shortLabel: "Previous" },
    { kind: "last7", label: "Last 7 sessions", shortLabel: "Last 7" },
    { kind: "allTime", label: "All-time average", shortLabel: "All-time" },
    { kind: "first", label: "First session", shortLabel: "First" },
];

/** Convert a single session summary into comparable baseline metrics. */
export const summaryToMetrics = (
    summary: SessionSummary,
    sessionCount = 1,
): BaselineMetrics => ({
    sessionCount,
    avgReactionTime: summary.totalCards > 0 ? summary.avgReactionTime : null,
    hitRate: summary.validOpportunities > 0 ? summary.hitRate : null,
    falseAlarmRate:
        summary.nonOpportunities > 0 ? summary.falseAlarmRate : null,
    correctRejectionRate:
        summary.nonOpportunities > 0 ? summary.correctRejectionRate : null,
    overallAccuracy: summary.totalCards > 0 ? summary.overallAccuracy : null,
    score: summary.totalCards > 0 ? summary.score : null,
});

/** Average per-session metrics across multiple sessions (skips undefined rates). */
export const computeBaselineMetrics = (
    summaries: SessionSummary[],
): BaselineMetrics => {
    const nonEmpty = summaries.filter((s) => s.totalCards > 0);
    const definedOrNull = (values: (number | null)[]) =>
        mean(values.filter((v): v is number => v !== null));

    return {
        sessionCount: summaries.length,
        avgReactionTime: definedOrNull(summaries.map((s) => s.avgReactionTime)),
        hitRate: definedOrNull(
            summaries.map((s) => (s.validOpportunities > 0 ? s.hitRate : null)),
        ),
        falseAlarmRate: definedOrNull(
            summaries.map((s) =>
                s.nonOpportunities > 0 ? s.falseAlarmRate : null,
            ),
        ),
        correctRejectionRate: definedOrNull(
            summaries.map((s) =>
                s.nonOpportunities > 0 ? s.correctRejectionRate : null,
            ),
        ),
        overallAccuracy: definedOrNull(nonEmpty.map((s) => s.overallAccuracy)),
        score: definedOrNull(nonEmpty.map((s) => s.score)),
    };
};

/**
 * Build a comparison between a target session and a historical baseline.
 * Multi-session baselines ("previous", "last7", "allTime") use completed
 * sessions prior to the target so a session is never compared against itself.
 * "first" always refers to the very first recorded session (unless the target
 * itself is the first session).
 *
 * Pass target = { id: null, summary: liveSummary } to compare the live session.
 */
export const computeComparison = (
    sessions: SessionRecord[],
    target: { id: string | null; summary: SessionSummary | null },
    kind: ComparisonKind,
): ComparisonResult => {
    const sorted = [...sessions].sort(
        (a, b) => a.startedAt - b.startedAt || a.number - b.number,
    );
    const foundIndex =
        target.id === null
            ? sorted.length
            : sorted.findIndex((session) => session.id === target.id);
    const targetPos = foundIndex === -1 ? sorted.length : foundIndex;
    const prior = sorted.slice(0, targetPos);
    const isFirstSessionTarget =
        target.id !== null && sorted[0]?.id === target.id;

    let baseline: BaselineMetrics | null = null;
    let baselineTitle: string;
    let baselineDetail: string;

    if (kind === "previous") {
        const previous = prior[prior.length - 1];
        baselineTitle = previous
            ? `Previous session (#${previous.number})`
            : "Previous session";
        if (previous) {
            baseline = summaryToMetrics(previous.summary);
            baselineDetail = `${previous.summary.totalCards} cards before the selected session`;
        } else {
            baselineDetail = "No earlier completed session to compare against";
        }
    } else if (kind === "last7") {
        const lastSeven = prior.slice(-7);
        baselineTitle = "Last 7 sessions";
        if (lastSeven.length > 0) {
            baseline = computeBaselineMetrics(
                lastSeven.map((session) => session.summary),
            );
            baselineDetail = `Average of ${lastSeven.length} session${
                lastSeven.length === 1 ? "" : "s"
            } prior to the selected session`;
        } else {
            baselineDetail = "No earlier completed sessions yet";
        }
    } else if (kind === "allTime") {
        baselineTitle = "All-time average";
        if (prior.length > 0) {
            baseline = computeBaselineMetrics(
                prior.map((session) => session.summary),
            );
            baselineDetail = `Average of ${prior.length} session${
                prior.length === 1 ? "" : "s"
            } prior to the selected session`;
        } else {
            baselineDetail = "No earlier completed sessions yet";
        }
    } else {
        const first = sorted[0];
        baselineTitle = first
            ? `First session (#${first.number})`
            : "First session";
        if (first && !isFirstSessionTarget) {
            baseline = summaryToMetrics(first.summary);
            baselineDetail = `${first.summary.totalCards} cards in your very first recorded session`;
        } else if (first && isFirstSessionTarget) {
            baselineDetail = "The selected session is your first session";
        } else {
            baselineDetail = "No completed sessions recorded yet";
        }
    }

    const targetMetrics =
        target.summary && target.summary.totalCards > 0
            ? summaryToMetrics(target.summary)
            : null;

    return {
        kind,
        target: targetMetrics,
        baseline,
        baselineTitle,
        baselineDetail,
    };
};

export type PersonalBestSource = {
    number: number;
    startedAt: number;
    summary: SessionSummary;
};

/**
 * Personal bests across sessions. Session-average reaction and accuracy use a
 * minimum card count (10 by default) so a single lucky 200 ms answer or 1/1 round
 * does not become an unrepresentative record. Falls back to smaller sessions if
 * no session has reached the threshold yet.
 */
export const computePersonalBests = (
    sources: PersonalBestSource[],
    minQualifyingCards = MIN_QUALIFYING_CARDS,
): PersonalBests => {
    const nonEmpty = sources.filter((s) => s.summary.totalCards > 0);
    const qualifying = nonEmpty.filter(
        (s) => s.summary.totalCards >= minQualifyingCards,
    );
    const usedFallbackThreshold =
        qualifying.length === 0 && nonEmpty.length > 0;
    const pool = qualifying.length > 0 ? qualifying : nonEmpty;

    let bestAvgReaction: PersonalBestMetric | null = null;
    for (const item of pool) {
        const value = item.summary.avgReactionTime;
        if (value === null) continue;
        if (bestAvgReaction === null || value < bestAvgReaction.value) {
            bestAvgReaction = {
                value,
                sessionNumber: item.number,
                startedAt: item.startedAt,
            };
        }
    }

    let bestAccuracy: PersonalBestMetric | null = null;
    let bestScore: PersonalBestMetric | null = null;
    for (const item of pool) {
        if (
            bestAccuracy === null ||
            item.summary.overallAccuracy > bestAccuracy.value
        ) {
            bestAccuracy = {
                value: item.summary.overallAccuracy,
                sessionNumber: item.number,
                startedAt: item.startedAt,
            };
        }
        if (bestScore === null || item.summary.score > bestScore.value) {
            bestScore = {
                value: item.summary.score,
                sessionNumber: item.number,
                startedAt: item.startedAt,
            };
        }
    }

    let fastestSingleReaction: PersonalBestMetric | null = null;
    for (const item of sources) {
        const value = item.summary.fastestReactionTime;
        if (value === null) continue;
        if (
            fastestSingleReaction === null ||
            value < fastestSingleReaction.value
        ) {
            fastestSingleReaction = {
                value,
                sessionNumber: item.number,
                startedAt: item.startedAt,
            };
        }
    }

    return {
        bestAvgReaction,
        bestAccuracy,
        bestScore,
        fastestSingleReaction,
        minQualifyingCards,
        usedFallbackThreshold,
    };
};
