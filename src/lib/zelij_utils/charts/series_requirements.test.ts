import { describe, it, expect } from "vitest";
import { inferSeries } from "./series";
import {
    checkMetricIsDefined,
    checkPivotTableQueryRequirements,
    checkGroupedAggregationQueryRequirements,
    checkSimpleAggregationQueryRequirements,
} from "./requirements";
import { metricAlias } from "./metric_alias";
import { getDataColumnsOptions, getDataSourceOptions } from "./options";

const metric = { column: "Order Total", aggregation: "sum" };

describe("metricAlias", () => {
    it("lowercases the aggregation and replaces whitespace", () => {
        expect(metricAlias({ column: "Order Total", aggregation: "SUM" })).toBe("sum_Order_Total");
    });
});

describe("inferSeries", () => {
    it("case 1: one series for the main metric", () => {
        const s = inferSeries({ mainDimension: "R", secondaryDimension: "", mainMetric: metric, secondaryMetrics: [], columns: [] });
        expect(s).toEqual([{ column: "sum_Order_Total", type: "bar", number_format: { type: "integer" } }]);
    });
    it("case 2: pivoted columns excluding dimensions", () => {
        const s = inferSeries({ mainDimension: "R", secondaryDimension: "S", mainMetric: metric, secondaryMetrics: [], columns: ["R", "A", "B"] });
        expect(s.map((x) => x.column)).toEqual(["A", "B"]);
    });
    it("case 3: one series per metric, aliases match the query", () => {
        const s = inferSeries({
            mainDimension: "R", secondaryDimension: "", mainMetric: metric,
            secondaryMetrics: [{ column: "Unit Cost", aggregation: "avg" }], columns: [],
        });
        expect(s.map((x) => x.column)).toEqual(["sum_Order_Total", "avg_Unit_Cost"]);
    });
    it("returns nothing without a dimension or metric", () => {
        expect(inferSeries({ mainDimension: "", secondaryDimension: "", mainMetric: metric, secondaryMetrics: [], columns: [] })).toEqual([]);
        expect(inferSeries({ mainDimension: "R", secondaryDimension: "", mainMetric: { column: "", aggregation: "" }, secondaryMetrics: [], columns: [] })).toEqual([]);
    });
});

describe("requirement checks", () => {
    it("checkMetricIsDefined", () => {
        expect(checkMetricIsDefined({ main: { column: "a", aggregation: "sum" } })).toBe(true);
        expect(checkMetricIsDefined({ main: { column: "", aggregation: "sum" } })).toBe(false);
        expect(checkMetricIsDefined(undefined)).toBe(false);
    });
    it("pivot needs both dimensions", () => {
        expect(checkPivotTableQueryRequirements(true, { main: "a", secondary: "b" })).toBe(true);
        expect(checkPivotTableQueryRequirements(true, { main: "a", secondary: "" })).toBe(false);
        expect(checkPivotTableQueryRequirements(false, { main: "a", secondary: "b" })).toBe(false);
    });
    it("grouped needs main dimension only", () => {
        expect(checkGroupedAggregationQueryRequirements(true, { main: "a", secondary: "" }, {})).toBe(true);
        expect(checkGroupedAggregationQueryRequirements(true, { main: "a", secondary: "b" }, {})).toBe(false);
        expect(checkGroupedAggregationQueryRequirements(false, { main: "a" }, {})).toBe(false);
    });
    it("simple needs no dimensions", () => {
        expect(checkSimpleAggregationQueryRequirements(true, { main: "", secondary: "" })).toBe(true);
        expect(checkSimpleAggregationQueryRequirements(true, { main: "a", secondary: "" })).toBe(false);
    });
});

describe("options helpers", () => {
    it("maps sources and columns", () => {
        expect(getDataSourceOptions([{ name: "n", label: "L" }])).toEqual([{ label: "L", value: "n" }]);
        expect(getDataColumnsOptions(["a"])).toEqual([{ label: "a", value: "a" }]);
    });
});
