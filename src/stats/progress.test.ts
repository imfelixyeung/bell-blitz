import { describe, expect, test } from "bun:test";
import { computeSummary } from "./compute";
import {
    MIN_QUALIFYING_CARDS,
    computeBaselineMetrics,
    computeComparison,
    computePersonalBests,
    summaryToMetrics,
} from "./progress";
import {
    fiveBoardApple,
    makeEvent,
    makeSession,
    nonFiveBoard,
} from "./test-fixtures";
import type { CardEvent, SessionRecord, SessionSummary } from "./types";

const buildEvents = (
    count: number,
    options: {
        hitRateTarget?: number;
        baseTime?: number;
        timeSpread?: number;
        seed?: number;
    } = {},
): CardEvent[] => {
    const {
        hitRateTarget = 0.8,
        baseTime = 400,
        timeSpread = 20,
        seed = 1,
    } = options;
    const events: CardEvent[] = [];
    for (let i = 0; i < count; i += 1) {
        const isOpp = i % 2 === 0;
        const pseudo = ((i * 37 + seed * 13) % 100) / 100;
        const shouldPress = isOpp
            ? pseudo < hitRateTarget
            : pseudo > hitRateTarget;
        const userPressed = isOpp ? shouldPress : !shouldPress;
        // Explicitly make hit behavior deterministic: use hitRateTarget as fraction.
        const press = isOpp
            ? (i * 7 + seed) % 10 < hitRateTarget * 10
            : (i * 3 + seed) % 10 < (1 - hitRateTarget) * 10;
        void userPressed;
        events.push(
            makeEvent({
                visibleCards: isOpp ? fiveBoardApple() : nonFiveBoard(2),
                userPressed: press,
                reactionTime: baseTime + ((i % 5) - 2) * timeSpread,
                timestamp: 1_700_000_000_000 + seed * 100_000 + i * 1000,
            }),
        );
    }
    return events;
};

const makeNumberedSession = (
    n: number,
    opts: {
        count?: number;
        hitRate?: number;
        baseTime?: number;
        timeSpread?: number;
    } = {},
): SessionRecord => {
    const {
        count = 20,
        hitRate = 0.8,
        baseTime = 500 - n * 20,
        timeSpread = 20,
    } = opts;
    const events = buildEvents(count, {
        hitRateTarget: hitRate,
        baseTime,
        timeSpread,
        seed: n,
    }).map((e) => ({
        ...e,
        timestamp: 1_700_000_000_000 + n * 1_000_000 + (e.timestamp % 1000),
    }));
    return makeSession(events, {
        id: `s${n}`,
        number: n,
        startedAt: 1_700_000_000_000 + n * 1_000_000,
        endedAt: 1_700_000_000_000 + n * 1_000_000 + 60_000,
    });
};

describe("baseline metrics", () => {
    test("summaryToMetrics returns null for undefined rate denominators", () => {
        const onlyNonOpp = computeSummary(
            Array.from({ length: 5 }, () =>
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: 300,
                }),
            ),
        );
        const m = summaryToMetrics(onlyNonOpp);
        expect(m.hitRate).toBeNull();
        expect(m.falseAlarmRate).toBeCloseTo(0);
        expect(m.correctRejectionRate).toBeCloseTo(1);
        expect(m.avgReactionTime).toBeCloseTo(300);
    });

    test("computeBaselineMetrics skips sessions missing a given rate denominator", () => {
        const onlyOpp = computeSummary(
            Array.from({ length: 4 }, (_, i) =>
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 300 + i * 10,
                }),
            ),
        );
        const mixed = computeSummary([
            ...Array.from({ length: 4 }, () =>
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 400,
                }),
            ),
            ...Array.from({ length: 4 }, () =>
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: 400,
                }),
            ),
        ]);
        const baseline = computeBaselineMetrics([onlyOpp, mixed]);
        // onlyOpp has no nonOpportunities, so FA rate baseline comes solely from mixed (0).
        expect(baseline.falseAlarmRate).toBeCloseTo(0);
        expect(baseline.sessionCount).toBe(2);
        expect(baseline.avgReactionTime).not.toBeNull();
    });
});

