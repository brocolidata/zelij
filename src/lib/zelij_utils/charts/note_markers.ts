export type NotePoint = { column: string; value: any; seriesIndex?: number };
export type MarkerNote = { id: string; kind?: string; point?: NotePoint | null };

const sameValue = (a: any, b: any) => a === b || String(a) === String(b);

/**
 * ECharts markPoint data (one array per series) pinning the notes taken on a data point of this tile.
 * `rows` are the chart's dataset rows; `seriesColumns` the column plotted by each series.
 */
export function buildNoteMarkers(
    notes: MarkerNote[],
    rows: Record<string, any>[],
    opts: { dimension: string; seriesColumns: string[]; dimensionOnY?: boolean }
): any[][] {
    const perSeries: any[][] = opts.seriesColumns.map(() => []);
    for (const note of notes) {
        const point = note.point;
        if (!point || point.column !== opts.dimension) continue;
        const seriesIndex = Math.min(Math.max(point.seriesIndex ?? 0, 0), opts.seriesColumns.length - 1);
        const metricColumn = opts.seriesColumns[seriesIndex];
        const row = rows.find((r) => sameValue(r[opts.dimension], point.value));
        if (!row || metricColumn === undefined) continue;
        const metric = row[metricColumn];
        perSeries[seriesIndex].push({
            name: String(note.id),
            noteId: note.id,
            coord: opts.dimensionOnY ? [metric, row[opts.dimension]] : [row[opts.dimension], metric],
        });
    }
    return perSeries;
}

/** Styling shared by all note pins. */
export function markPointOptions(data: any[]) {
    return {
        symbol: "pin",
        symbolSize: 34,
        itemStyle: { color: "#f59e0b", shadowBlur: 6, shadowColor: "rgba(0,0,0,0.25)" },
        label: { show: true, formatter: "✎", color: "#fff", fontSize: 12 },
        animation: true,
        data,
    };
}
