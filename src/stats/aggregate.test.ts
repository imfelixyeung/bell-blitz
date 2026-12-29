import { describe, expect, test } from "bun:test";
import {
    aggregateSummaries,
    describeSessionOption,
    resolveScopeData,
} from "./aggregate";
import { computeSummary } from "./compute";
import type { CardEvent, SessionRecord } from "./types";
import {
    boardFromCounts,
    card,
    fiveBoardApple,
    makeEvent,
    makeSession,
    nonFiveBoard,
} from "./test-fixtures";

const generateGroupEvents = (
    count: number,
    seed: number,
    baseTime: number,
): CardEvent[] => {
    const boards = [
        fiveBoardApple(),
        nonFiveBoard(2),
        boardFromCounts({ banana: 3, grape: 1 }), // total 4, non-five
        boardFromCounts({ avocado: 5, apple: 2 }), // avocado five
        [card("grape", 4)], // near-4 trap
    ];
    return Array.from({ length: count }, (_, i) => {
        const board = boards[(i + seed) % boards.length]!;
        const validOpp = board.reduce((sum, c) => sum + c.count, 0);
        void validOpp;
        // Deterministic mixed press pattern producing all 4 outcomes.
        const mode = (i * 7 + seed * 3) % 10;
        const userPressed = mode < 5;
        const reactionTime = baseTime + ((i * 29 + seed * 17) % 160) - 80;
        return makeEvent({
            visibleCards: board,
            userPressed,
            reactionTime: Math.max(50, reactionTime),
            timestamp: 1_700_000_000_000 + seed * 1_000_000 + i * 2000,
        });
    });
};

describe("aggregateSummaries (summary-only pooling)", () => {
    test("matches pooled computeSummary counts, rates, mean, stdDev, histogram and fastest times", () => {
        const sizes = [13, 27, 8, 41];
        const groups = sizes.map((n, idx) =>
            computeSummary(generateGroupEvents(n, idx + 1, 300 + idx * 90)),
        );
        // Include an empty summary to verify it is ignored safely.
        groups.push(computeSummary([]));

        const allEvents = sizes.flatMap((n, idx) =>
            generateGroupEvents(n, idx + 1, 300 + idx * 90),
        );
        const pooled = computeSummary(allEvents);
        const agg = aggregateSummaries(groups);

        expect(agg.totalCards).toBe(pooled.totalCards);
        expect(agg.validOpportunities).toBe(pooled.validOpportunities);
        expect(agg.nonOpportunities).toBe(pooled.nonOpportunities);
        expect(agg.hits).toBe(pooled.hits);
        expect(agg.misses).toBe(pooled.misses);
        expect(agg.falseAlarms).toBe(pooled.falseAlarms);
        expect(agg.correctRejections).toBe(pooled.correctRejections);
        expect(agg.correctCount).toBe(pooled.correctCount);

        expect(agg.hitRate).toBeCloseTo(pooled.hitRate, 9);
        expect(agg.missRate).toBeCloseTo(pooled.missRate, 9);
        expect(agg.falseAlarmRate).toBeCloseTo(pooled.falseAlarmRate, 9);
        expect(agg.correctRejectionRate).toBeCloseTo(
            pooled.correctRejectionRate,
            9,
        );
        expect(agg.overallAccuracy).toBeCloseTo(pooled.overallAccuracy, 9);
        expect(agg.avgReactionTime!).toBeCloseTo(pooled.avgReactionTime!, 9);
        expect(agg.stdDevReactionTime!).toBeCloseTo(
            pooled.stdDevReactionTime!,
            9,
        );
        expect(agg.consistencyCv!).toBeCloseTo(pooled.consistencyCv!, 9);
        expect(agg.avgHitReactionTime!).toBeCloseTo(
            pooled.avgHitReactionTime!,
            9,
        );
        expect(agg.fastestReactionTime).toBe(pooled.fastestReactionTime);
        expect(agg.fastestHitReactionTime).toBe(pooled.fastestHitReactionTime);
        expect(agg.histogram).toEqual(pooled.histogram);
        // Score is computed from pooled metrics -> within 1 pt of raw pooled score.
        expect(Math.abs(agg.score - pooled.score)).toBeLessThanOrEqual(1);
    });

    test("handles empty list and single-correct-decision group", () => {
        const empty = aggregateSummaries([]);
        expect(empty).toEqual(computeSummary([]));

        const single = makeEvent({
            visibleCards: fiveBoardApple(),
            userPressed: true,
            reactionTime: 412,
        });
        const agg = aggregateSummaries([computeSummary([single])]);
        expect(agg.correctCount).toBe(1);
        expect(agg.avgReactionTime).toBe(412);
        expect(agg.stdDevReactionTime).toBe(0);
        expect(agg.consistencyCv).toBe(0);
    });
});

