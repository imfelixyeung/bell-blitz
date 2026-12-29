import { describe, expect, test } from "bun:test";
import type { Card } from "@/game/deck";
import {
    REACTION_BUCKET_LABELS,
    computeDifficultyBreakdown,
    computeFruitBreakdown,
    computeReactionDistribution,
    computeScoreBreakdown,
    computeSummary,
    computeTriggerFruits,
    fruitTotals,
    getOutcome,
    getReactionBucketIndex,
    maxFruitTotal,
    mean,
    median,
    stdDev,
    totalVisibleFruits,
} from "./compute";
import type { CardEvent } from "./types";
import {
    boardFromCounts,
    card,
    fiveBoardApple,
    makeEvent,
    nonFiveBoard,
} from "./test-fixtures";

describe("outcome classification & board helpers", () => {
    test("getOutcome maps the four combinations correctly", () => {
        expect(getOutcome({ validOpportunity: true, userPressed: true })).toBe(
            "hit",
        );
        expect(getOutcome({ validOpportunity: true, userPressed: false })).toBe(
            "miss",
        );
        expect(getOutcome({ validOpportunity: false, userPressed: true })).toBe(
            "false_alarm",
        );
        expect(
            getOutcome({ validOpportunity: false, userPressed: false }),
        ).toBe("correct_rejection");
    });

    test("fruitTotals, maxFruitTotal, totalVisibleFruits, computeTriggerFruits", () => {
        const cards = boardFromCounts({ apple: 5, banana: 5, grape: 3 });
        expect(fruitTotals(cards)).toEqual({
            apple: 5,
            avocado: 0,
            banana: 5,
            grape: 3,
        });
        expect(maxFruitTotal(cards)).toBe(5);
        expect(totalVisibleFruits(cards)).toBe(13);
        expect(computeTriggerFruits(cards).sort()).toEqual(["apple", "banana"]);
        expect(maxFruitTotal([])).toBe(0);
        expect(totalVisibleFruits([])).toBe(0);
    });

    test("mean, median (odd/even), and sample stdDev", () => {
        expect(mean([])).toBeNull();
        expect(median([])).toBeNull();
        expect(stdDev([])).toBeNull();
        expect(mean([100, 200, 300])).toBe(200);
        expect(median([400, 100, 300, 200])).toBe(250);
        expect(median([300, 100, 200])).toBe(200);
        expect(stdDev([500])).toBe(0);
        expect(stdDev([100, 300])).toBeCloseTo(Math.sqrt(20_000), 6);
    });
});

describe("histogram boundaries", () => {
    test("exact bucket boundaries are non-overlapping and exhaustive", () => {
        expect(getReactionBucketIndex(0)).toBe(0);
        expect(getReactionBucketIndex(249.99)).toBe(0);
        expect(getReactionBucketIndex(250)).toBe(1);
        expect(getReactionBucketIndex(349.99)).toBe(1);
        expect(getReactionBucketIndex(350)).toBe(2);
        expect(getReactionBucketIndex(449.99)).toBe(2);
        expect(getReactionBucketIndex(450)).toBe(3);
        expect(getReactionBucketIndex(550)).toBe(3);
        expect(getReactionBucketIndex(550.01)).toBe(4);
        expect(getReactionBucketIndex(2000)).toBe(4);
    });

    test("REACTION_BUCKET_LABELS match the required labels", () => {
        expect([...REACTION_BUCKET_LABELS]).toEqual([
            "Under 250 ms",
            "250–350 ms",
            "350–450 ms",
            "450–550 ms",
            "Over 550 ms",
        ]);
    });

    test("histogram counts correct decisions and hits-only mode counts hits", () => {
        const times = [100, 249, 250, 349, 350, 449, 450, 550, 551, 800];
        const events: CardEvent[] = times.map((t, i) =>
            makeEvent({
                // Alternate between five-board and non-five board so we get
                // both correct hits and correct rejections.
                visibleCards: i % 2 === 0 ? fiveBoardApple() : nonFiveBoard(2),
                userPressed: i % 2 === 0,
                reactionTime: t,
            }),
        );
        // Add wrong answers that should be excluded from "correct" histogram.
        events.push(
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: false,
                reactionTime: 120,
            }),
            makeEvent({
                visibleCards: nonFiveBoard(3),
                userPressed: true,
                reactionTime: 150,
            }),
        );

        const summary = computeSummary(events);
        expect(summary.correctCount).toBe(10);
        expect(summary.histogram).toEqual([2, 2, 2, 2, 2]);

        const correctDist = computeReactionDistribution(events, "correct");
        expect(correctDist.count).toBe(10);
        expect(correctDist.buckets.map((b) => b.count)).toEqual([
            2, 2, 2, 2, 2,
        ]);
        expect(correctDist.buckets.map((b) => b.label)).toEqual([
            ...REACTION_BUCKET_LABELS,
        ]);

        const hitsDist = computeReactionDistribution(events, "hits");
        // Even indices 0,2,4,6,8 are hits -> 100, 250, 350, 450, 551.
        expect(hitsDist.count).toBe(5);
        expect(hitsDist.buckets.map((b) => b.count)).toEqual([1, 1, 1, 1, 1]);
    });
});

