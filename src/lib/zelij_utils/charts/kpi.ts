import { getWhereClauseForUI } from "./query";
import type { DatasetColumn, Filter } from "./types";

export type KpiConfig = {
    dataset: string;
    label?: string;
    metric: { column: string; aggregation: string };
    number_format?: { type: string; currency?: string; decimals?: number };
    trend?: { dimension?: string; grain?: string } | null;
};

export const KPI_GRAINS = ["day", "week", "month", "quarter", "year"];

/** SQL for the headline number and (optionally) the sparkline trend of a KPI tile. */
export function buildKpiQueries(config: KpiConfig, datasetColumns: DatasetColumn[] = [], filters: Filter[] = []) {
    const { dataset, metric, trend } = config;
    if (!dataset || !metric?.column || !metric?.aggregation) return null;
    const agg = `${metric.aggregation.toLowerCase()}("${metric.column}")`;
    const where = getWhereClauseForUI(filters, datasetColumns);
    const valueSql = `SELECT ${agg} AS value FROM ${dataset} ${where}`.trim();
    // optional time grain buckets a date dimension (e.g. per month) so the change vs the previous point is meaningful
    const bucket = trend?.dimension
        ? KPI_GRAINS.includes(trend.grain ?? "") ? `date_trunc('${trend.grain}', "${trend.dimension}")` : `"${trend.dimension}"`
        : "";
    const trendSql = trend?.dimension
        ? `SELECT ${bucket} AS label, ${agg} AS value FROM ${dataset} ${where} GROUP BY 1 ORDER BY 1`.replace(/\s+/g, " ")
        : null;
    return { valueSql, trendSql };
}

/** Change between the last two points of a trend. pct is null when the previous value is 0. */
export function computeDelta(values: number[]): { abs: number; pct: number | null; direction: "up" | "down" | "flat" } | null {
    const clean = values.map(Number).filter((v) => Number.isFinite(v));
    if (clean.length < 2) return null;
    const last = clean[clean.length - 1];
    const prev = clean[clean.length - 2];
    const abs = last - prev;
    return { abs, pct: prev === 0 ? null : (abs / Math.abs(prev)) * 100, direction: abs > 0 ? "up" : abs < 0 ? "down" : "flat" };
}

/** SVG path for a sparkline in a w x h box. */
export function sparklinePath(values: number[], width = 120, height = 32, pad = 2): string {
    const v = values.map(Number).filter((x) => Number.isFinite(x));
    if (v.length < 2) return "";
    const min = Math.min(...v);
    const max = Math.max(...v);
    const span = max - min || 1;
    const stepX = (width - pad * 2) / (v.length - 1);
    return v
        .map((y, i) => {
            const px = pad + i * stepX;
            const py = pad + (height - pad * 2) * (1 - (y - min) / span);
            return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(" ");
}

/** 1234 -> "1.2K", 3_400_000 -> "3.4M" */
export function formatCompact(value: number): string {
    if (!Number.isFinite(value)) return String(value);
    const abs = Math.abs(value);
    if (abs < 1000) return String(Math.round(value * 100) / 100);
    return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
