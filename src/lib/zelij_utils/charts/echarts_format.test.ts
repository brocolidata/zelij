import { describe, it, expect, vi } from "vitest";

vi.mock("./column_type", () => ({
    getColumnType: (_d: string, col: string) => ({ Region: "VARCHAR", Day: "TIMESTAMP_NS", N: "INTEGER" } as any)[col],
}));

import { buildOptionsFromUI, getDimensionAxisType, toolboxIconStyle, seriesStyle } from "./echarts_options";
import { formatNumber } from "./format";
import { buildDataViewHtml } from "./data_view";

const args = (over = {}) => ({
    dataset: "orders",
    dimensions: { main: "Region" },
    metrics: { main: { column: "Sales", aggregation: "sum" } },
    series: [{ column: "sum_Sales", type: "line", number_format: { type: "integer" } }],
    dimension_on_Y_axis: false,
    stacked_series: false,
    properties: { label: "T", description: "D" },
    ...over,
});

describe("getDimensionAxisType", () => {
    it("maps column types to axis types", () => {
        expect(getDimensionAxisType("VARCHAR")).toBe("category");
        expect(getDimensionAxisType("TIMESTAMP_NS")).toBe("time");
        expect(getDimensionAxisType("INTEGER")).toBe("value");
        expect(getDimensionAxisType(undefined)).toBe("value");
    });
});

describe("buildOptionsFromUI", () => {
    it("returns {} when incomplete", () => {
        expect(buildOptionsFromUI(args({ dimensions: {} }) as any)).toEqual({});
        expect(buildOptionsFromUI(args({ series: undefined }) as any)).toEqual({});
    });
    it("builds series, title and axes", () => {
        const o: any = buildOptionsFromUI(args() as any);
        expect(o.title).toMatchObject({ text: "T", subtext: "D" });
        expect(o.xAxis.type).toBe("category");
        expect(o.yAxis).toEqual({ type: "value", name: "Sum of Sales" });
        expect(o.series[0]).toMatchObject({ type: "line", name: "Sum of Sales", encode: { x: "Region", y: "sum_Sales" } });
        expect(o.series[0].stack).toBeUndefined();
        expect(o.dataZoom).toBeUndefined();
    });
    it("swaps axes when dimension is on Y", () => {
        const o: any = buildOptionsFromUI(args({ dimension_on_Y_axis: true }) as any);
        expect(o.xAxis.type).toBe("value");
        expect(o.yAxis.type).toBe("category");
        expect(o.series[0].encode).toEqual({ x: "sum_Sales", y: "Region" });
    });
    it("stacks series", () => {
        const o: any = buildOptionsFromUI(args({ stacked_series: true }) as any);
        expect(o.series[0].stack).toBe("total");
    });
    it("adds dataZoom for time dimensions", () => {
        const o: any = buildOptionsFromUI(args({ dimensions: { main: "Day" } }) as any);
        expect(o.xAxis.type).toBe("time");
        expect(o.dataZoom).toHaveLength(2);
    });
    it("tooltip formats values using series number_format", () => {
        const o: any = buildOptionsFromUI(args() as any);
        const html = o.tooltip.formatter([{ axisValueLabel: "West", marker: "•", seriesName: "sum_Sales", data: { sum_Sales: 1234.6 } }]);
        expect(html).toContain("<b>West</b>");
        expect(html).toMatch(/sum_Sales: 1.?235/);
    });
    it("uses readable series names, axis names and keeps encodes on the raw column", () => {
        const o: any = buildOptionsFromUI(args({
            metrics: { main: { column: "Order ID", aggregation: "count" } },
            series: [{ column: "count_Order_ID", type: "bar", number_format: { type: "integer" } }],
        }) as any);
        expect(o.series[0].name).toBe("Count of Order ID");
        expect(o.series[0].encode.y).toBe("count_Order_ID");
        expect(o.yAxis.name).toBe("Count of Order ID");
        const html = o.tooltip.formatter([{ axisValueLabel: "W", marker: "", seriesName: "Count of Order ID", data: { count_Order_ID: 1234.4 } }]);
        expect(html).toMatch(/Count of Order ID: 1.?234/);
    });
    it("honours an explicit series label", () => {
        const o: any = buildOptionsFromUI(args({ series: [{ column: "sum_Sales", label: "Revenue", type: "bar" }] }) as any);
        expect(o.series[0].name).toBe("Revenue");
    });
    it("can hide the chart title (shown in the tile header instead)", () => {
        const o: any = buildOptionsFromUI(args({ hideTitle: true }) as any);
        expect(o.title).toEqual({ show: false });
        expect(o.grid.top).toBe(40);
    });
    it("shows the full time range by default", () => {
        const o: any = buildOptionsFromUI(args({ dimensions: { main: "Day" } }) as any);
        expect(o.dataZoom.map((z: any) => [z.start, z.end])).toEqual([[0, 100], [0, 100]]);
    });
    it("theme changes toolbox colors", () => {
        const light: any = buildOptionsFromUI(args() as any);
        const dark: any = buildOptionsFromUI(args({ theme: "dark" }) as any);
        expect(light.toolbox.iconStyle.borderColor).not.toBe(dark.toolbox.iconStyle.borderColor);
        expect(light.toolbox.emphasis).toEqual(toolboxIconStyle('light').emphasis);
    });
    it("toolbox icons are not near-white in light mode", () => {
        expect(toolboxIconStyle('light').iconStyle.borderColor).not.toBe('#f3f4f6');
    });
});

describe("formatNumber", () => {
    it("passes through without format or non-numbers", () => {
        expect(formatNumber(5, undefined)).toBe(5);
        expect(formatNumber("a", { type: "integer" })).toBe("a");
        expect(formatNumber(5, { type: "unknown" })).toBe(5);
    });
    it("formats integers, decimals and currency", () => {
        expect(formatNumber(1.6, { type: "integer" })).toBe("2");
        expect(formatNumber(1.5, { type: "decimals", decimals: 3 })).toMatch(/1[.,]500/);
        expect(formatNumber(2, { type: "currency", currency: "$", decimals: 0 })).toBe("2 $");
    });
});

describe("buildDataViewHtml", () => {
    it("shows a message when empty", () => {
        expect(buildDataViewHtml([], {})).toContain("No data");
    });
    it("renders headers and formatted rows", () => {
        const html = buildDataViewHtml([{ Region: "West", v: 3.7 }], { v: { type: "integer" } });
        expect(html).toContain(">Region</th>");
        expect(buildDataViewHtml([{ v: 1 }], {}, { v: "Value" })).toContain(">Value</th>");
        expect(html).toContain(">West</td>");
        expect(html).toContain(">4</td>");
    });
});

describe("seriesStyle", () => {
    it("rounds bars on the free end, depending on orientation", () => {
        expect(seriesStyle("bar", false).itemStyle?.borderRadius).toEqual([4, 4, 0, 0]);
        expect(seriesStyle("bar", true).itemStyle?.borderRadius).toEqual([0, 4, 4, 0]);
    });
    it("maps 'area' to a smooth line with an area fill", () => {
        expect(seriesStyle("area", false)).toMatchObject({ type: "line", smooth: true, areaStyle: { opacity: 0.25 } });
    });
    it("smooths lines and passes other types through", () => {
        expect(seriesStyle("line", false)).toMatchObject({ type: "line", smooth: true });
        expect(seriesStyle("scatter", false)).toEqual({ type: "scatter" });
    });
});