describe("computeSummary rates & reaction statistics", () => {
    test("confusion counts, rates, and reaction times on correct answers only", () => {
        const events: CardEvent[] = [
            // 3 hits at 200, 300, 400 ms
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: true,
                reactionTime: 200,
            }),
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: true,
                reactionTime: 300,
            }),
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: true,
                reactionTime: 400,
            }),
            // 1 miss at 999 ms (excluded from correct reaction times)
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: false,
                reactionTime: 999,
            }),
            // 1 false alarm at 500 ms (excluded from correct reaction times)
            makeEvent({
                visibleCards: nonFiveBoard(3),
                userPressed: true,
                reactionTime: 500,
            }),
            // 3 correct rejections at 350, 350, 400 ms
            makeEvent({
                visibleCards: nonFiveBoard(1),
                userPressed: false,
                reactionTime: 350,
            }),
            makeEvent({
                visibleCards: nonFiveBoard(2),
                userPressed: false,
                reactionTime: 350,
            }),
            makeEvent({
                visibleCards: nonFiveBoard(4),
                userPressed: false,
                reactionTime: 400,
            }),
        ];

        const s = computeSummary(events);
        expect(s.totalCards).toBe(8);
        expect(s.validOpportunities).toBe(4);
        expect(s.nonOpportunities).toBe(4);
        expect(s.hits).toBe(3);
        expect(s.misses).toBe(1);
        expect(s.falseAlarms).toBe(1);
        expect(s.correctRejections).toBe(3);
        expect(s.correctCount).toBe(6);

        expect(s.hitRate).toBeCloseTo(0.75);
        expect(s.missRate).toBeCloseTo(0.25);
        expect(s.falseAlarmRate).toBeCloseTo(0.25);
        expect(s.correctRejectionRate).toBeCloseTo(0.75);
        expect(s.overallAccuracy).toBeCloseTo(0.75);

        // Correct times: [200, 300, 400, 350, 350, 400] -> mean 333.33, median 350
        expect(s.avgReactionTime).toBeCloseTo(2000 / 6);
        expect(s.medianReactionTime).toBe(350);
        expect(s.avgHitReactionTime).toBeCloseTo(300);
        expect(s.fastestHitReactionTime).toBe(200);
        expect(s.fastestReactionTime).toBe(200);
        expect(s.score).toBeGreaterThan(0);
        expect(s.score).toBeLessThanOrEqual(100);
    });

    test("empty input returns zeroed counts and null times", () => {
        const s = computeSummary([]);
        expect(s.totalCards).toBe(0);
        expect(s.avgReactionTime).toBeNull();
        expect(s.medianReactionTime).toBeNull();
        expect(s.stdDevReactionTime).toBeNull();
        expect(s.score).toBe(0);
        expect(s.histogram).toEqual([0, 0, 0, 0, 0]);
    });
});

describe("performance score gating & weights", () => {
    test("components sum exactly to total and stay within 0..100", () => {
        const cases = [
            {
                totalCards: 40,
                validOpportunities: 20,
                nonOpportunities: 20,
                hitRate: 0.95,
                correctRejectionRate: 0.95,
                overallAccuracy: 0.95,
                avgHitReactionTime: 320,
                consistencyCv: 0.2,
            },
            {
                totalCards: 10,
                validOpportunities: 5,
                nonOpportunities: 5,
                hitRate: 1,
                correctRejectionRate: 1,
                overallAccuracy: 1,
                avgHitReactionTime: 200,
                consistencyCv: 0.1,
            },
            {
                totalCards: 10,
                validOpportunities: 10,
                nonOpportunities: 0,
                hitRate: 1,
                correctRejectionRate: 0,
                overallAccuracy: 1,
                avgHitReactionTime: 260,
                consistencyCv: 0.1,
            },
        ];
        for (const c of cases) {
            const b = computeScoreBreakdown(c);
            expect(b.accuracyPoints + b.speedPoints + b.consistencyPoints).toBe(
                b.total,
            );
            expect(b.total).toBeGreaterThanOrEqual(0);
            expect(b.total).toBeLessThanOrEqual(100);
        }
    });

    test("fast-but-sloppy scores lower than slower-accurate", () => {
        const sloppyFast = computeScoreBreakdown({
            totalCards: 100,
            validOpportunities: 50,
            nonOpportunities: 50,
            hitRate: 0.55,
            correctRejectionRate: 0.55,
            overallAccuracy: 0.55,
            avgHitReactionTime: 220,
            consistencyCv: 0.12,
        });
        const slowerAccurate = computeScoreBreakdown({
            totalCards: 100,
            validOpportunities: 50,
            nonOpportunities: 50,
            hitRate: 0.95,
            correctRejectionRate: 0.95,
            overallAccuracy: 0.95,
            avgHitReactionTime: 480,
            consistencyCv: 0.3,
        });
        expect(slowerAccurate.total).toBeGreaterThan(sloppyFast.total + 20);
    });

    test("degenerate always-skip and always-bell strategies are penalized", () => {
        const alwaysSkip = computeScoreBreakdown({
            totalCards: 40,
            validOpportunities: 20,
            nonOpportunities: 20,
            hitRate: 0,
            correctRejectionRate: 1,
            overallAccuracy: 0.5,
            avgHitReactionTime: null,
            consistencyCv: 0.1,
        });
        const alwaysBell = computeScoreBreakdown({
            totalCards: 40,
            validOpportunities: 20,
            nonOpportunities: 20,
            hitRate: 1,
            correctRejectionRate: 0,
            overallAccuracy: 0.5,
            avgHitReactionTime: 250,
            consistencyCv: 0.1,
        });
        // Balanced accuracy = 0.5 -> 25 accuracy points, quality gate = 0 -> no speed/consistency bonus.
        expect(alwaysSkip.total).toBe(25);
        expect(alwaysBell.total).toBe(25);
    });
});

