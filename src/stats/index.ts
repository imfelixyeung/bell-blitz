export {
    CV_FULL_SCORE,
    CV_ZERO_SCORE,
    REACTION_BUCKET_LABELS,
    SCORE_WEIGHTS,
    SPEED_FULL_SCORE_MS,
    SPEED_ZERO_SCORE_MS,
    clamp,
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
export type { ScoreInputs } from "./compute";

export {
    COMPARISON_OPTIONS,
    MIN_QUALIFYING_CARDS,
    computeBaselineMetrics,
    computeComparison,
    computePersonalBests,
    summaryToMetrics,
} from "./progress";
export type { PersonalBestSource } from "./progress";

export { analyzeTraining } from "./insights";

export {
    aggregateSummaries,
    buildAggregateScopedData,
    buildLiveScopedData,
    buildSessionScopedData,
    describeSessionOption,
    resolveScopeData,
} from "./aggregate";
export type { ScopedStatsData } from "./aggregate";

export {
    MAX_EVENTS_PER_SESSION_STORED,
    MAX_SESSIONS_WITH_EVENTS,
    MAX_STORED_SESSIONS,
    STORAGE_KEY,
    archiveSession,
    buildExportPayload,
    createEmptyStoredStats,
    downloadJson,
    getBrowserStorage,
    loadStoredStats,
    makeId,
    persistActiveSession,
    pruneRawEvents,
    recoverInitialStoredStats,
    sanitizeStoredStats,
    saveStoredStats,
} from "./storage";
export type { StorageLike } from "./storage";

export type {
    ActiveSession,
    BaselineMetrics,
    CardEvent,
    ComparisonKind,
    ComparisonResult,
    DecisionOutcome,
    DifficultyBreakdown,
    DifficultyRow,
    FruitBreakdownRow,
    HistogramCounts,
    PersonalBestMetric,
    PersonalBests,
    PracticeGoal,
    ReactionDistribution,
    ReactionDistributionMode,
    ScoreBreakdown,
    SessionRecord,
    SessionSummary,
    StatsTab,
    StoredStats,
    TrainingAnalysis,
    TrainingInsight,
} from "./types";
