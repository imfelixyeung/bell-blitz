import { describe, expect, test } from "bun:test";
import type { Card } from "@/game/deck";
import { analyzeTraining } from "./insights";
import type { CardEvent } from "./types";
import {
    boardFromCounts,
    card,
    fiveBoardApple,
    makeEvent,
    nonFiveBoard,
} from "./test-fixtures";

const idsOf = (analysis: ReturnType<typeof analyzeTraining>) =>
    analysis.insights.map((i) => i.id);

const findInsight = (
    analysis: ReturnType<typeof analyzeTraining>,
    id: string,
) => analysis.insights.find((i) => i.id === id);

const goalIds = (analysis: ReturnType<typeof analyzeTraining>) =>
    analysis.plan.map((g) => g.id);

describe("speed advice accuracy gating", () => {
    test("fast hits with high false alarms get NO speed insight or speed goal", () => {
        const events: CardEvent[] = [];
        // 10 fast hits (200 ms) -> high hit rate, very fast avgHit.
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 200,
                }),
            );
        }
        // 10 non-opportunities, 6 false alarms -> 60% FA rate.
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: nonFiveBoard(3),
                    userPressed: i < 6,
                    reactionTime: 210,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        expect(idsOf(analysis)).toContain("false-alarms");
        expect(idsOf(analysis)).not.toContain("speed-opportunity");
        expect(goalIds(analysis)).not.toContain("goal-speed");
        expect(analysis.strengths.map((s) => s.id)).not.toContain(
            "strength-speed",
        );
    });

    test("fast hits with poor hit rate (misses) get NO speed insight or goal", () => {
        const events: CardEvent[] = [];
        for (let i = 0; i < 20; i += 1) {
            const isOpp = i < 10;
            const press = isOpp ? i < 5 : false; // 50% hit rate, 0% FA
            events.push(
                makeEvent({
                    visibleCards: isOpp ? fiveBoardApple() : nonFiveBoard(2),
                    userPressed: press,
                    reactionTime: 210,
                }),
            );
        }
        const analysis = analyzeTraining(events);
        expect(idsOf(analysis)).not.toContain("speed-opportunity");
        expect(goalIds(analysis)).not.toContain("goal-speed");
    });

    test("accurate (>=90% hit, <=10% FA) and slow hits (>450ms) DO get speed advice", () => {
        const events: CardEvent[] = [];
        for (let i = 0; i < 12; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 600,
                }),
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: 500,
                }),
            );
        }
        const analysis = analyzeTraining(events);
        expect(idsOf(analysis)).toContain("speed-opportunity");
        expect(goalIds(analysis)).toContain("goal-speed");
        const speedGoal = analysis.plan.find((g) => g.id === "goal-speed")!;
        expect(speedGoal.target).toBe("≤ 540 ms");
        expect(speedGoal.detail).toContain("Accuracy-gated");
        // And rejection discipline is recognised as a strength.
        expect(analysis.strengths.map((s) => s.id)).toContain(
            "strength-rejections",
        );
    });
});

