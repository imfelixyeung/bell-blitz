import { formatMs, formatPercent, formatRate } from "@/format";
import {
    computeDifficultyBreakdown,
    computeFruitBreakdown,
    computeSummary,
    maxFruitTotal,
    totalVisibleFruits,
} from "./compute";
import type {
    CardEvent,
    DifficultyRow,
    PracticeGoal,
    TrainingAnalysis,
    TrainingInsight,
} from "./types";

const FA_TARGET_RATE = 0.08;
const HIT_TARGET_RATE = 0.9;

type RankedInsight = {
    insight: TrainingInsight;
    priority: number;
};

type RankedGoal = {
    goal: PracticeGoal;
    priority: number;
};

const accuracyOfRow = (row: DifficultyRow) => row.summary.overallAccuracy;

/**
 * Phase 4 training intelligence: turns raw session events into explainable
 * weaknesses, strengths, and a concrete "what to practise next" plan.
 * Prioritises hit rate, rejection discipline, and consistency ahead of raw speed.
 */
export const analyzeTraining = (events: CardEvent[]): TrainingAnalysis => {
    const summary = computeSummary(events);
    const fruitRows = computeFruitBreakdown(events);
    const difficulty = computeDifficultyBreakdown(events);

    const rankedInsights: RankedInsight[] = [];
    const rankedGoals: RankedGoal[] = [];
    const strengths: TrainingInsight[] = [];

    if (events.length < 10) {
        rankedInsights.push({
            priority: 200,
            insight: {
                id: "baseline-sample",
                severity: "watch",
                category: "baseline",
                title:
                    events.length === 0
                        ? "No answers recorded yet"
                        : "Small sample — build a baseline first",
                evidence:
                    events.length === 0
                        ? "This scope has 0 answered rounds."
                        : `Only ${events.length} answer${
                              events.length === 1 ? "" : "s"
                          } recorded so far (aim for 20+ for reliable patterns).`,
                suggestion:
                    "Play at least 20 cards before drawing strong conclusions. Prioritise correct decisions over fast ones — let speed develop as fruit recognition becomes automatic.",
            },
        });
        rankedGoals.push({
            priority: 150,
            goal: {
                id: "goal-baseline-volume",
                label: "Baseline sample size",
                target: "20+ cards",
                current: `${events.length} card${events.length === 1 ? "" : "s"}`,
                detail: "Play 20+ rounds with steady, correct decisions so accuracy patterns become reliable.",
            },
        });
    }

    // --- 1. False alarms / correct rejection discipline ---
    const nonOpp = summary.nonOpportunities;
    const faRate = summary.falseAlarmRate;
    const faElevated = nonOpp >= 5 && faRate > FA_TARGET_RATE;

    let nearFourPattern = false;
    let mixedFivePattern = false;
    if (nonOpp >= 5) {
        const nearFour = events.filter(
            (e) => !e.validOpportunity && maxFruitTotal(e.visibleCards) === 4,
        );
        const nearFourFA = nearFour.filter((e) => e.userPressed).length;
        const lowBoards = events.filter(
            (e) => !e.validOpportunity && maxFruitTotal(e.visibleCards) <= 3,
        );
        const lowFA = lowBoards.filter((e) => e.userPressed).length;
        nearFourPattern =
            nearFour.length >= 4 &&
            nearFourFA / nearFour.length > 0.12 &&
            nearFourFA / nearFour.length >
                (lowBoards.length > 0 ? lowFA / lowBoards.length : 0) + 0.06;

        const mixedFive = events.filter(
            (e) =>
                !e.validOpportunity && totalVisibleFruits(e.visibleCards) === 5,
        );
        const mixedFiveFA = mixedFive.filter((e) => e.userPressed).length;
        const otherNonOpp = nonOpp - mixedFive.length;
        const otherNonOppFA = events.filter(
            (e) =>
                !e.validOpportunity &&
                totalVisibleFruits(e.visibleCards) !== 5 &&
                e.userPressed,
        ).length;
        mixedFivePattern =
            mixedFive.length >= 3 &&
            mixedFiveFA / mixedFive.length > 0.15 &&
            mixedFiveFA / mixedFive.length >
                (otherNonOpp > 0 ? otherNonOppFA / otherNonOpp : 0) + 0.08;
    }

    if (faElevated) {
        const patternNotes: string[] = [];
        if (nearFourPattern) {
            patternNotes.push(
                "4-of-a-kind boards often trick you into ringing for the 5th fruit.",
            );
        }
        if (mixedFivePattern) {
            patternNotes.push(
                "Boards with 5 total fruits of mixed types also draw extra false alarms — group by fruit type, not total icon count.",
            );
        }

        const severity = faRate > 0.12 ? "focus" : "watch";
        const priority = (severity === "focus" ? 120 : 85) + faRate * 100;
        rankedInsights.push({
            priority,
            insight: {
                id: "false-alarms",
                severity,
                category: "false-alarms",
                title:
                    faRate > 0.12
                        ? "High false alarm rate"
                        : "False alarms slightly above target",
                evidence: `You rang the bell on ${summary.falseAlarms} of ${
                    nonOpp
                } non-five boards (${formatPercent(faRate)} false alarm rate, ${
                    summary.correctRejections
                } correct rejections · ${formatRate(
                    summary.correctRejectionRate,
                    nonOpp,
                )} CR rate).`,
                suggestion:
                    "Before pressing Bell, name the fruit and confirm its count sums to exactly 5. " +
                    (patternNotes.join(" ") ||
                        "Slow down slightly and verify each candidate fruit — accuracy comes before speed here.") +
                    (patternNotes.length > 0
                        ? " Slow down on boards with 5+ total icons or a fruit at 4."
                        : ""),
            },
        });

        rankedGoals.push({
            priority,
            goal: {
                id: "goal-false-alarms",
                label: "False alarm rate",
                target: `≤ ${Math.round(FA_TARGET_RATE * 100)}%`,
                current: formatRate(faRate, nonOpp),
                detail:
                    nearFourPattern || mixedFivePattern
                        ? "Check for the 5th icon of one specific fruit; do not count mixed fruits together."
                        : "Verify the exact fruit sum before ringing — resist near-five boards.",
            },
        });
    } else if (nonOpp >= 5 && summary.falseAlarmRate <= 0.06) {
        strengths.push({
            id: "strength-rejections",
            severity: "strength",
            category: "false-alarms",
            title: "Disciplined on non-five boards",
            evidence: `Correct rejection rate of ${formatPercent(
                summary.correctRejectionRate,
            )} (${summary.correctRejections}/${nonOpp}) with only ${
                summary.falseAlarms
            } false alarm${summary.falseAlarms === 1 ? "" : "s"}.`,
            suggestion:
                "You avoid ringing on boards without a five. Keep this verification habit as you build speed.",
        });
    }

    // --- 2. Hit rate / misses / fruit recognition ---
    const opps = summary.validOpportunities;
    const weakestFruit = fruitRows
        .filter((row) => row.opportunities >= 4)
        .sort((a, b) => a.hitRate - b.hitRate || b.misses - a.misses)[0];

    const weakFruitSignificant =
        weakestFruit !== undefined && weakestFruit.hitRate < 0.88;
    const overallMissesElevated =
        opps >= 5 && summary.hitRate < HIT_TARGET_RATE;

    if (overallMissesElevated || weakFruitSignificant) {
        const useFruitFocus =
            weakFruitSignificant &&
            weakestFruit !== undefined &&
            (!overallMissesElevated ||
                weakestFruit.hitRate < summary.hitRate - 0.03);

        if (useFruitFocus) {
            const row = weakestFruit!;
            const severity = row.hitRate < 0.78 ? "focus" : "watch";
            const priority =
                (severity === "focus" ? 105 : 72) + (1 - row.hitRate) * 80;
            rankedInsights.push({
                priority,
                insight: {
                    id: "fruit-weakness",
                    severity,
                    category: "fruit",
                    title: `Weak recognition: ${row.label}`,
                    evidence:
                        `${row.label} totalled five on ${
                            row.opportunities
                        } boards and you rang on ${
                            row.hits
                        } of them (${formatPercent(
                            row.hitRate,
                        )} hit rate, ${row.misses} miss${
                            row.misses === 1 ? "" : "es"
                        }).` +
                        (row.avgReactionTime !== null
                            ? ` Avg reaction on hits: ${formatMs(
                                  row.avgReactionTime,
                              )}.`
                            : ""),
                    suggestion: `Focus your scan on spotting ${row.label.toLowerCase()} groups first during warm-up rounds. Compare each card against the ${row.label.toLowerCase()} pile rather than summing all visible icons together.`,
                },
            });
            rankedGoals.push({
                priority,
                goal: {
                    id: "goal-fruit-hit",
                    label: `${row.label} hit rate`,
                    target: "≥ 90%",
                    current: formatRate(row.hitRate, row.opportunities),
                    detail: `Practise isolating ${row.label.toLowerCase()} icons across slots before counting any other fruit.`,
                },
            });
        } else {
            const severity = summary.hitRate < 0.8 ? "focus" : "watch";
            const priority =
                (severity === "focus" ? 115 : 78) + (1 - summary.hitRate) * 80;
            rankedInsights.push({
                priority,
                insight: {
                    id: "missed-opportunities",
                    severity,
                    category: "hit-rate",
                    title: "Missed bell opportunities",
                    evidence: `You skipped ${
                        summary.misses
                    } of ${opps} boards where a fruit totalled exactly five (${formatRate(
                        summary.hitRate,
                        opps,
                    )} hit rate, ${formatPercent(
                        summary.missRate,
                    )} miss rate).`,
                    suggestion:
                        weakFruitSignificant && weakestFruit
                            ? `Your weakest trigger is ${weakestFruit.label.toLowerCase()} (${formatPercent(
                                  weakestFruit.hitRate,
                              )} hit rate). Scan one fruit type at a time from left to right so partial matches do not slip past.`
                            : "Scan one fruit type at a time across all slots instead of looking at the whole board at once.",
                },
            });
            rankedGoals.push({
                priority,
                goal: {
                    id: "goal-hit-rate",
                    label: "Correct hit rate",
                    target: "≥ 90%",
                    current: formatRate(summary.hitRate, opps),
                    detail: "Reduce skipped opportunities by scanning each fruit type systematically.",
                },
            });
        }
    }

    // --- 3. Situation difficulty weakness ---
    const difficultRow = [
        ...difficulty.byCardsVisible.map((row) => ({
            row,
            kind: "cards" as const,
        })),
        ...difficulty.byFruitTypes.map((row) => ({
            row,
            kind: "types" as const,
        })),
        ...difficulty.byTriggerFruits
            .filter((r) => r.value >= 1)
            .map((row) => ({ row, kind: "triggers" as const })),
    ]
        .map(({ row, kind }) => {
            const othersCount = summary.totalCards - row.summary.totalCards;
            const othersAccuracy =
                othersCount > 0
                    ? (summary.correctCount - row.summary.correctCount) /
                      othersCount
                    : null;
            const drop =
                othersAccuracy !== null
                    ? othersAccuracy - accuracyOfRow(row)
                    : 0;
            return { row, kind, drop, othersCount, othersAccuracy };
        })
        .filter(
            ({ row, drop, othersCount }) =>
                row.summary.totalCards >= 5 && othersCount >= 5 && drop >= 0.12,
        )
        .sort((a, b) => b.drop - a.drop)[0];

    if (difficultRow) {
        const { row, kind, othersAccuracy } = difficultRow;
        rankedInsights.push({
            priority: 68 + difficultRow.drop * 100,
            insight: {
                id: "situation-difficulty",
                severity: "watch",
                category: "difficulty",
                title:
                    kind === "triggers"
                        ? `Multi-five boards (${row.label.toLowerCase()})`
                        : `Harder situations: ${row.label.toLowerCase()}`,
                evidence: `Accuracy drops to ${formatPercent(
                    row.summary.overallAccuracy,
                )} on ${row.label.toLowerCase()} (${row.summary.totalCards} rounds) versus ${formatPercent(
                    othersAccuracy,
                )} on other situations.`,
                suggestion:
                    kind === "cards"
                        ? "On crowded boards, clear one fruit type mentally at a time instead of scanning all icons simultaneously."
                        : "Break complex boards down into per-fruit groups — count one fruit type to completion before moving to the next.",
            },
        });
    }

    // --- 4. Reaction consistency (lower standard deviation is better) ---
    const sd = summary.stdDevReactionTime;
    const cv = summary.consistencyCv;
    if (summary.correctCount >= 10 && sd !== null && cv !== null) {
        if (cv > 0.35) {
            const severity = cv > 0.45 ? "focus" : "watch";
            rankedInsights.push({
                priority: (severity === "focus" ? 60 : 55) + cv * 20,
                insight: {
                    id: "consistency",
                    severity,
                    category: "consistency",
                    title: "Inconsistent reaction timing",
                    evidence: `Correct reactions average ${formatMs(
                        summary.avgReactionTime,
                    )} with ±${formatMs(sd)} standard deviation (${Math.round(
                        cv * 100,
                    )}% variation).`,
                    suggestion:
                        "Consistency is a training goal in itself. Use the same scan–count–decide rhythm on every board so your timing becomes predictable, rather than relying on occasional fast reactions.",
                },
            });
            const targetSd = Math.max(50, Math.round((sd * 0.85) / 5) * 5);
            rankedGoals.push({
                priority: 58,
                goal: {
                    id: "goal-consistency",
                    label: "Reaction consistency (std dev)",
                    target: `≤ ${targetSd} ms SD`,
                    current: `${Math.round(sd)} ms SD`,
                    detail: "Aim for repeatable timing across rounds — lower standard deviation means higher consistency.",
                },
            });
        } else if (cv <= 0.25) {
            strengths.push({
                id: "strength-consistency",
                severity: "strength",
                category: "consistency",
                title: "Consistent reaction timing",
                evidence: `Low variation around your ${formatMs(
                    summary.avgReactionTime,
                )} average (±${Math.round(sd)} ms standard deviation).`,
                suggestion:
                    "Your decisions are repeatable. This consistency gives you a stable base to push speed safely.",
            });
        }
    }

    // --- 5. Reaction speed — ONLY encouraged when accuracy is already solid ---
    const accuracyHealthy =
        summary.validOpportunities >= 5 &&
        summary.nonOpportunities >= 5 &&
        summary.hitRate >= HIT_TARGET_RATE &&
        summary.falseAlarmRate <= 0.1;

    if (
        accuracyHealthy &&
        summary.avgHitReactionTime !== null &&
        summary.avgHitReactionTime > 450
    ) {
        const avgHit = summary.avgHitReactionTime;
        rankedInsights.push({
            priority: 35,
            insight: {
                id: "speed-opportunity",
                severity: "watch",
                category: "reaction-time",
                title: "Ready to push reaction speed",
                evidence: `Accuracy is solid (${formatPercent(
                    summary.hitRate,
                )} hit rate, ${formatPercent(
                    summary.falseAlarmRate,
                )} false alarm rate) and correct hits average ${formatMs(
                    avgHit,
                )}.`,
                suggestion:
                    "With accuracy under control, work on shortening the time between spotting five and pressing Bell. Ease off speed immediately if false alarms rise above 10%.",
            },
        });
        const speedTarget = Math.max(300, Math.round((avgHit * 0.9) / 10) * 10);
        rankedGoals.push({
            priority: 30,
            goal: {
                id: "goal-speed",
                label: "Bell-press speed on hits",
                target: `≤ ${speedTarget} ms`,
                current: formatMs(avgHit),
                detail: "Accuracy-gated goal: only keep this target while hit rate stays ≥ 90% and false alarms ≤ 8%.",
            },
        });
    }

    if (
        accuracyHealthy &&
        summary.avgHitReactionTime !== null &&
        summary.avgHitReactionTime <= 380
    ) {
        strengths.push({
            id: "strength-speed",
            severity: "strength",
            category: "reaction-time",
            title: "Fast, accurate bell presses",
            evidence: `Correct hits average ${formatMs(
                summary.avgHitReactionTime,
            )} alongside a ${formatRate(
                summary.hitRate,
                summary.validOpportunities,
            )} hit rate.`,
            suggestion:
                "You combine speed with accuracy — maintain this balance rather than chasing even lower milliseconds.",
        });
    }

    // Best-fruit strength (in addition to other strengths, capped later).
    const bestFruit = fruitRows
        .filter((row) => row.opportunities >= 4 && row.hitRate >= 0.95)
        .sort((a, b) => b.opportunities - a.opportunities)[0];
    if (bestFruit) {
        strengths.unshift({
            id: "strength-fruit",
            severity: "strength",
            category: "fruit",
            title: `Sharp ${bestFruit.label.toLowerCase()} recognition`,
            evidence: `${formatPercent(bestFruit.hitRate)} hit rate (${
                bestFruit.hits
            }/${bestFruit.opportunities}) when ${bestFruit.label.toLowerCase()} totalled five.`,
            suggestion:
                "You recognise this fruit reliably — apply the same focused scan to weaker fruits.",
        });
    }

    // Always provide a clear, non-duplicative top-3 practice plan.
    rankedGoals.sort((a, b) => b.priority - a.priority);
    const plan: PracticeGoal[] = [];
    const seenIds = new Set<string>();
    for (const item of rankedGoals) {
        if (plan.length >= 3) break;
        if (seenIds.has(item.goal.id)) continue;
        seenIds.add(item.goal.id);
        plan.push(item.goal);
    }

    const fillerGoals: PracticeGoal[] = [
        {
            id: "goal-maintain-fa",
            label: "False alarm rate",
            target: "≤ 8%",
            current:
                nonOpp > 0 ? formatRate(summary.falseAlarmRate, nonOpp) : "—",
            detail: "Maintain rejection discipline even as you speed up.",
        },
        {
            id: "goal-maintain-hit",
            label: "Correct hit rate",
            target: "≥ 92%",
            current: opps > 0 ? formatRate(summary.hitRate, opps) : "—",
            detail: "Catch five-of-a-kind totals consistently before pushing speed.",
        },
        {
            id: "goal-maintain-cr",
            label: "Correct rejection rate",
            target: "≥ 92%",
            current:
                nonOpp > 0
                    ? formatRate(summary.correctRejectionRate, nonOpp)
                    : "—",
            detail: "Stay accurate on non-five boards while keeping your rhythm.",
        },
    ];
    for (const filler of fillerGoals) {
        if (plan.length >= 3) break;
        if (filler.id === "goal-maintain-hit" && opps === 0) {
            continue;
        }
        if (
            (filler.id === "goal-maintain-fa" ||
                filler.id === "goal-maintain-cr") &&
            nonOpp === 0
        ) {
            continue;
        }
        const overlapsFa =
            filler.id === "goal-maintain-fa" &&
            seenIds.has("goal-false-alarms");
        const overlapsHit =
            filler.id === "goal-maintain-hit" &&
            (seenIds.has("goal-hit-rate") || seenIds.has("goal-fruit-hit"));
        if (overlapsFa || overlapsHit || seenIds.has(filler.id)) continue;
        seenIds.add(filler.id);
        plan.push(filler);
    }

    rankedInsights.sort(
        (a, b) =>
            b.priority - a.priority || a.insight.id.localeCompare(b.insight.id),
    );

    return {
        insights: rankedInsights.map((item) => item.insight).slice(0, 5),
        strengths: strengths.slice(0, 3),
        plan,
    };
};
