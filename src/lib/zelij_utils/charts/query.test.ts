import { describe, it, expect } from "vitest";
import { buildChartQuery, getWhereClauseForUI } from "./query";

const base = {
    dataset: "orders",
    dimensions: { main: "Region", secondary: "" },
    metrics: { main: { column: "Sales", aggregation: "SUM" } },
    order_by: { column: "", type: "" as const },
};

describe("getWhereClauseForUI", () => {
    it("returns empty string without filters", () => {
        expect(getWhereClauseForUI([], [])).toBe("");
    });
    it("uses = for a single value and IN for several, deduplicating", () => {
        expect(getWhereClauseForUI([{ column: "A", value: "x" }], [])).toBe(`WHERE "A" = 'x'`);
        const w = getWhereClauseForUI(
            [{ column: "A", value: "x" }, { column: "A", value: "y" }, { column: "A", value: "x" }, { column: "B", value: "z" }],
            []
        );
        expect(w).toBe(`WHERE "A" IN ('x', 'y') AND "B" = 'z'`);
    });
    it("escapes single quotes", () => {
        expect(getWhereClauseForUI([{ column: "A", value: "O'Neil" }], [])).toBe(`WHERE "A" = 'O''Neil'`);
    });
    it("uses epoch_ms for TIMESTAMP_NS columns", () => {
        const cols = [{ label: "D", value: "D", type: "TIMESTAMP_NS" }];
        expect(getWhereClauseForUI([{ column: "D", value: 1000 }], cols)).toBe(`WHERE "D" = epoch_ms(1000)`);
    });
});

describe("buildChartQuery", () => {
    it("flags invalid configuration", () => {
        expect(buildChartQuery({ ...base, dataset: "" })).toBe("-- Invalid configuration");
        expect(buildChartQuery({ ...base, metrics: { main: { column: "", aggregation: "SUM" } } })).toBe("-- Invalid configuration");
    });
    it("builds a grouped aggregation", () => {
        const q = buildChartQuery(base);
        expect(q).toContain(`"Region"`);
        expect(q).toContain(`sum("Sales") AS sum_Sales`);
        expect(q).toContain(`GROUP BY "Region"`);
        expect(q).not.toContain("ORDER BY");
    });
    it("aliases columns with spaces safely", () => {
        const q = buildChartQuery({ ...base, metrics: { main: { column: "Order Total", aggregation: "AVG" } } });
        expect(q).toContain("AS avg_Order_Total");
    });
    it("includes secondary metrics and ORDER BY", () => {
        const q = buildChartQuery({
            ...base,
            metrics: { main: base.metrics.main, secondary: [{ column: "Profit", aggregation: "MAX" }] },
            order_by: { column: "Region", type: "desc" },
        });
        expect(q).toContain(`max("Profit") AS max_Profit`);
        expect(q).toContain(`ORDER BY "Region" desc`);
    });
    it("builds a pivot when a secondary dimension is set", () => {
        const q = buildChartQuery({ ...base, dimensions: { main: "Region", secondary: "Segment" } });
        expect(q).toContain("PIVOT filtered");
        expect(q).toContain(`ON "Segment"`);
        expect(q).toContain(`USING sum("Sales")`);
    });
    it("builds a simple aggregation without dimensions, with aliases that are valid", () => {
        const q = buildChartQuery({
            ...base,
            dimensions: { main: "", secondary: "" },
            metrics: { main: { column: "Order Total", aggregation: "SUM" } },
        });
        expect(q).toContain(`sum("Order Total") AS sum_Order_Total`);
        expect(q).not.toContain("GROUP BY");
    });
    it("applies filters in every case", () => {
        const f = [{ column: "Region", value: "West" }];
        expect(buildChartQuery(base, [], f)).toContain(`WHERE "Region" = 'West'`);
        expect(buildChartQuery({ ...base, dimensions: { main: "", secondary: "" } }, [], f)).toContain("WHERE");
        expect(buildChartQuery({ ...base, dimensions: { main: "R", secondary: "S" } }, [], f)).toContain("WHERE");
    });
});