describe("resolveScopeData", () => {
    const sessions: SessionRecord[] = Array.from({ length: 10 }, (_, idx) => {
        const n = idx + 1;
        const events = generateGroupEvents(12 + n, n, 350 + n * 10);
        const session = makeSession(events, {
            id: `sess-${n}`,
            number: n,
            startedAt: 1_700_000_000_000 + n * 1_000_000,
            endedAt: 1_700_000_000_000 + n * 1_000_000 + 60_000,
        });
        return session;
    });
    // Pass shuffled input to ensure resolver sorts chronologically.
    const shuffled = [...sessions].reverse();
    const liveEvents = generateGroupEvents(6, 99, 420);

    test("current scope returns live summary and events", () => {
        const data = resolveScopeData(
            "current",
            shuffled,
            liveEvents,
            1_700_000_999_000,
        );
        expect(data.key).toBe("current");
        expect(data.isLive).toBe(true);
        expect(data.summary).toEqual(computeSummary(liveEvents));
        expect(data.events).toBe(liveEvents);
        expect(data.sessionCount).toBe(1);
        expect(data.missingEventLogs).toBe(0);

        const emptyLive = resolveScopeData("current", shuffled, [], 12345);
        expect(emptyLive.summary.totalCards).toBe(0);
        expect(emptyLive.sessionCount).toBe(0);
        expect(emptyLive.isLive).toBe(true);
    });

    test("last7 pools the 7 most recent sessions sorted chronologically", () => {
        const data = resolveScopeData("last7", shuffled, liveEvents, 123);
        expect(data.key).toBe("last7");
        expect(data.isLive).toBe(false);
        expect(data.sessionCount).toBe(7);
        expect(data.sessions.map((s) => s.id)).toEqual([
            "sess-4",
            "sess-5",
            "sess-6",
            "sess-7",
            "sess-8",
            "sess-9",
            "sess-10",
        ]);
        const expectedEvents = sessions.slice(3).flatMap((s) => s.events ?? []);
        expect(data.events).toHaveLength(expectedEvents.length);
        expect(data.summary).toEqual(computeSummary(expectedEvents));
        expect(data.missingEventLogs).toBe(0);
    });

    test("all pools every completed session", () => {
        const data = resolveScopeData("all", shuffled, liveEvents, 123);
        expect(data.sessionCount).toBe(10);
        expect(data.sessions[0]?.id).toBe("sess-1");
        expect(data.summary).toEqual(
            computeSummary(sessions.flatMap((s) => s.events ?? [])),
        );
    });

    test("session id scope returns that exact session", () => {
        const target = sessions[2]!;
        const data = resolveScopeData(target.id, shuffled, liveEvents, 123);
        expect(data.key).toBe(target.id);
        expect(data.label).toBe(`Session #${target.number}`);
        expect(data.isLive).toBe(false);
        expect(data.sessionCount).toBe(1);
        expect(data.summary).toEqual(target.summary);
        expect(data.events).toEqual(target.events!);
        expect(describeSessionOption(target)).toContain(
            `Session #${target.number}`,
        );
        expect(describeSessionOption(target)).toContain(
            `${target.summary.totalCards} cards`,
        );
    });

    test("unknown session id falls back to live (if non-empty) else most recent session else empty live", () => {
        const fallbackLive = resolveScopeData(
            "missing-id",
            shuffled,
            liveEvents,
            777,
        );
        expect(fallbackLive.isLive).toBe(true);
        expect(fallbackLive.key).toBe("current");

        const fallbackLast = resolveScopeData("missing-id", shuffled, [], 777);
        expect(fallbackLast.isLive).toBe(false);
        expect(fallbackLast.key).toBe("sess-10");

        const fallbackEmpty = resolveScopeData("missing-id", [], [], 777);
        expect(fallbackEmpty.isLive).toBe(true);
        expect(fallbackEmpty.summary.totalCards).toBe(0);
    });

    test("mixed missing raw event logs pools exact summary stats and reports missingEventLogs", () => {
        const withoutEvents = (s: SessionRecord): SessionRecord => {
            const { events, ...rest } = s;
            void events;
            return rest;
        };
        // Drop raw events on 3 older sessions (simulating pruning).
        const mixed = [
            withoutEvents(sessions[0]!),
            withoutEvents(sessions[1]!),
            sessions[2]!,
            withoutEvents(sessions[3]!),
            ...sessions.slice(4),
        ];

        const data = resolveScopeData("all", mixed, [], 123);
        expect(data.missingEventLogs).toBe(3);
        expect(data.sessionCount).toBe(10);
        expect(data.sessions.some((s) => s.events !== undefined)).toBe(true);

        const expectedSummary = aggregateSummaries(mixed.map((s) => s.summary));
        expect(data.summary).toEqual(expectedSummary);
        // Summary-based pooling still equals exact pooled raw stats on counts,
        // rates, mean, stdDev and histogram.
        const exactRaw = computeSummary(
            sessions.flatMap((s) => s.events ?? []),
        );
        expect(data.summary.totalCards).toBe(exactRaw.totalCards);
        expect(data.summary.hits).toBe(exactRaw.hits);
        expect(data.summary.falseAlarms).toBe(exactRaw.falseAlarms);
        expect(data.summary.correctRejections).toBe(exactRaw.correctRejections);
        expect(data.summary.avgReactionTime!).toBeCloseTo(
            exactRaw.avgReactionTime!,
            9,
        );
        expect(data.summary.stdDevReactionTime!).toBeCloseTo(
            exactRaw.stdDevReactionTime!,
            9,
        );
        expect(data.summary.histogram).toEqual(exactRaw.histogram);

        // Single session whose events were pruned: uses stored summary, flags missing.
        const prunedOnly = resolveScopeData(sessions[0]!.id, mixed, [], 123);
        expect(prunedOnly.missingEventLogs).toBe(1);
        expect(prunedOnly.summary).toEqual(sessions[0]!.summary);
        expect(prunedOnly.events).toEqual([]);

        // last7 also reports missing logs inside its window.
        const last7Mixed = [
            ...sessions.slice(0, 4),
            withoutEvents(sessions[4]!),
            ...sessions.slice(5),
        ];
        const last7 = resolveScopeData("last7", last7Mixed, [], 123);
        expect(last7.sessionCount).toBe(7);
        expect(last7.missingEventLogs).toBe(1);
    });
});
