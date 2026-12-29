import { useGame } from "@/game";
import { clamp, describeSessionOption, type TrainingInsight } from "@/stats";
import { Button } from "@heroui/react";
import { cn } from "@heroui/styles";
import {
    ArrowDownRight,
    ArrowUpRight,
    CircleCheck,
    Minus,
    Sparkles,
    TriangleAlert,
    type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

export const selectClassName =
    "h-9 w-full rounded-lg border border-border bg-field px-2.5 text-xs font-medium text-foreground outline-none transition-colors focus:border-focus sm:w-auto sm:text-sm";

export const ScopeSelector = ({ label }: { label?: string }) => {
    const { statsSessionKey, setStatsSessionKey, sessions, history } =
        useGame();
    const sortedSessions = [...sessions].sort(
        (a, b) => a.startedAt - b.startedAt || a.number - b.number,
    );
    const recentFirst = [...sortedSessions].reverse();

    // Ensure the current value is represented in the select even if scope came
    // from an aggregate/fallback not listed.
    const hasValue =
        statsSessionKey === "current" ||
        statsSessionKey === "last7" ||
        statsSessionKey === "all" ||
        sortedSessions.some((s) => s.id === statsSessionKey);

    return (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <label
                htmlFor="stats-scope-select"
                className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted"
            >
                {label ?? "Showing stats for"}
            </label>
            <select
                id="stats-scope-select"
                className={selectClassName}
                value={hasValue ? statsSessionKey : "current"}
                onChange={(e) => setStatsSessionKey(e.target.value)}
            >
                <option value="current">
                    Current session (live)
                    {history.length > 0 ? ` · ${history.length} cards` : ""}
                </option>
                <optgroup label="Aggregate completed sessions">
                    <option value="last7">
                        Last 7 sessions
                        {sortedSessions.length > 0
                            ? ` (${sortedSessions.slice(-7).length} available)`
                            : ""}
                    </option>
                    <option value="all">
                        All completed sessions ({sortedSessions.length})
                    </option>
                </optgroup>
                {recentFirst.length > 0 && (
                    <optgroup label="Individual completed sessions">
                        {recentFirst.map((session) => (
                            <option key={session.id} value={session.id}>
                                {describeSessionOption(session)}
                            </option>
                        ))}
                    </optgroup>
                )}
            </select>
        </div>
    );
};

export const SectionCard = ({
    title,
    subtitle,
    icon: Icon,
    actions,
    children,
    className,
    bodyClassName,
}: {
    title?: ReactNode;
    subtitle?: ReactNode;
    icon?: LucideIcon;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
}) => (
    <section
        className={cn(
            "rounded-2xl border border-border bg-surface shadow-surface",
            className,
        )}
    >
        {(title || actions) && (
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-start gap-2.5">
                    {Icon && (
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
                            <Icon className="size-4" />
                        </div>
                    )}
                    <div className="min-w-0">
                        {title && (
                            <h3 className="text-sm font-bold text-foreground sm:text-base">
                                {title}
                            </h3>
                        )}
                        {subtitle && (
                            <p className="mt-0.5 text-xs text-muted sm:text-sm">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>
                {actions && <div className="shrink-0">{actions}</div>}
            </div>
        )}
        <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
);

export const RateBar = ({
    value,
    className,
    barClassName,
}: {
    /** 0..1 */
    value: number;
    className?: string;
    barClassName?: string;
}) => (
    <div
        className={cn(
            "h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary",
            className,
        )}
    >
        <div
            className={cn("h-full rounded-full bg-accent", barClassName)}
            style={{ width: `${clamp(value, 0, 1) * 100}%` }}
        />
    </div>
);

export const DeltaBadge = ({
    delta,
    higherIsBetter,
    formatAbs,
    className,
}: {
    delta: number | null;
    higherIsBetter: boolean;
    formatAbs: (absDelta: number) => string;
    className?: string;
}) => {
    if (delta === null || !Number.isFinite(delta)) {
        return (
            <span className="text-xs font-medium text-muted tabular-nums">
                —
            </span>
        );
    }

    const tolerance = Math.abs(delta) * 1e-6;
    const isFlat = Math.abs(delta) <= Math.max(1e-9, tolerance * 1e-3);
    const isGood = !isFlat && (higherIsBetter ? delta > 0 : delta < 0);
    const Icon = isFlat ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
    const sign = isFlat ? "±" : delta > 0 ? "+" : "−";

    return (
        <span
            className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums",
                isFlat
                    ? "bg-default-soft text-muted"
                    : isGood
                      ? "bg-success-soft text-success-soft-foreground"
                      : "bg-danger-soft text-danger-soft-foreground",
                className,
            )}
            title={
                isFlat
                    ? "No change from baseline"
                    : isGood
                      ? "Improvement over baseline"
                      : "Worse than baseline"
            }
        >
            <Icon className="size-3" />
            {sign}
            {formatAbs(Math.abs(delta))}
        </span>
    );
};

export const formatPpAbs =
    (digits = 1) =>
    (absDelta: number) =>
        `${(absDelta * 100).toFixed(digits)} pp`;

export const formatMsAbs = (absDelta: number) => `${Math.round(absDelta)} ms`;

export const formatScoreAbs = (absDelta: number) =>
    `${absDelta.toFixed(absDelta >= 10 || Number.isInteger(absDelta) ? 0 : 1)} pts`;

export const EmptyState = ({
    icon: Icon = Sparkles,
    title,
    description,
    actionLabel,
    onAction,
}: {
    icon?: LucideIcon;
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
}) => (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center">
        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground">
            <Icon className="size-6" />
        </div>
        <h3 className="text-base font-bold text-foreground">{title}</h3>
        <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>
        {actionLabel && onAction && (
            <Button
                className="mt-4"
                size="sm"
                variant="primary"
                onPress={onAction}
            >
                {actionLabel}
            </Button>
        )}
    </div>
);

export const OptimiseBanner = () => (
    <div className="grid gap-3 rounded-2xl border border-border bg-surface-secondary/60 p-4 sm:grid-cols-2 sm:p-5">
        <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-success-soft-foreground">
                <CircleCheck className="size-3.5" />
                Maximise
            </div>
            <p className="mt-1.5 text-sm font-semibold text-foreground">
                Hit rate · Correct rejection rate · Reaction consistency
            </p>
            <p className="mt-1 text-xs text-muted">
                Catch every five, pass on every non-five, and keep a steady
                rhythm (low standard deviation).
            </p>
        </div>
        <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-danger-soft-foreground">
                <TriangleAlert className="size-3.5" />
                Minimise
            </div>
            <p className="mt-1.5 text-sm font-semibold text-foreground">
                Reaction time · Miss rate · False alarm rate
            </p>
            <p className="mt-1 text-xs text-muted">
                Never chase speed at the expense of accuracy — push ms down only
                once hit rate ≥ 90% and false alarms ≤ 8%.
            </p>
        </div>
    </div>
);

export const InsightCard = ({ insight }: { insight: TrainingInsight }) => {
    const isStrength = insight.severity === "strength";
    const isFocus = insight.severity === "focus";
    const badgeClass = isStrength
        ? "bg-success-soft text-success-soft-foreground"
        : isFocus
          ? "bg-danger-soft text-danger-soft-foreground"
          : "bg-warning-soft text-warning-soft-foreground";
    const badgeLabel = isStrength
        ? "Strength"
        : isFocus
          ? "Focus area"
          : "Watch";

    return (
        <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-foreground">
                    {insight.title}
                </h4>
                <span
                    className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                        badgeClass,
                    )}
                >
                    {badgeLabel}
                </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
                {insight.evidence}
            </p>
            <p className="mt-2 rounded-lg bg-surface-secondary/70 px-3 py-2 text-xs leading-relaxed text-muted sm:text-sm">
                <span className="font-semibold text-foreground">
                    Next step:{" "}
                </span>
                {insight.suggestion}
            </p>
        </div>
    );
};
