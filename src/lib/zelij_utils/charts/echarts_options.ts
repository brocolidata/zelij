import { getColumnType } from "./column_type";
import { formatNumber } from "./format";
import { buildDataViewHtml } from "./data_view";
import { getSeriesLabel, metricLabel } from "./labels";

/** Toolbox icon colours: visible at rest, stronger on hover, readable in both themes. */
export function toolboxIconStyle(theme: string) {
    const dark = theme === 'dark';
    return {
        iconStyle: { borderColor: dark ? '#6b7280' : '#9ca3af' },
        emphasis: { iconStyle: { borderColor: dark ? '#f3f4f6' : '#1e2939' } },
    };
}

/** Type + look of a series: rounded bars, smooth lines, soft area fills ("area" is a line with an area). */
export function seriesStyle(type: string, horizontal: boolean) {
    switch (type) {
        case 'bar':
            return { type: 'bar', itemStyle: { borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] } };
        case 'area':
            return { type: 'line', smooth: true, symbol: 'none', areaStyle: { opacity: 0.25 } };
        case 'line':
            return { type: 'line', smooth: true, symbolSize: 5 };
        default:
            return { type };
    }
}

export function getDimensionAxisType(columnType?: string): "category" | "time" | "value" {
    if (columnType && ["VARCHAR", "BIGINT", "DOUBLE"].includes(columnType)) return "category";
    if (columnType === "TIMESTAMP_NS") return "time";
    return "value";
}

export function buildOptionsFromUI({
    dataset,
    dimensions,
    metrics,
    series,
    dimension_on_Y_axis,
    stacked_series,
    properties,
    theme = 'light',
    hideTitle = false
}) {
    const mainDimension = dimensions?.main;
    const mainMetric = metrics.main;
    if (!mainDimension || !mainMetric || !series) {
        return {};
    }

    const dark = theme === 'dark';
    const dimensionAxisType = getDimensionAxisType(getColumnType(dataset, mainDimension));

    // readable names for legend / tooltip / data view
    const labelOf = (s) => getSeriesLabel(s, metrics);
    const columnLabels = Object.fromEntries(series.map((s) => [s.column, labelOf(s)]));
    const mainMetricLabel = mainMetric.column && mainMetric.aggregation ? metricLabel(mainMetric) : mainMetric.column;

    const columnBySeriesName = Object.fromEntries(series.map((s) => [labelOf(s), s.column]));

    // number_format lookup by column and by displayed name
    const seriesFormatMap = Object.fromEntries(
        series.flatMap((s) => [[s.column, s.number_format], [labelOf(s), s.number_format]])
    );

    const xAxisField = dimension_on_Y_axis ? mainMetricLabel : mainDimension;
    const yAxisField = dimension_on_Y_axis ? mainDimension : mainMetricLabel;

    const selectItemStyle = {
        borderColor: dark ? '#fff' : '#000',
        borderWidth: 2,
        shadowBlur: 8,
        shadowColor: dark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.4)'
    };


    return {
        dataset: {
            // The `source` is injected separately in the component
        },
        grid: { left: '3%', right: '3%', ...(hideTitle ? { top: 40 } : {}) },
        // the tile frame shows the title as HTML when hideTitle is set
        title: hideTitle
            ? { show: false }
            : {
                text: properties?.label || '',
                subtext: properties?.description || '',
                left: 'center'
            },
        tooltip: {
            trigger: 'axis',
            formatter: function (params) {
                const paramList = Array.isArray(params) ? params : [params];
                const lines = [`<b>${paramList[0]?.axisValueLabel ?? ''}</b>`];
                for (const item of paramList) {
                    const value = item.value?.[item.encode?.y?.[0]] ?? item.data?.[columnBySeriesName[item.seriesName] ?? item.seriesName];
                    const formatted = formatNumber(value, seriesFormatMap[item.seriesName]);
                    lines.push(`${item.marker} ${item.seriesName}: ${formatted}`);
                }
                return lines.join('<br/>');
            }
        },
        toolbox: {
            ...toolboxIconStyle(theme),
            feature: {
                dataView: {
                    show: true,
                    readOnly: true,
                    backgroundColor: dark ? '#1f2937' : '#ffffff',
                    optionToContent: (opt) => buildDataViewHtml(opt.dataset?.[0]?.source || [], seriesFormatMap, columnLabels)
                }
            }
        },
        legend: { top: 'bottom' },
        xAxis: {
            type: dimension_on_Y_axis ? 'value' : dimensionAxisType,
            ...(dimension_on_Y_axis ? { name: xAxisField } : {})
        },
        yAxis: {
            type: dimension_on_Y_axis ? dimensionAxisType : 'value',
            ...(dimension_on_Y_axis ? {} : { name: yAxisField })
        },
        animationDuration: 600,
        animationEasing: 'cubicOut',
        series: series.map((s) => ({
            ...seriesStyle(s.type || 'bar', !!dimension_on_Y_axis),
            name: labelOf(s),
            encode: {
                x: dimension_on_Y_axis ? s.column : mainDimension,
                y: dimension_on_Y_axis ? mainDimension : s.column,
            },
            ...(stacked_series === true ? { stack: 'total' } : {}),
            select: { itemStyle: selectItemStyle },
            selectedMode: 'multiple',
            emphasis: { focus: 'self' }
        })),
        ...(dimensionAxisType === "time" ? {
            dataZoom: [
                { type: 'inside', start: 0, end: 100 },
                { start: 0, end: 100 }
            ],
        } : {}),
    };
}
