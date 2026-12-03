export const aggregationOptions = [
    { label: "Sum", value: "sum" },
    { label: "Count", value: "count" },
    { label: "Average", value: "avg" },
    { label: "Min", value: "min" },
    { label: "Max", value: "max" }
];

export function getDataSourceOptions(data_sources) {
    return data_sources.map((source) => ({
        label: source.label,
        value: source.name,
    }));
}

export function getDataColumnsOptions(chartDataColumns) {
    return chartDataColumns.map((col) => ({
        label: col,
        value: col,
    }));
}
