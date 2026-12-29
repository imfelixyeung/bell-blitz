import { computeScoreBreakdown, computeSummary } from "./compute";
import type {
    CardEvent,
    HistogramCounts,
    SessionRecord,
    SessionSummary,
} from "./types";

/**
 * Combine multiple session summaries into one pooled summary.
 * When raw events are available on every session, prefer pooling raw events via
 * `computeSummary` directly (exact medians). This function is the fallback for
 * older sessions whose raw event logs were pruned; count, rate, mean, and
 * standard-deviation pooling remain mathematically exact.
 */
export const aggregateSummaries = (
    summaries: SessionSummary[],
): SessionSummary => {
    const nonEmpty = summaries.filter((s) => s.totalCards > 0);
    const sum = (pick: (s: SessionSummary) => number) =>
        nonEmpty.reduce((acc, s) => acc + pick(s), 0);

    const totalCards = sum((s) => s.totalCards);
    const validOpportunities = sum((s) => s.validOpportunities);
    const nonOpportunities = sum((s) => s.nonOpportunities);
    const hits = sum((s) => s.hits);
    const misses = sum((s) => s.misses);
    const falseAlarms = sum((s) => s.falseAlarms);
    const correctRejections = sum((s) => s.correctRejections);
    const correctCount = sum((s) => s.correctCount);

    const safeRatio = (num: number, denom: number) =>
        denom > 0 ? num / denom : 0;

    const correctGroups = nonEmpty.filter(
        (s) => s.correctCount > 0 && s.avgReactionTime !== null,
    );
    const avgReactionTime =
        correctCount > 0
            ? correctGroups.reduce(
                  (acc, s) => acc + s.correctCount * (s.avgReactionTime ?? 0),
                  0,
              ) / correctCount
            : null;

    let stdDevReactionTime: number | null = null;
    if (avgReactionTime !== null && correctCount > 0) {
        if (correctCount === 1) {
            stdDevReactionTime = 0;
        } else {
            const ss = correctGroups.reduce((acc, s) => {
                const n = s.correctCount;
                const m = s.avgReactionTime ?? 0;
                const varianceTerm =
                    n > 1 ? (n - 1) * (s.stdDevReactionTime ?? 0) ** 2 : 0;
                return acc + varianceTerm + n * (m - avgReactionTime) ** 2;
            }, 0);
            stdDevReactionTime = Math.sqrt(ss / (correctCount - 1));
        }
    }

    const consistencyCv =
        avgReactionTime !== null &&
        avgReactionTime > 0 &&
        stdDevReactionTime !== null
            ? stdDevReactionTime / avgReactionTime
            : null;

    const hitGroups = nonEmpty.filter(
        (s) => s.hits > 0 && s.avgHitReactionTime !== null,
    );
    const avgHitReactionTime =
        hits > 0
            ? hitGroups.reduce(
                  (acc, s) => acc + s.hits * (s.avgHitReactionTime ?? 0),
                  0,
              ) / hits
            : null;

    const histogram = nonEmpty.reduce<HistogramCounts>(
        (acc, s) => {
            for (let i = 0; i < 5; i += 1) {
                acc[i] = (acc[i] ?? 0) + (s.histogram[i] ?? 0);
            }
            return acc;
        },
        [0, 0, 0, 0, 0],
    );

    const medianPool: number[] = [];
    for (const s of correctGroups) {
        if (s.medianReactionTime !== null) {
            for (let i = 0; i < s.correctCount; i += 1) {
                medianPool.push(s.medianReactionTime);
            }
        }
    }
    medianPool.sort((a, b) => a - b);
    const medianReactionTime =
        medianPool.length === 0
            ? null
            : medianPool.length % 2 === 1
              ? medianPool[Math.floor(medianPool.length / 2)]!
              : (medianPool[medianPool.length / 2 - 1]! +
                    medianPool[medianPool.length / 2]!) /
                2;

    const fastestPool = nonEmpty
        .map((s) => s.fastestReactionTime)
        .filter((v): v is number => v !== null);
    const fastestHitPool = nonEmpty
        .map((s) => s.fastestHitReactionTime)
        .filter((v): v is number => v !== null);

    const base = {
        totalCards,
        validOpportunities,
        nonOpportunities,
        hits,
        misses,
        falseAlarms,
        correctRejections,
        correctCount,
        hitRate: safeRatio(hits, validOpportunities),
        missRate: safeRatio(misses, validOpportunities),
        falseAlarmRate: safeRatio(falseAlarms, nonOpportunities),
        correctRejectionRate: safeRatio(correctRejections, nonOpportunities),
        overallAccuracy: safeRatio(correctCount, totalCards),
        avgReactionTime,
        medianReactionTime,
        stdDevReactionTime,
        consistencyCv,
        avgHitReactionTime,
        fastestReactionTime:
            fastestPool.length > 0 ? Math.min(...fastestPool) : null,
        fastestHitReactionTime:
            fastestHitPool.length > 0 ? Math.min(...fastestHitPool) : null,
        histogram,
    };

    return {
        ...base,
        score: computeScoreBreakdown(base).total,
    };
};

