export const formatDuration = (ms: number) =>
    `${Number(ms / 1000).toFixed(2)}s`;

export const formatMs = (ms: number | null | undefined) =>
    ms === null || ms === undefined || !Number.isFinite(ms)
        ? "—"
        : `${Math.round(ms)} ms`;

export const formatPercent = (
    rate: number | null | undefined,
    maxDigits = 1,
) => {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) {
        return "—";
    }
    return `${Number((rate * 100).toFixed(maxDigits))}%`;
};

/** Format a rate when the denominator is known; shows "—" for empty samples. */
export const formatRate = (rate: number, denominator: number, maxDigits = 1) =>
    denominator > 0 ? formatPercent(rate, maxDigits) : "—";

export const formatDelta = (
    delta: number | null,
    format: (value: number) => string,
) => {
    if (delta === null || !Number.isFinite(delta)) return "—";
    const rounded = Number(delta.toFixed(2));
    if (rounded === 0) return `±${format(Math.abs(rounded))}`;
    return `${delta > 0 ? "+" : "−"}${format(Math.abs(delta))}`;
};
