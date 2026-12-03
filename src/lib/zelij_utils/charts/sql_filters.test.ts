import { describe, it, expect, vi } from "vitest";
import { extractTableNames, addWhereStatement, extractDatasetFromChartConfiguration, formatValueForSql } from "./sql_filters";

describe("extractDatasetFromChartConfiguration", () => {
    it("handles ui charts", () => {
        expect(extractDatasetFromChartConfiguration({ type: "ui", configuration: { dataset: "orders" } })).toBe("orders");
    });
    it("handles KPI tiles", () => {
        expect(extractDatasetFromChartConfiguration({ type: "kpi", configuration: { dataset: "orders" } })).toBe("orders");
        expect(extractDatasetFromChartConfiguration({ type: "text", configuration: { content: "hi" } })).toBeNull();
    });
    it("parses FROM in advanced charts, stripping quotes", () => {
        expect(extractDatasetFromChartConfiguration({ type: "advanced", configuration: { sqlQuery: 'select * from "orders"' } })).toBe("orders");
    });
    it("returns null for unknown or empty", () => {
        expect(extractDatasetFromChartConfiguration(undefined)).toBeNull();
        expect(extractDatasetFromChartConfiguration({ type: "advanced", configuration: {} })).toBeNull();
        expect(extractDatasetFromChartConfiguration({ type: "ui", configuration: {} })).toBeNull();
    });
});

describe("formatValueForSql", () => {
    it("quotes strings and escapes quotes", () => {
        expect(formatValueForSql("O'Neil", "VARCHAR")).toBe("'O''Neil'");
    });
    it("leaves numbers unquoted", () => {
        expect(formatValueForSql(3, "INTEGER")).toBe("3");
        expect(formatValueForSql(3.5, "double")).toBe("3.5");
    });
    it("quotes unknown types", () => {
        expect(formatValueForSql("x", "WEIRD")).toBe("'x'");
    });
});

describe("addWhereStatement", () => {
    it("returns the query unchanged when no table is found", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(addWhereStatement("select 1", [], [])).toBe("select 1");
        spy.mockRestore();
    });
    it("wraps the table in a filtered_data CTE", () => {
        const q = addWhereStatement("SELECT a FROM orders", [], [{ column: "Region", value: "West" }]);
        expect(q).toBe("WITH filtered_data AS (\n  SELECT *\n  FROM orders WHERE Region = 'West'\n)\nSELECT a FROM filtered_data");
    });
    it("combines the existing WHERE with new filters", () => {
        const q = addWhereStatement("SELECT a FROM orders WHERE x > 1", [], [{ column: "R", value: "w" }]);
        expect(q).toContain("WHERE (x > 1) AND (R = 'w')");
        expect(q.endsWith("SELECT a FROM filtered_data")).toBe(true);
    });
    it("uses IN for multiple values and respects numeric types", () => {
        const cols = [{ label: "N", value: "N", type: "INTEGER" }];
        const q = addWhereStatement("SELECT * FROM t", cols, [{ column: "N", value: 1 }, { column: "N", value: 2 }]);
        expect(q).toContain("N IN (1, 2)");
    });
    it("keeps the existing WHERE when there are no filters", () => {
        const q = addWhereStatement("SELECT * FROM t WHERE x = 1", [], []);
        expect(q).toContain("FROM t WHERE x = 1\n)");
    });
});

describe("extractTableNames", () => {
    it("finds FROM and JOIN tables once each", () => {
        expect(extractTableNames('SELECT * FROM a JOIN "b" ON 1=1 JOIN a ON 2=2')).toEqual(["a", "b"]);
    });
    it("handles empty input", () => {
        expect(extractTableNames("")).toEqual([]);
        expect(extractTableNames(undefined as any)).toEqual([]);
    });
});