export type ScopedStatsData = {
    key: string;
    label: string;
    sublabel: string;
    summary: SessionSummary;
    /** Pooled raw events for detailed breakdowns (may be partial if pruned). */
    events: CardEvent[];
    isLive: boolean;
    sessionCount: number;
    /** Number of sessions in scope whose raw event log is not retained. */
    missingEventLogs: number;
    sessions: SessionRecord[];
};

const formatDateTime = (timestamp: number) =>
    new Date(timestamp).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

export const describeSessionOption = (session: SessionRecord) =>
    `Session #${session.number} · ${session.summary.totalCards} cards · ${formatDateTime(
        session.startedAt,
    )}`;

export const buildSessionScopedData = (
    session: SessionRecord,
): ScopedStatsData => {
    const events = session.events ?? [];
    const hasAllEvents = session.events !== undefined;
    return {
        key: session.id,
        label: `Session #${session.number}`,
        sublabel: `${describeSessionOption(session)} · ${formatDateTime(
            session.endedAt,
        )} finished`,
        summary:
            hasAllEvents && events.length > 0
                ? computeSummary(events)
                : session.summary,
        events,
        isLive: false,
        sessionCount: 1,
        missingEventLogs: hasAllEvents ? 0 : 1,
        sessions: [session],
    };
};

export const buildLiveScopedData = (
    liveEvents: CardEvent[],
    sessionStartedAt: number,
): ScopedStatsData => ({
    key: "current",
    label: "Current session (live)",
    sublabel:
        liveEvents.length > 0
            ? `In progress · ${liveEvents.length} cards answered · started ${formatDateTime(
                  sessionStartedAt,
              )}`
            : "Live session · no answers recorded yet",
    summary: computeSummary(liveEvents),
    events: liveEvents,
    isLive: true,
    sessionCount: liveEvents.length > 0 ? 1 : 0,
    missingEventLogs: 0,
    sessions: [],
});

export const buildAggregateScopedData = (
    key: "last7" | "all",
    scopedSessions: SessionRecord[],
): ScopedStatsData => {
    const label =
        key === "last7" ? "Last 7 sessions" : "All completed sessions";
    const missingEventLogs = scopedSessions.filter(
        (s) => s.events === undefined,
    ).length;
    const allHaveEvents = missingEventLogs === 0;
    const events = scopedSessions.flatMap((s) => s.events ?? []);
    const summaries = scopedSessions.map((s) => s.summary);

    const summary = allHaveEvents
        ? computeSummary(events)
        : aggregateSummaries(summaries);

    return {
        key,
        label,
        sublabel: `${scopedSessions.length} session${
            scopedSessions.length === 1 ? "" : "s"
        } pooled · ${summary.totalCards} total cards`,
        summary,
        events,
        isLive: false,
        sessionCount: scopedSessions.length,
        missingEventLogs,
        sessions: scopedSessions,
    };
};

export const resolveScopeData = (
    scopeKey: string,
    sessions: SessionRecord[],
    liveEvents: CardEvent[],
    sessionStartedAt: number,
): ScopedStatsData => {
    const sorted = [...sessions].sort(
        (a, b) => a.startedAt - b.startedAt || a.number - b.number,
    );

    if (scopeKey === "current") {
        return buildLiveScopedData(liveEvents, sessionStartedAt);
    }
    if (scopeKey === "last7") {
        return buildAggregateScopedData("last7", sorted.slice(-7));
    }
    if (scopeKey === "all") {
        return buildAggregateScopedData("all", sorted);
    }
    const found = sorted.find((s) => s.id === scopeKey);
    if (found) return buildSessionScopedData(found);

    // Requested session id no longer exists — fall back sensibly.
    if (liveEvents.length > 0) {
        return buildLiveScopedData(liveEvents, sessionStartedAt);
    }
    const last = sorted[sorted.length - 1];
    return last
        ? buildSessionScopedData(last)
        : buildLiveScopedData(liveEvents, sessionStartedAt);
};