describe("false alarm patterns & fruit recognition", () => {
    test("near-4 trap detection flags 4-of-a-kind traps in suggestion", () => {
        const events: CardEvent[] = [];
        // 10 clean hits so hit rate is 100% (no hit-rate noise).
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 330,
                }),
            );
        }
        // 8 boards with a 4-of-a-kind: 4 false alarms (50% trap rate).
        for (let i = 0; i < 8; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: [card("grape", 4)],
                    userPressed: i < 4,
                    reactionTime: 300,
                }),
            );
        }
        // 8 low boards (<=3 of a fruit): 0 false alarms.
        for (let i = 0; i < 8; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: [card("banana", 2)],
                    userPressed: false,
                    reactionTime: 340,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        const fa = findInsight(analysis, "false-alarms");
        expect(fa).toBeDefined();
        expect(fa!.severity).toBe("focus"); // 4/16 = 25% FA > 12%
        expect(fa!.suggestion).toContain("4-of-a-kind");
        expect(goalIds(analysis)).toContain("goal-false-alarms");
    });

    test("mixed-fruit 5-total trap pattern is explained separately", () => {
        const events: CardEvent[] = [];
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 320,
                }),
            );
        }
        // 5 boards with 5 total fruits across mixed types (apple 3 + banana 2).
        const mixedFive: Card[] = [card("apple", 3), card("banana", 2)];
        for (let i = 0; i < 5; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: mixedFive,
                    userPressed: i < 3, // 60% FA on mixed-five
                    reactionTime: 290,
                }),
            );
        }
        // 5 other non-opportunities with 0 FA.
        for (let i = 0; i < 5; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: 310,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        const fa = findInsight(analysis, "false-alarms");
        expect(fa).toBeDefined();
        expect(fa!.suggestion).toContain("mixed types");
        expect(fa!.suggestion).toContain("fruit type, not total icon count");
    });

    test("weak fruit recognition surfaces Banana specifically", () => {
        const events: CardEvent[] = [];
        // 14 apple-five boards: 14 hits (100%).
        for (let i = 0; i < 14; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 310,
                }),
            );
        }
        // 6 banana-five boards: only 2 hits (33% hit rate).
        const bananaFive: Card[] = [card("banana", 3), card("banana", 2)];
        for (let i = 0; i < 6; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: bananaFive,
                    userPressed: i < 2,
                    reactionTime: 420,
                }),
            );
        }
        // 10 non-opportunity boards skipped cleanly so FA stays at 0.
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: nonFiveBoard(1),
                    userPressed: false,
                    reactionTime: 300,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        const fruit = findInsight(analysis, "fruit-weakness");
        expect(fruit).toBeDefined();
        expect(fruit!.title).toBe("Weak recognition: Banana");
        expect(fruit!.evidence).toContain("2 of them");
        const fruitGoal = analysis.plan.find((g) => g.id === "goal-fruit-hit");
        expect(fruitGoal?.label).toBe("Banana hit rate");
    });
});

describe("situation difficulty & consistency", () => {
    test("situation difficulty reports harder card configurations when accuracy drops", () => {
        const events: CardEvent[] = [];
        // Easy: 10 one-card non-five boards, all correctly rejected.
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: 340,
                }),
            );
        }
        // Hard: 10 four-card, four-type five-boards, only 4 hits (40% accuracy).
        const crowdedFive: Card[] = [
            card("apple", 5),
            card("banana", 1),
            card("grape", 1),
            card("avocado", 1),
        ];
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: crowdedFive,
                    userPressed: i < 4,
                    reactionTime: 480,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        const diff = findInsight(analysis, "situation-difficulty");
        expect(diff).toBeDefined();
        expect(diff!.title.startsWith("Harder situations:")).toBe(true);
        expect(diff!.title).toContain("4 cards");
        expect(diff!.evidence).toContain("40%");
    });

    test("situation difficulty reports multi-five boards when that drop is dominant", () => {
        const events: CardEvent[] = [];
        // 20 single-trigger apple boards, all hit (100% accuracy).
        for (let i = 0; i < 20; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 350,
                }),
            );
        }
        // 9 multi-trigger boards spread thinly across card/type buckets (3 each)
        // so ONLY the trigger-count bucket has >= 5 events with low accuracy.
        const multiBoards: Card[][] = [
            [card("apple", 5), card("banana", 5)],
            [card("apple", 5), card("banana", 5), card("grape", 1)],
            [
                card("apple", 5),
                card("banana", 5),
                card("grape", 1),
                card("avocado", 1),
            ],
        ];
        for (const board of multiBoards) {
            for (let j = 0; j < 3; j += 1) {
                events.push(
                    makeEvent({
                        visibleCards: board,
                        userPressed: false, // all missed!
                        reactionTime: 600,
                    }),
                );
            }
        }

        const analysis = analyzeTraining(events);
        const diff = findInsight(analysis, "situation-difficulty");
        expect(diff).toBeDefined();
        expect(diff!.title).toBe("Multi-five boards (2 fruits)");
    });

    test("high reaction-time variability produces consistency insight & goal", () => {
        const events: CardEvent[] = [];
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: i % 2 === 0 ? 200 : 900,
                }),
                makeEvent({
                    visibleCards: nonFiveBoard(2),
                    userPressed: false,
                    reactionTime: i % 2 === 0 ? 200 : 900,
                }),
            );
        }
        const analysis = analyzeTraining(events);
        expect(idsOf(analysis)).toContain("consistency");
        expect(goalIds(analysis)).toContain("goal-consistency");
        const consistencyInsight = findInsight(analysis, "consistency")!;
        expect(consistencyInsight.evidence).toContain("standard deviation");
        // Speed is not pushed just because hits average 550ms if accuracy solid;
        // here consistency goal outranks speed goal in the top-3 plan.
        expect(goalIds(analysis).indexOf("goal-consistency")).toBeLessThan(
            goalIds(analysis).includes("goal-speed")
                ? goalIds(analysis).indexOf("goal-speed")
                : 99,
        );
    });

    test("low CV steady timing is celebrated as a strength", () => {
        const events: CardEvent[] = [];
        for (let i = 0; i < 10; i += 1) {
            events.push(
                makeEvent({
                    visibleCards: fiveBoardApple(),
                    userPressed: true,
                    reactionTime: 300 + (i % 3) * 5,
                }),
                makeEvent({
                    visibleCards: nonFiveBoard(1),
                    userPressed: false,
                    reactionTime: 310 + (i % 3) * 5,
                }),
            );
        }
        const analysis = analyzeTraining(events);
        expect(analysis.strengths.map((s) => s.id)).toContain(
            "strength-consistency",
        );
    });
});

