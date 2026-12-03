export type Metric = {
    column: string;
    aggregation: "SUM" | "AVG" | "COUNT" | "MIN" | "MAX" | string;
};

export type QueryParams = {
    dataset: string;
    dimensions: { main: string; secondary: string };
    metrics: { main: Metric; secondary?: Metric[] };
    order_by: { column: string; type: "asc" | "desc" | "" };
};

export type DatasetColumn = { label: string; value: string; type: string };
export type Filter = { column: string; value: any };
