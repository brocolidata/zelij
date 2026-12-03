import type { DatasetColumn, Filter, QueryParams } from "./types";
import { metricAlias } from "./metric_alias";

const escapeSql = (v: unknown) => String(v).replace(/'/g, "''");

export function getWhereClauseForUI(filters: Filter[], datasetColumns: DatasetColumn[]): string {
    if (!filters?.length) return '';

    // Group filters by column, de-duplicating values
    const grouped = new Map<string, Set<any>>();
    for (const { column, value } of filters) {
        if (!grouped.has(column)) grouped.set(column, new Set());
        grouped.get(column)!.add(value);
    }

    const conditions: string[] = [];
    for (const [column, valueSet] of grouped) {
        const values = Array.from(valueSet);
        const columnType = datasetColumns.find(({ value }) => value === column)?.type ?? 'VARCHAR';
        const fmt = (v: any) => (columnType === "TIMESTAMP_NS" ? `epoch_ms(${v})` : `'${escapeSql(v)}'`);

        if (values.length === 1) {
            conditions.push(`"${column}" = ${fmt(values[0])}`);
        } else if (values.length > 1) {
            conditions.push(`"${column}" IN (${values.map(fmt).join(", ")})`);
        }
    }

    return conditions.length ? `WHERE ${conditions.join(" AND ")}` : '';
}

export function buildChartQuery(
    { dataset, dimensions, metrics, order_by }: QueryParams,
    datasetColumns: DatasetColumn[] = [],
    filters: Filter[] = [],
): string {
    if (!dataset || !metrics.main?.column) return "-- Invalid configuration";
    const mainDimension = dimensions?.main;
    const secondaryDimension = dimensions?.secondary;
    const mainMetric = metrics.main;
    const secondaryMetrics = metrics?.secondary || [];
    const orderByColumn = order_by?.column;
    const orderByStatement = orderByColumn ? `ORDER BY "${orderByColumn}" ${order_by.type}` : "";
    const mainAgg = mainMetric.aggregation.toLowerCase();
    const whereClause = getWhereClauseForUI(filters, datasetColumns);

    // CASE 1: Pivot table
    if (mainDimension && secondaryDimension) {
        return `
            WITH filtered as (
                SELECT * FROM ${dataset}
                ${whereClause}
            )
            PIVOT filtered
            ON "${secondaryDimension}"
            USING ${mainAgg}("${mainMetric.column}")
            GROUP BY "${mainDimension}"
            ${orderByStatement}
        `.trim();
    }

    // CASE 2: Grouped aggregation by main dimension
    if (mainDimension) {
        const selected = [mainMetric, ...secondaryMetrics].filter((m) => m.column && m.aggregation);
        const selectParts = [
            `"${mainDimension}"`,
            ...selected.map((m) => `${m.aggregation.toLowerCase()}("${m.column}") AS ${metricAlias(m)}`)
        ];
        return `
            SELECT
                ${selectParts.join(",\n  ")}
            FROM ${dataset}
            ${whereClause}
            GROUP BY "${mainDimension}"
            ${orderByStatement}
        `.trim();
    }

    // CASE 3: No dimension, simple aggregation
    return `
        SELECT ${mainAgg}("${mainMetric.column}") AS ${metricAlias(mainMetric)}
        FROM ${dataset}
        ${whereClause}
        ${orderByStatement}
    `.trim();
}
