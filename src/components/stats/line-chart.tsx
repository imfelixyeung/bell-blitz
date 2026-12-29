import { clamp } from "@/stats";
import { useId } from "react";

export type LineChartPoint = {
    /** Full label for tooltips, e.g. "Session #4" or "Live session". */
    label: string;
    /** Compact x-axis label, e.g. "#4" or "Live". */
    shortLabel: string;
    value: number | null;
    isLive?: boolean;
    /** Extra context lines shown in the hover tooltip (e.g. hit rate). */
    contextLines?: string[];
};

export type LineChartProps = {
    title: string;
    points: LineChartPoint[];
    formatValue: (value: number) => string;
    colorVar?: string;
    /** Fixed domain bounds (e.g. 0..1 for rates or 0..100 for score). */
    fixedMin?: number;
    fixedMax?: number;
    domainFloor?: number;
    domainCeiling?: number;
    minSpan: number;
    padRatio?: number;
    baselineValue?: number | null;
    baselineLabel?: string;
    footer?: string;
};

const WIDTH = 480;
const HEIGHT = 216;
const PAD = { top: 16, right: 18, bottom: 30, left: 48 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

export const computeYDomain = (
    values: number[],
    options: {
        fixedMin?: number;
        fixedMax?: number;
        domainFloor?: number;
        domainCeiling?: number;
        minSpan: number;
        padRatio: number;
    },
): [number, number] => {
    const {
        fixedMin,
        fixedMax,
        domainFloor,
        domainCeiling,
        minSpan,
        padRatio,
    } = options;

    if (values.length === 0) {
        const lo = fixedMin ?? domainFloor ?? 0;
        const hi = fixedMax ?? lo + Math.max(minSpan, 1);
        return [lo, hi];
    }

    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    let lo =
        fixedMin !== undefined
            ? fixedMin
            : rawMin - Math.max(rawMax - rawMin, minSpan) * padRatio;
    let hi =
        fixedMax !== undefined
            ? fixedMax
            : rawMax + Math.max(rawMax - rawMin, minSpan) * padRatio;

    if (fixedMin === undefined && hi - lo < minSpan) {
        const mid = (lo + hi) / 2;
        lo = mid - minSpan / 2;
        hi = mid + minSpan / 2;
    }

    if (domainFloor !== undefined && lo < domainFloor) {
        lo = domainFloor;
        if (fixedMax === undefined) hi = Math.max(hi, lo + minSpan);
    }
    if (domainCeiling !== undefined && hi > domainCeiling) {
        hi = domainCeiling;
        if (fixedMin === undefined) lo = Math.min(lo, hi - minSpan);
        if (domainFloor !== undefined) lo = Math.max(lo, domainFloor);
    }

    if (hi <= lo) hi = lo + Math.max(minSpan, 1);
    return [lo, hi];
};

export const LineChart = ({
    title,
    points,
    formatValue,
    colorVar = "var(--accent)",
    fixedMin,
    fixedMax,
    domainFloor,
    domainCeiling,
    minSpan,
    padRatio = 0.15,
    baselineValue = null,
    baselineLabel = "Avg",
    footer,
}: LineChartProps) => {
    const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const gradientId = `lc-grad-${rawId}`;

    const validValues = points
        .map((p) => p.value)
        .filter((v): v is number => v !== null && Number.isFinite(v));
    const domainInputs =
        baselineValue !== null && Number.isFinite(baselineValue)
            ? [...validValues, baselineValue]
            : validValues;

    const [yMin, yMax] = computeYDomain(domainInputs, {
        fixedMin,
        fixedMax,
        domainFloor,
        domainCeiling,
        minSpan,
        padRatio,
    });

    const n = points.length;
    const xAt = (index: number) =>
        n <= 1 ? PAD.left + PLOT_W / 2 : PAD.left + (index / (n - 1)) * PLOT_W;
    const yAt = (value: number) =>
        PAD.top + (1 - clamp((value - yMin) / (yMax - yMin), 0, 1)) * PLOT_H;

    const ticks = [0, 1, 2, 3, 4].map((i) => yMin + ((yMax - yMin) * i) / 4);

    // Label thinning so x-axis never overlaps on narrow screens.
    const maxLabels = 6;
    const labelIndices = new Set<number>();
    if (n > 0) {
        const count = Math.min(n, maxLabels);
        for (let i = 0; i < count; i += 1) {
            labelIndices.add(Math.round((i / (count - 1 || 1)) * (n - 1)));
        }
    }

    const segments: string[] = [];
    let started = false;
    points.forEach((point, index) => {
        if (point.value === null || !Number.isFinite(point.value)) return;
        const x = xAt(index);
        const y = yAt(point.value);
        segments.push(`${started ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`);
        started = true;
    });
    const linePath = segments.join(" ");
    const areaPath =
        segments.length >= 2
            ? `${linePath} L${xAt(
                  points.reduce(
                      (lastIdx, p, idx) => (p.value !== null ? idx : lastIdx),
                      0,
                  ),
              ).toFixed(1)},${(PAD.top + PLOT_H).toFixed(1)} L${xAt(
                  points.findIndex((p) => p.value !== null),
              ).toFixed(1)},${(PAD.top + PLOT_H).toFixed(1)} Z`
            : "";

    const baselineY =
        baselineValue !== null && Number.isFinite(baselineValue)
            ? yAt(baselineValue)
            : null;

    return (
        <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-bold text-foreground">{title}</h4>
                {footer && (
                    <span className="text-xs font-medium text-muted tabular-nums">
                        {footer}
                    </span>
                )}
            </div>
            <svg
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="h-auto w-full select-none overflow-visible"
                role="img"
                aria-label={title}
            >
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop
                            offset="0%"
                            stopColor={colorVar}
                            stopOpacity="0.2"
                        />
                        <stop
                            offset="100%"
                            stopColor={colorVar}
                            stopOpacity="0.01"
                        />
                    </linearGradient>
                </defs>

                {/* Horizontal grid lines & y-axis labels */}
                {ticks.map((tick, index) => {
                    const y = yAt(tick);
                    return (
                        <g key={index}>
                            <line
                                x1={PAD.left}
                                x2={WIDTH - PAD.right}
                                y1={y}
                                y2={y}
                                stroke="var(--border)"
                                strokeWidth="1"
                                strokeDasharray={
                                    index === 0 ? undefined : "3 3"
                                }
                            />
                            <text
                                x={PAD.left - 8}
                                y={y + 3.5}
                                textAnchor="end"
                                fontSize="10.5"
                                fill="var(--muted)"
                                className="tabular-nums"
                            >
                                {formatValue(tick)}
                            </text>
                        </g>
                    );
                })}

                {/* Baseline reference */}
                {baselineY !== null && (
                    <g>
                        <line
                            x1={PAD.left}
                            x2={WIDTH - PAD.right}
                            y1={baselineY}
                            y2={baselineY}
                            stroke="var(--muted)"
                            strokeOpacity="0.7"
                            strokeWidth="1.5"
                            strokeDasharray="5 4"
                        />
                        <text
                            x={WIDTH - PAD.right}
                            y={baselineY - 5}
                            textAnchor="end"
                            fontSize="10"
                            fontWeight="600"
                            fill="var(--muted)"
                        >
                            {baselineLabel}
                        </text>
                    </g>
                )}

                {validValues.length === 0 ? (
                    <text
                        x={PAD.left + PLOT_W / 2}
                        y={PAD.top + PLOT_H / 2}
                        textAnchor="middle"
                        fontSize="12"
                        fill="var(--muted)"
                    >
                        No data in range yet
                    </text>
                ) : (
                    <>
                        {areaPath && (
                            <path d={areaPath} fill={`url(#${gradientId})`} />
                        )}
                        <path
                            d={linePath}
                            fill="none"
                            stroke={colorVar}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </>
                )}

                {/* Data points + generous hover targets with native tooltips */}
                {points.map((point, index) => {
                    const x = xAt(index);
                    const bandWidth = n > 1 ? PLOT_W / (n - 1) : PLOT_W;
                    const hasValue =
                        point.value !== null && Number.isFinite(point.value);
                    return (
                        <g key={`${point.label}-${index}`}>
                            {labelIndices.has(index) && (
                                <text
                                    x={x}
                                    y={HEIGHT - 8}
                                    textAnchor="middle"
                                    fontSize="10.5"
                                    fontWeight={point.isLive ? "700" : "500"}
                                    fill={
                                        point.isLive ? colorVar : "var(--muted)"
                                    }
                                >
                                    {point.shortLabel}
                                </text>
                            )}
                            {hasValue && (
                                <circle
                                    cx={x}
                                    cy={yAt(point.value!)}
                                    r={point.isLive ? 4.5 : 3.5}
                                    fill={
                                        point.isLive
                                            ? "var(--surface)"
                                            : colorVar
                                    }
                                    stroke={colorVar}
                                    strokeWidth="2"
                                />
                            )}
                            <rect
                                x={x - bandWidth / 2}
                                y={PAD.top - 8}
                                width={bandWidth}
                                height={PLOT_H + 16}
                                fill="transparent"
                            >
                                <title>
                                    {[
                                        `${point.label}${
                                            point.isLive ? " (live)" : ""
                                        }`,
                                        `${title}: ${
                                            hasValue
                                                ? formatValue(point.value!)
                                                : "—"
                                        }`,
                                        ...(point.contextLines ?? []),
                                    ].join("\n")}
                                </title>
                            </rect>
                        </g>
                    );
                })}
            </svg>
            <p className="mt-1 text-[11px] text-muted">
                Hover a point for details
                {baselineY !== null
                    ? ` · dashed line = ${baselineLabel.toLowerCase()}`
                    : ""}
                {points.some((p) => p.isLive)
                    ? " · hollow dot = live session"
                    : ""}
            </p>
        </div>
    );
};
