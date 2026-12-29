import type { Card, Fruit } from "@/game/deck";

/**
 * Raw card-level event. Every dealt card that receives a decision (bell press or
 * skip) produces one CardEvent. Statistics are derived purely from these events
 * so new metrics can be added without changing the game engine.
 */
export type CardEvent = {
    id: string;
    /** Epoch timestamp (ms) when the cards appeared. */
    timestamp: number;
    /** Exact board state: all cards visible when the player answered. */
    visibleCards: Card[];
    /** Board slot (0–5) that received the new card. */
    slotIndex: number;
    /** Whether a fruit totalled exactly five on this board. */
    validOpportunity: boolean;
    /** Which fruit(s) totalled exactly five. */
    triggerFruits: Fruit[];
    /** Whether the player pressed the bell (true) or chose not to (skip, false). */
    userPressed: boolean;
    /** Reaction time in milliseconds from cards appearing to the decision. */
    reactionTime: number;
    /** Whether the decision was correct. */
    correct: boolean;
};

export type DecisionOutcome =
    "hit" | "miss" | "false_alarm" | "correct_rejection";

export type StatsTab = "overview" | "breakdown" | "progress";

export type HistogramCounts = [number, number, number, number, number];

export type SessionSummary = {
    /** Total cards played (answered rounds). */
    totalCards: number;
    /** Valid bell opportunities (a fruit totalled five). */
    validOpportunities: number;
    /** Boards that were not five (correct rejection / false alarm situations). */
    nonOpportunities: number;
    hits: number;
    misses: number;
    falseAlarms: number;
    correctRejections: number;
    correctCount: number;

    /** hits / validOpportunities (0 when there were no opportunities). */
    hitRate: number;
    /** misses / validOpportunities. */
    missRate: number;
    /** falseAlarms / nonOpportunities. */
    falseAlarmRate: number;
    /** correctRejections / nonOpportunities. */
    correctRejectionRate: number;
    /** correctCount / totalCards. */
    overallAccuracy: number;

    /** Mean reaction time of correct decisions (hits + correct rejections). */
    avgReactionTime: number | null;
    medianReactionTime: number | null;
    /** Sample standard deviation of correct decision reaction times. */
    stdDevReactionTime: number | null;
    /** Coefficient of variation (stdDev / mean) of correct reaction times. */
    consistencyCv: number | null;
    /** Mean reaction time of correct bell hits. */
    avgHitReactionTime: number | null;
    /** Fastest single correct decision (hit or correct rejection). */
    fastestReactionTime: number | null;
    fastestHitReactionTime: number | null;

    /** Distribution of correct reaction times across the five standard buckets. */
    histogram: HistogramCounts;

    /** Combined performance score out of 100 (secondary metric). */
    score: number;
};

export type SessionRecord = {
    id: string;
    /** Monotonic session number assigned when the session was archived. */
    number: number;
    startedAt: number;
    endedAt: number;
    summary: SessionSummary;
    /** Raw event log (retained for recent sessions; summaries are kept longer). */
    events?: CardEvent[];
};

export type ActiveSession = {
    id: string;
    startedAt: number;
    events: CardEvent[];
};

export type StoredStats = {
    version: 1;
    nextSessionNumber: number;
    activeSession: ActiveSession | null;
    sessions: SessionRecord[];
};

export type FruitBreakdownRow = {
    fruit: Fruit;
    label: string;
    opportunities: number;
    hits: number;
    misses: number;
    hitRate: number;
    avgReactionTime: number | null;
    fastestHitReactionTime: number | null;
    /** False alarms on boards where this fruit was visible but not at five. */
    falseAlarms: number;
    /** Boards without a winning combo where this fruit was visible. */
    nonOpportunitiesVisible: number;
};

export type ReactionDistributionMode = "correct" | "hits";

export type ReactionDistribution = {
    mode: ReactionDistributionMode;
    count: number;
    mean: number | null;
    median: number | null;
    stdDev: number | null;
    min: number | null;
    max: number | null;
    buckets: {
        label: string;
        count: number;
        share: number;
    }[];
};

export type DifficultyRow = {
    value: number;
    label: string;
    summary: SessionSummary;
};

export type DifficultyBreakdown = {
    byCardsVisible: DifficultyRow[];
    byFruitTypes: DifficultyRow[];
    byTriggerFruits: DifficultyRow[];
};

export type ScoreBreakdown = {
    total: number;
    accuracyPoints: number;
    speedPoints: number;
    consistencyPoints: number;
    balancedAccuracy: number;
    speedNorm: number;
    consistencyNorm: number;
};

export type ComparisonKind = "previous" | "last7" | "allTime" | "first";

export type BaselineMetrics = {
    sessionCount: number;
    avgReactionTime: number | null;
    hitRate: number | null;
    falseAlarmRate: number | null;
    correctRejectionRate: number | null;
    overallAccuracy: number | null;
    score: number | null;
};

export type ComparisonResult = {
    kind: ComparisonKind;
    target: BaselineMetrics | null;
    baseline: BaselineMetrics | null;
    baselineTitle: string;
    baselineDetail: string;
};

export type PersonalBestMetric = {
    value: number;
    sessionNumber: number;
    startedAt: number;
};

export type PersonalBests = {
    bestAvgReaction: PersonalBestMetric | null;
    bestAccuracy: PersonalBestMetric | null;
    bestScore: PersonalBestMetric | null;
    fastestSingleReaction: PersonalBestMetric | null;
    minQualifyingCards: number;
    usedFallbackThreshold: boolean;
};

export type TrainingInsight = {
    id: string;
    severity: "focus" | "watch" | "strength";
    category:
        | "hit-rate"
        | "false-alarms"
        | "consistency"
        | "reaction-time"
        | "fruit"
        | "difficulty"
        | "baseline";
    title: string;
    evidence: string;
    suggestion: string;
};

export type PracticeGoal = {
    id: string;
    label: string;
    target: string;
    current: string;
    detail: string;
};

export type TrainingAnalysis = {
    insights: TrainingInsight[];
    strengths: TrainingInsight[];
    plan: PracticeGoal[];
};
