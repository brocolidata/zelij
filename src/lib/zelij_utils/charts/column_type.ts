import { getDatasetColumns } from "../stores";

export function getColumnType(datasetName: string, columnName: string) {
    const datasetColumns = getDatasetColumns(datasetName);
    if (!datasetColumns) return undefined;
    return datasetColumns.find((col) => col.value === columnName)?.type;
}
