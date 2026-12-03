import { metricAlias } from "./metric_alias";

const AGGREGATION_LABELS: Record<string, string> = {
    sum: "Sum",
    count: "Count",
    avg: "Average",
    min: "Min",
    max: "Max",
};

/** Human label of a metric, e.g. { column: "Order ID", aggregation: "count" } -> "Count of Order ID" */
export function metricLabel(metric: { column: string; aggregation: string }): string {
    const agg = (metric.aggregation ?? "").toLowerCase();
    return `${AGGREGATION_LABELS[agg] ?? metric.aggregation} of ${metric.column}`;
}

/**
 * Display name of a series: explicit `label` wins, then the label of the metric it comes from
 * (series columns are SQL aliases like count_Order_ID), then the raw column (e.g. a pivot value).
 */
export function getSeriesLabel(
    series: { column: string; label?: string },
    metrics?: { main?: any; secondary?: any[] }
): string {
    if (series.label) return series.label;
    const all = [metrics?.main, ...(metrics?.secondary ?? [])].filter((m) => m?.column && m?.aggregation);
    const match = all.find((m) => metricAlias(m) === series.column);
    return match ? metricLabel(match) : series.column;
}
