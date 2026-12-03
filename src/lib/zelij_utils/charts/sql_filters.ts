import type { DatasetColumn, Filter } from "./types";

export function extractDatasetFromChartConfiguration(chartConfiguration: any): string | null {
    if (!chartConfiguration?.type) return null;

    if (chartConfiguration.type === 'ui' || chartConfiguration.type === 'kpi') {
        return chartConfiguration.configuration?.dataset ?? null;
    }

    if (chartConfiguration.type === 'advanced') {
        const query: string = chartConfiguration.configuration?.sqlQuery ?? '';
        const match = query.match(/from\s+([`"]?[\w.]+[`"]?)/i);
        if (match?.[1]) return match[1].replace(/[`"]/g, '');
    }

    return null;
}

export function formatValueForSql(value, type: string) {
    switch (type.toUpperCase()) {
        case 'INTEGER':
        case 'NUMERIC':
        case 'DECIMAL':
        case 'FLOAT':
        case 'DOUBLE':
            return String(value);
        default:
            // VARCHAR, TEXT, DATE, DATETIME, TIMESTAMP and unknown types are quoted
            return `'${String(value).replace(/'/g, "''")}'`;
    }
}

/**
 * Wraps a user-written SQL query: the first FROM/JOIN table is replaced by a
 * `filtered_data` CTE that applies the dashboard filters (and the query's own WHERE).
 */
export function addWhereStatement(
    query: string,
    datasetColumns: DatasetColumn[] = [],
    filters: Filter[] = [],
): string {
    // Simplification: only the first table after FROM/JOIN is detected (no subqueries).
    const match = query.match(/(?:FROM|JOIN)\s+([a-zA-Z0-9_`"\[\]\.]+)/i);

    if (!match?.[1]) {
        console.error("Could not extract table name from the original query. Please ensure it contains a 'FROM' or 'JOIN' clause with a clear table name.");
        return query;
    }

    const originalTableName = match[1];
    const cteName = 'filtered_data';

    const grouped = new Map<string, Set<any>>();
    for (const { column, value } of filters ?? []) {
        if (!grouped.has(column)) grouped.set(column, new Set());
        grouped.get(column)!.add(value);
    }

    const newClauses: string[] = [];
    for (const [column, valueSet] of grouped) {
        const values = Array.from(valueSet);
        const columnType = datasetColumns.find((c) => c.value === column)?.type ?? 'VARCHAR';
        if (values.length === 1) {
            newClauses.push(`${column} = ${formatValueForSql(values[0], columnType)}`);
        } else if (values.length > 1) {
            newClauses.push(`${column} IN (${values.map((v) => formatValueForSql(v, columnType)).join(', ')})`);
        }
    }

    const existingConditions = query.match(/WHERE\s+(.*)/is)?.[1]?.trim() ?? '';

    let cteWhere = '';
    if (newClauses.length && existingConditions) {
        cteWhere = ` WHERE (${existingConditions}) AND (${newClauses.join(' AND ')})`;
    } else if (newClauses.length) {
        cteWhere = ` WHERE ${newClauses.join(' AND ')}`;
    } else if (existingConditions) {
        cteWhere = ` WHERE ${existingConditions}`;
    }

    const cte = `WITH ${cteName} AS (\n  SELECT *\n  FROM ${originalTableName}${cteWhere}\n)`;
    const withoutWhere = query.replace(/\s+WHERE\s+.*$/is, '');
    return `${cte}\n${withoutWhere.replace(originalTableName, cteName)}`;
}

/** All table names referenced after FROM / JOIN (quotes stripped, duplicates removed). */
export function extractTableNames(sql: string): string[] {
    const names = new Set<string>();
    for (const m of (sql ?? '').matchAll(/(?:from|join)\s+([`"]?[\w.]+[`"]?)/gi)) {
        names.add(m[1].replace(/[`"]/g, ''));
    }
    return [...names];
}
