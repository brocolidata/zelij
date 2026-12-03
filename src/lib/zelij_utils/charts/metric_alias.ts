import type { Metric } from "./types";

/** Column alias produced by the grouped-aggregation query for a metric, e.g. sum_Order_Total */
export function metricAlias(metric: Pick<Metric, "column" | "aggregation">): string {
    return `${metric.aggregation.toLowerCase()}_${metric.column.replace(/\s/g, "_")}`;
}
