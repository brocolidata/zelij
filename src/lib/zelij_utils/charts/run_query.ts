import { getDataByQuery } from "../duckdb";

/** Runs a query and returns { columns, rows }. Throws on failure. */
export async function queryRows(sql: string) {
    const arrowTable = await getDataByQuery(sql);
    const columns = arrowTable.schema.fields.map((field) => field.name);
    const rows = arrowTable.toArray().map((row) => {
        const rowData = {};
        for (const col of columns) rowData[col] = row[col];
        return rowData;
    });
    return { columns, rows };
}

/** Like queryRows but never throws: failures are logged and yield empty results. */
export async function runChartQuery(chartQuery) {
    try {
        return await queryRows(chartQuery);
    } catch (error) {
        console.error("Error executing query:", error);
        return { columns: [], rows: [] };
    }
}
