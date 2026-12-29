import { fruits, fruitLabels, type Card, type Fruit } from "@/game/deck";
import type {
    CardEvent,
    DecisionOutcome,
    DifficultyBreakdown,
    DifficultyRow,
    FruitBreakdownRow,
    HistogramCounts,
    ReactionDistribution,
    ReactionDistributionMode,
    ScoreBreakdown,
    SessionSummary,
} from "./types";

export const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

const safeRatio = (num: number, denom: number) => (denom > 0 ? num / denom : 0);

export const getOutcome = (
    event: Pick<CardEvent, "validOpportunity" | "userPressed">,
): DecisionOutcome => {
    if (event.validOpportunity) {
        return event.userPressed ? "hit" : "miss";
    }
    return event.userPressed ? "false_alarm" : "correct_rejection";
};

export const mean = (values: number[]): number | null =>
    values.length === 0
        ? null
        : values.reduce((sum, value) => sum + value, 0) / values.length;

export const median = (values: number[]): number | null => {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) return sorted[mid]!;
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** Sample standard deviation (n - 1 denominator); 0 when only one value. */
export const stdDev = (values: number[]): number | null => {
    if (values.length === 0) return null;
    if (values.length === 1) return 0;
    const avg = mean(values)!;
    const variance =
        values.reduce((sum, value) => sum + (value - avg) ** 2, 0) /
        (values.length - 1);
    return Math.sqrt(variance);
};

/**
 * Reaction-time histogram buckets (non-overlapping):
 * < 250 | 250–<350 | 350–<450 | 450–550 | > 550
 */
export const REACTION_BUCKET_LABELS = [
    "Under 250 ms",
    "250–350 ms",
    "350–450 ms",
    "450–550 ms",
    "Over 550 ms",
] as const;

export const getReactionBucketIndex = (ms: number): number => {
    if (ms < 250) return 0;
    if (ms < 350) return 1;
    if (ms < 450) return 2;
    if (ms <= 550) return 3;
    return 4;
};

const buildHistogram = (times: number[]): HistogramCounts => {
    const counts: HistogramCounts = [0, 0, 0, 0, 0];
    for (const time of times) {
        const index = getReactionBucketIndex(time);
        counts[index] = (counts[index] ?? 0) + 1;
    }
    return counts;
};

/** Sum of fruit counts per fruit type. */
export const fruitTotals = (cards: Card[]): Record<Fruit, number> => {
    const totals: Record<Fruit, number> = {
        apple: 0,
        avocado: 0,
        banana: 0,
        grape: 0,
    };
    for (const card of cards) {
        totals[card.fruit] += card.count;
    }
    return totals;
};

/** Largest sum of a single fruit currently visible on the board. */
export const maxFruitTotal = (cards: Card[]): number =>
    Math.max(0, ...Object.values(fruitTotals(cards)));

/** Total number of individual fruits visible regardless of type. */
export const totalVisibleFruits = (cards: Card[]): number =>
    cards.reduce((sum, card) => sum + card.count, 0);

/** Compute which fruit types total exactly five from visible cards. */
export const computeTriggerFruits = (cards: Card[]): Fruit[] => {
    const totals = fruitTotals(cards);
    return fruits.filter((fruit) => totals[fruit] === 5);
};

// Score model: 50 pts balanced accuracy, 35 pts bell-hit speed, 15 pts consistency.
// Speed and consistency points are scaled by hit/rejection quality so playing
// fast-but-sloppy never beats playing accurately.
export const SCORE_WEIGHTS = {
    accuracy: 50,
    speed: 35,
    consistency: 15,
} as const;

export const SPEED_FULL_SCORE_MS = 250;
export const SPEED_ZERO_SCORE_MS = 800;
export const CV_FULL_SCORE = 0.15;
export const CV_ZERO_SCORE = 0.6;

export type ScoreInputs = Pick<
    SessionSummary,
    | "totalCards"
    | "validOpportunities"
    | "nonOpportunities"
    | "hitRate"
    | "correctRejectionRate"
    | "overallAccuracy"
    | "avgHitReactionTime"
    | "consistencyCv"
>;

export const computeScoreBreakdown = (input: ScoreInputs): ScoreBreakdown => {
    if (input.totalCards === 0) {
        return {
            total: 0,
            accuracyPoints: 0,
            speedPoints: 0,
            consistencyPoints: 0,
            balancedAccuracy: 0,
            speedNorm: 0,
            consistencyNorm: 0,
        };
    }

    const hasBothClasses =
        input.validOpportunities > 0 && input.nonOpportunities > 0;
    const balancedAccuracy = hasBothClasses
        ? (input.hitRate + input.correctRejectionRate) / 2
        : input.overallAccuracy;
    const qualityGate = hasBothClasses
        ? Math.sqrt(
              clamp(input.hitRate, 0, 1) *
                  clamp(input.correctRejectionRate, 0, 1),
          )
        : clamp(input.overallAccuracy, 0, 1);

    const speedNorm =
        input.avgHitReactionTime === null
            ? 0
            : clamp(
                  (SPEED_ZERO_SCORE_MS - input.avgHitReactionTime) /
                      (SPEED_ZERO_SCORE_MS - SPEED_FULL_SCORE_MS),
                  0,
                  1,
              );

    const consistencyNorm =
        input.consistencyCv === null
            ? 0
            : clamp(
                  (CV_ZERO_SCORE - input.consistencyCv) /
                      (CV_ZERO_SCORE - CV_FULL_SCORE),
                  0,
                  1,
              );

    // Round each component to whole points so the displayed parts sum exactly.
    const accuracyPoints = Math.round(
        SCORE_WEIGHTS.accuracy * balancedAccuracy,
    );
    const speedPoints = Math.round(
        SCORE_WEIGHTS.speed * speedNorm * qualityGate,
    );
    const consistencyPoints = Math.round(
        SCORE_WEIGHTS.consistency * consistencyNorm * qualityGate,
    );

    return {
        total: clamp(accuracyPoints + speedPoints + consistencyPoints, 0, 100),
        accuracyPoints,
        speedPoints,
        consistencyPoints,
        balancedAccuracy,
        speedNorm,
        consistencyNorm,
    };
};