describe("computeComparison", () => {
    const s1 = makeNumberedSession(1, { baseTime: 500 });
    const s2 = makeNumberedSession(2, { baseTime: 450 });
    const s3 = makeNumberedSession(3, { baseTime: 400 });
    const s4 = makeNumberedSession(4, { baseTime: 380 });
    // Deliberately shuffled array to test internal chronological sorting.
    const sessions = [s3, s1, s4, s2];

    test("previous uses the session immediately prior to the target (never itself)", () => {
        const cmp = computeComparison(
            sessions,
            { id: s3.id, summary: s3.summary },
            "previous",
        );
        expect(cmp.baselineTitle).toBe("Previous session (#2)");
        expect(cmp.baseline?.avgReactionTime).toBeCloseTo(
            s2.summary.avgReactionTime!,
        );
        expect(cmp.target?.avgReactionTime).toBeCloseTo(
            s3.summary.avgReactionTime!,
        );
    });

    test("first session has no previous session", () => {
        const cmp = computeComparison(
            sessions,
            { id: s1.id, summary: s1.summary },
            "previous",
        );
        expect(cmp.baseline).toBeNull();
        expect(cmp.baselineDetail).toContain("No earlier");
    });

    test("last7 and allTime average prior sessions strictly before the target", () => {
        const cmpLast7 = computeComparison(
            sessions,
            { id: s3.id, summary: s3.summary },
            "last7",
        );
        expect(cmpLast7.baseline?.sessionCount).toBe(2); // s1 and s2 only
        expect(cmpLast7.baseline?.avgReactionTime).toBeCloseTo(
            (s1.summary.avgReactionTime! + s2.summary.avgReactionTime!) / 2,
        );

        const cmpAll = computeComparison(
            sessions,
            { id: s4.id, summary: s4.summary },
            "allTime",
        );
        expect(cmpAll.baseline?.sessionCount).toBe(3); // s1, s2, s3
    });

    test("first baseline compares against first session, and explains when target is first", () => {
        const cmpForS4 = computeComparison(
            sessions,
            { id: s4.id, summary: s4.summary },
            "first",
        );
        expect(cmpForS4.baseline?.avgReactionTime).toBeCloseTo(
            s1.summary.avgReactionTime!,
        );

        const cmpForS1 = computeComparison(
            sessions,
            { id: s1.id, summary: s1.summary },
            "first",
        );
        expect(cmpForS1.baseline).toBeNull();
        expect(cmpForS1.baselineDetail).toContain("first session");
    });

    test("live target (id null) compares against all completed sessions", () => {
        const liveSummary = computeSummary(buildEvents(20, { baseTime: 350 }));
        const cmpPrev = computeComparison(
            sessions,
            { id: null, summary: liveSummary },
            "previous",
        );
        expect(cmpPrev.baseline?.avgReactionTime).toBeCloseTo(
            s4.summary.avgReactionTime!,
        );

        const cmpAll = computeComparison(
            sessions,
            { id: null, summary: liveSummary },
            "allTime",
        );
        expect(cmpAll.baseline?.sessionCount).toBe(4);

        const cmpFirst = computeComparison(
            sessions,
            { id: null, summary: liveSummary },
            "first",
        );
        expect(cmpFirst.baseline?.avgReactionTime).toBeCloseTo(
            s1.summary.avgReactionTime!,
        );
    });

    test("null target metrics when target has zero cards", () => {
        const cmp = computeComparison(
            sessions,
            { id: null, summary: computeSummary([]) },
            "previous",
        );
        expect(cmp.target).toBeNull();
        expect(cmp.baseline).not.toBeNull();
    });
});

describe("computePersonalBests", () => {
    test("session-average PBs respect min qualifying cards, fastest single does not", () => {
        const shortLucky = makeNumberedSession(1, {
            count: 4,
            baseTime: 150,
            hitRate: 1,
            timeSpread: 1,
        });
        const fullSlow = makeNumberedSession(2, {
            count: 20,
            baseTime: 450,
            hitRate: 0.8,
        });
        const pb = computePersonalBests([
            {
                number: shortLucky.number,
                startedAt: shortLucky.startedAt,
                summary: shortLucky.summary,
            },
            {
                number: fullSlow.number,
                startedAt: fullSlow.startedAt,
                summary: fullSlow.summary,
            },
        ]);

        expect(pb.minQualifyingCards).toBe(MIN_QUALIFYING_CARDS);
        expect(pb.usedFallbackThreshold).toBe(false);
        expect(pb.bestAvgReaction?.sessionNumber).toBe(2);
        expect(pb.bestAvgReaction?.value).toBeCloseTo(
            fullSlow.summary.avgReactionTime!,
        );
        expect(pb.fastestSingleReaction?.sessionNumber).toBe(1);
        expect(pb.fastestSingleReaction?.value).toBeCloseTo(
            shortLucky.summary.fastestReactionTime!,
        );
    });

    test("falls back to smaller sessions when none qualify, and flags it", () => {
        const s1 = makeNumberedSession(1, { count: 5, baseTime: 500 });
        const s2 = makeNumberedSession(2, { count: 6, baseTime: 300 });
        const pb = computePersonalBests([
            {
                number: s1.number,
                startedAt: s1.startedAt,
                summary: s1.summary,
            },
            {
                number: s2.number,
                startedAt: s2.startedAt,
                summary: s2.summary,
            },
        ]);
        expect(pb.usedFallbackThreshold).toBe(true);
        expect(pb.bestAvgReaction?.sessionNumber).toBe(2);
    });

    test("empty sources return null personal bests without throwing", () => {
        const pb = computePersonalBests([]);
        expect(pb.bestAvgReaction).toBeNull();
        expect(pb.bestAccuracy).toBeNull();
        expect(pb.bestScore).toBeNull();
        expect(pb.fastestSingleReaction).toBeNull();
        expect(pb.usedFallbackThreshold).toBe(false);
    });

    test("ignores zero-card sessions", () => {
        const emptySummary: SessionSummary = computeSummary([]);
        const pb = computePersonalBests([
            { number: 1, startedAt: 1, summary: emptySummary },
        ]);
        expect(pb.bestAvgReaction).toBeNull();
        expect(pb.bestAccuracy).toBeNull();
        expect(pb.usedFallbackThreshold).toBe(false);
    });
});
