import { formatNumber } from "./format";

/** HTML table shown in the ECharts "data view" toolbox feature. */
export function buildDataViewHtml(
    datasetSource: any[],
    seriesFormatMap: Record<string, any>,
    headerLabels: Record<string, string> = {}
): string {
    if (!datasetSource?.length) {
        return `<div class="p-4 text-gray-500 dark:text-gray-400">No data</div>`;
    }

    const headers = Object.keys(datasetSource[0]);
    const head = headers
        .map((h) => `<th class="px-4 py-2 text-left font-medium text-gray-700 dark:text-gray-200">${headerLabels[h] ?? h}</th>`)
        .join('');
    const body = datasetSource
        .map((row) => `
            <tr class="hover:bg-gray-100 dark:hover:bg-gray-800">
            ${headers.map((h) => {
                const value = formatNumber(row[h], seriesFormatMap[h]);
                return `<td class="px-4 py-2 text-gray-900 dark:text-gray-100">${value ?? ''}</td>`;
            }).join('')}
            </tr>`)
        .join('');

    return `
        <div class="overflow-x-auto p-4 bg-white dark:bg-gray-900">
            <table class="min-w-full border border-gray-300 dark:border-gray-700 text-sm">
                <thead class="bg-gray-50 dark:bg-gray-800"><tr>${head}</tr></thead>
                <tbody class="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">${body}</tbody>
            </table>
        </div>`;
}