export const computeSummary = (events: CardEvent[]): SessionSummary => {
    let validOpportunities = 0;
    let nonOpportunities = 0;
    let hits = 0;
    let misses = 0;
    let falseAlarms = 0;
    let correctRejections = 0;
    let correctCount = 0;

    const correctTimes: number[] = [];
    const hitTimes: number[] = [];

    for (const event of events) {
        if (event.validOpportunity) validOpportunities += 1;
        else nonOpportunities += 1;

        const outcome = getOutcome(event);
        if (outcome === "hit") hits += 1;
        else if (outcome === "miss") misses += 1;
        else if (outcome === "false_alarm") falseAlarms += 1;
        else correctRejections += 1;

        if (event.correct) {
            correctCount += 1;
            correctTimes.push(event.reactionTime);
        }
        if (outcome === "hit") {
            hitTimes.push(event.reactionTime);
        }
    }

    const totalCards = events.length;
    const avgReactionTime = mean(correctTimes);
    const stdDevReactionTime = stdDev(correctTimes);
    const consistencyCv =
        avgReactionTime !== null && avgReactionTime > 0
            ? stdDevReactionTime! / avgReactionTime
            : null;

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
        medianReactionTime: median(correctTimes),
        stdDevReactionTime,
        consistencyCv,
        avgHitReactionTime: mean(hitTimes),
        fastestReactionTime:
            correctTimes.length > 0 ? Math.min(...correctTimes) : null,
        fastestHitReactionTime:
            hitTimes.length > 0 ? Math.min(...hitTimes) : null,
        histogram: buildHistogram(correctTimes),
    };

    return {
        ...base,
        score: computeScoreBreakdown(base).total,
    };
};

export const computeFruitBreakdown = (
    events: CardEvent[],
): FruitBreakdownRow[] =>
    fruits.map((fruit) => {
        const triggerEvents = events.filter((event) =>
            event.triggerFruits.includes(fruit),
        );
        const hitEvents = triggerEvents.filter(
            (event) => getOutcome(event) === "hit",
        );
        const hitTimes = hitEvents.map((event) => event.reactionTime);
        const nonOppsVisible = events.filter(
            (event) =>
                !event.validOpportunity &&
                event.visibleCards.some((card) => card.fruit === fruit),
        );
        const falseAlarmsOnVisible = nonOppsVisible.filter(
            (event) => event.userPressed,
        ).length;

        return {
            fruit,
            label: fruitLabels[fruit],
            opportunities: triggerEvents.length,
            hits: hitEvents.length,
            misses: triggerEvents.length - hitEvents.length,
            hitRate: safeRatio(hitEvents.length, triggerEvents.length),
            avgReactionTime: mean(hitTimes),
            fastestHitReactionTime:
                hitTimes.length > 0 ? Math.min(...hitTimes) : null,
            falseAlarms: falseAlarmsOnVisible,
            nonOpportunitiesVisible: nonOppsVisible.length,
        };
    });

export const computeReactionDistribution = (
    events: CardEvent[],
    mode: ReactionDistributionMode = "correct",
): ReactionDistribution => {
    const times = events
        .filter((event) =>
            mode === "hits" ? getOutcome(event) === "hit" : event.correct,
        )
        .map((event) => event.reactionTime);
    const counts = buildHistogram(times);

    return {
        mode,
        count: times.length,
        mean: mean(times),
        median: median(times),
        stdDev: stdDev(times),
        min: times.length > 0 ? Math.min(...times) : null,
        max: times.length > 0 ? Math.max(...times) : null,
        buckets: REACTION_BUCKET_LABELS.map((label, index) => {
            const count = counts[index] ?? 0;
            return {
                label,
                count,
                share: times.length > 0 ? count / times.length : 0,
            };
        }),
    };
};

const buildDifficultyRow = (
    value: number,
    label: string,
    events: CardEvent[],
): DifficultyRow => ({
    value,
    label,
    summary: computeSummary(events),
});

export const computeDifficultyBreakdown = (
    events: CardEvent[],
): DifficultyBreakdown => {
    const byCardsVisible: DifficultyRow[] = [];
    for (let cards = 1; cards <= 6; cards += 1) {
        byCardsVisible.push(
            buildDifficultyRow(
                cards,
                `${cards} card${cards === 1 ? "" : "s"}`,
                events.filter((event) => event.visibleCards.length === cards),
            ),
        );
    }

    const byFruitTypes: DifficultyRow[] = [];
    for (let types = 1; types <= 4; types += 1) {
        byFruitTypes.push(
            buildDifficultyRow(
                types,
                `${types} type${types === 1 ? "" : "s"}`,
                events.filter(
                    (event) =>
                        new Set(event.visibleCards.map((card) => card.fruit))
                            .size === types,
                ),
            ),
        );
    }

    const maxTriggerCount = Math.max(
        2,
        ...events.map((event) => event.triggerFruits.length),
    );
    const byTriggerFruits: DifficultyRow[] = [];
    for (let count = 0; count <= maxTriggerCount; count += 1) {
        byTriggerFruits.push(
            buildDifficultyRow(
                count,
                count === 1 ? "1 fruit" : `${count} fruits`,
                events.filter((event) => event.triggerFruits.length === count),
            ),
        );
    }

    return { byCardsVisible, byFruitTypes, byTriggerFruits };
};