describe("fruit & situation difficulty breakdowns", () => {
    test("multi-fruit trigger boards count toward each fruit; visible false alarms tracked", () => {
        const bothFive: Card[] = boardFromCounts({ apple: 5, banana: 5 });
        const events: CardEvent[] = [
            makeEvent({
                visibleCards: bothFive,
                userPressed: true,
                reactionTime: 300,
            }),
            makeEvent({
                visibleCards: bothFive,
                userPressed: false,
                reactionTime: 500,
            }),
            makeEvent({
                visibleCards: boardFromCounts({ apple: 3, grape: 2 }),
                userPressed: true,
                reactionTime: 200,
            }),
        ];

        const rows = computeFruitBreakdown(events);
        const byFruit = Object.fromEntries(rows.map((r) => [r.fruit, r]));
        expect(byFruit.apple?.opportunities).toBe(2);
        expect(byFruit.apple?.hits).toBe(1);
        expect(byFruit.apple?.hitRate).toBeCloseTo(0.5);
        expect(byFruit.apple?.avgReactionTime).toBe(300);

        expect(byFruit.banana?.opportunities).toBe(2);
        expect(byFruit.banana?.hits).toBe(1);

        expect(byFruit.grape?.opportunities).toBe(0);
        expect(byFruit.grape?.nonOpportunitiesVisible).toBe(1);
        expect(byFruit.grape?.falseAlarms).toBe(1);

        expect(byFruit.avocado?.opportunities).toBe(0);
    });

    test("difficulty breakdown partitions events by cards, types, and triggers", () => {
        const events: CardEvent[] = [
            makeEvent({
                visibleCards: [card("apple", 1)],
                userPressed: false,
                reactionTime: 300,
            }),
            makeEvent({
                visibleCards: boardFromCounts({
                    apple: 1,
                    banana: 1,
                    grape: 1,
                }),
                userPressed: false,
                reactionTime: 350,
            }),
            makeEvent({
                visibleCards: fiveBoardApple(),
                userPressed: true,
                reactionTime: 400,
            }),
            makeEvent({
                visibleCards: boardFromCounts({
                    apple: 5,
                    banana: 5,
                    grape: 5,
                }),
                userPressed: true,
                reactionTime: 450,
            }),
        ];
        const d = computeDifficultyBreakdown(events);
        expect(d.byCardsVisible.length).toBe(6);
        expect(d.byFruitTypes.length).toBe(4);
        // max triggers is 3 -> buckets 0..3
        expect(d.byTriggerFruits.length).toBe(4);
        expect(d.byTriggerFruits.map((r) => r.value)).toEqual([0, 1, 2, 3]);

        const sumCards = d.byCardsVisible.reduce(
            (acc, r) => acc + r.summary.totalCards,
            0,
        );
        const sumTypes = d.byFruitTypes.reduce(
            (acc, r) => acc + r.summary.totalCards,
            0,
        );
        const sumTriggers = d.byTriggerFruits.reduce(
            (acc, r) => acc + r.summary.totalCards,
            0,
        );
        expect(sumCards).toBe(events.length);
        expect(sumTypes).toBe(events.length);
        expect(sumTriggers).toBe(events.length);

        expect(d.byTriggerFruits[3]?.summary.totalCards).toBe(1);
        expect(d.byCardsVisible[0]?.label).toBe("1 card");
        expect(d.byCardsVisible[1]?.label).toBe("2 cards");
    });
});
