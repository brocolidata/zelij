import { metricAlias } from "./metric_alias";

const defaultSeries = (column: string) => ({
    column,
    type: "bar",
    number_format: { type: "integer" },
});

export function inferSeries({
    mainDimension,
    secondaryDimension,
    mainMetric,
    secondaryMetrics = [],
    columns
}) {
    // Case 1: main dimension + main metric
    if (mainDimension && mainMetric?.column && !secondaryDimension && secondaryMetrics.length === 0) {
        return [defaultSeries(metricAlias(mainMetric))];
    }

    // Case 2: pivoted by secondary dimension (one series per pivoted column)
    if (mainDimension && secondaryDimension && mainMetric?.column) {
        return columns
            .filter((col) => col !== mainDimension && col !== secondaryDimension)
            .map(defaultSeries);
    }

    // Case 3: main dimension, main metric and secondary metrics
    if (mainDimension && mainMetric?.column && secondaryMetrics.length > 0) {
        return [mainMetric, ...secondaryMetrics]
            .filter((m) => m?.column)
            .map((m) => defaultSeries(metricAlias(m)));
    }

    return [];
}