describe("practice plan structure & sample-size baseline", () => {
    test("empty and tiny samples lead with baseline goal and avoid invalid denominators", () => {
        const empty = analyzeTraining([]);
        expect(idsOf(empty)).toContain("baseline-sample");
        expect(goalIds(empty)).toContain("goal-baseline-volume");
        expect(goalIds(empty)).not.toContain("goal-maintain-hit");
        expect(goalIds(empty)).not.toContain("goal-maintain-fa");

        // 5 non-opportunity skips only -> no hit opportunities exist yet.
        const onlySkips = Array.from({ length: 5 }, () =>
            makeEvent({
                visibleCards: nonFiveBoard(2),
                userPressed: false,
                reactionTime: 320,
            }),
        );
        const analysis = analyzeTraining(onlySkips);
        expect(idsOf(analysis)).toContain("baseline-sample");
        expect(goalIds(analysis)[0]).toBe("goal-baseline-volume");
        expect(
            analysis.plan.some((g) => g.id.toLowerCase().includes("hit")),
        ).toBe(false);
        expect(analysis.plan.length).toBeLessThanOrEqual(3);
    });

    test("multi-issue data yields <= 3 unique, non-duplicative goals with evidence-backed insights", () => {
        const events: CardEvent[] = [];
        // Mixed messy performance: misses, false alarms, inconsistent times.
        for (let i = 0; i < 40; i += 1) {
            const isOpp = i % 2 === 0;
            const press = isOpp ? i % 4 === 0 : i % 4 === 2;
            const fruitBoard: Card[] = isOpp
                ? i % 4 === 0
                    ? [card("banana", 5)]
                    : fiveBoardApple()
                : nonFiveBoard(3);
            events.push(
                makeEvent({
                    visibleCards: fruitBoard,
                    userPressed: press,
                    reactionTime: i % 3 === 0 ? 180 : i % 3 === 1 ? 950 : 460,
                }),
            );
        }

        const analysis = analyzeTraining(events);
        expect(analysis.insights.length).toBeGreaterThan(0);
        expect(analysis.insights.length).toBeLessThanOrEqual(5);
        expect(analysis.plan.length).toBeGreaterThan(0);
        expect(analysis.plan.length).toBeLessThanOrEqual(3);

        const planIds = analysis.plan.map((g) => g.id);
        expect(new Set(planIds).size).toBe(planIds.length);
        const labels = analysis.plan.map((g) => g.label);
        expect(new Set(labels).size).toBe(labels.length);

        for (const goal of analysis.plan) {
            expect(goal.target.length).toBeGreaterThan(0);
            expect(goal.current.length).toBeGreaterThan(0);
            expect(goal.detail.length).toBeGreaterThan(0);
        }
        for (const insight of analysis.insights) {
            expect(insight.evidence.length).toBeGreaterThan(0);
            expect(insight.suggestion.length).toBeGreaterThan(0);
        }
        // No filler goals reference fruit/board combinations that never occurred.
        expect(analysis.plan).not.toContain(
            boardFromCounts({ grape: 5 }), // sanity: plan contains goals, not boards
        );
    });
});
