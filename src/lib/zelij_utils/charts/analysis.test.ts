import { describe, it, expect } from "vitest";
import { getPalette, withPalette, paletteColors, PALETTES } from "./palettes";
import { buildNoteMarkers, markPointOptions } from "./note_markers";
import { buildKpiQueries, computeDelta, sparklinePath, formatCompact } from "./kpi";

describe("palettes", () => {
    it("defaults to the Zelij brand palette, starting with the logo blue and green", () => {
        expect(getPalette(undefined).value).toBe("default");
        expect(getPalette("nope").value).toBe("default");
        expect(getPalette("default").colors!.slice(0, 2)).toEqual(["#1642a9", "#34a851"]);
    });
    it("keeps the old ECharts colours available as 'classic'", () => {
        expect(getPalette("classic").colors).toBeNull();
        const same = { a: 1 };
        expect(withPalette(same, "classic")).toBe(same);
    });
    it("uses brighter colours on dark backgrounds when the palette defines them", () => {
        expect(paletteColors("default", "light")![0]).toBe("#1642a9");
        expect(paletteColors("default", "dark")![0]).toBe("#4f83f0");
        expect(paletteColors("vibrant", "dark")).toEqual(paletteColors("vibrant", "light"));
    });
    it("adds colours only when the options have none", () => {
        expect((withPalette({ a: 1 } as any, "vibrant") as any).color).toHaveLength(8);
        expect((withPalette({ a: 1 } as any, "default", "dark") as any).color[0]).toBe("#4f83f0");
        expect(withPalette({ color: ["#000"] }, "vibrant").color).toEqual(["#000"]);
    });
    it("has the colour-blind safe palette", () => {
        expect(PALETTES.some((p) => p.value === "colorblind")).toBe(true);
    });
});

describe("buildNoteMarkers", () => {
    const rows = [{ Region: "West", s: 10 }, { Region: "East", s: 20 }];
    const base = { dimension: "Region", seriesColumns: ["s", "t"] };
    it("pins a note on its data point", () => {
        const [first, second] = buildNoteMarkers([{ id: "n1", point: { column: "Region", value: "East" } }], rows, base);
        expect(first).toEqual([{ name: "n1", noteId: "n1", coord: ["East", 20] }]);
        expect(second).toEqual([]);
    });
    it("flips coordinates when the dimension is on the Y axis", () => {
        const [first] = buildNoteMarkers([{ id: "n", point: { column: "Region", value: "West" } }], rows, { ...base, dimensionOnY: true });
        expect(first[0].coord).toEqual([10, "West"]);
    });
    it("ignores notes without a point, on other columns, or for missing rows", () => {
        const notes = [
            { id: "a" },
            { id: "b", point: { column: "Other", value: "West" } },
            { id: "c", point: { column: "Region", value: "Nowhere" } },
        ];
        expect(buildNoteMarkers(notes, rows, base).flat()).toEqual([]);
    });
    it("matches values loosely (numbers vs strings) and clamps the series index", () => {
        const r = [{ Year: 2020, s: 5 }];
        const out = buildNoteMarkers([{ id: "x", point: { column: "Year", value: "2020", seriesIndex: 9 } }], r, { dimension: "Year", seriesColumns: ["s"] });
        expect(out[0][0].coord).toEqual([2020, 5]);
    });
    it("styles pins", () => {
        expect(markPointOptions([{}]).symbol).toBe("pin");
    });
});

describe("KPI helpers", () => {
    const config = { dataset: "orders", metric: { column: "Sales", aggregation: "SUM" }, trend: { dimension: "Month" } };
    it("builds value and trend queries, with filters", () => {
        const q = buildKpiQueries(config, [], [{ column: "Region", value: "West" }])!;
        expect(q.valueSql).toBe(`SELECT sum("Sales") AS value FROM orders WHERE "Region" = 'West'`);
        expect(q.trendSql).toContain(`SELECT "Month" AS label`);
        expect(q.trendSql).toContain(`GROUP BY 1 ORDER BY 1`);
        expect(q.trendSql).toContain(`WHERE "Region" = 'West'`);
    });
    it("buckets the trend by a time grain, ignoring unknown grains", () => {
        const monthly = buildKpiQueries({ ...config, trend: { dimension: "Order Date", grain: "month" } })!;
        expect(monthly.trendSql).toContain(`date_trunc('month', "Order Date") AS label`);
        const bogus = buildKpiQueries({ ...config, trend: { dimension: "Order Date", grain: "x'; DROP" } })!;
        expect(bogus.trendSql).not.toContain("DROP");
        expect(bogus.trendSql).toContain(`"Order Date" AS label`);
    });
    it("has no trend query without a dimension and rejects incomplete configs", () => {
        expect(buildKpiQueries({ ...config, trend: null })!.trendSql).toBeNull();
        expect(buildKpiQueries({ ...config, dataset: "" })).toBeNull();
        expect(buildKpiQueries({ ...config, metric: { column: "", aggregation: "sum" } })).toBeNull();
    });
    it("computes deltas", () => {
        expect(computeDelta([10, 15])).toEqual({ abs: 5, pct: 50, direction: "up" });
        expect(computeDelta([10, 5])).toMatchObject({ pct: -50, direction: "down" });
        expect(computeDelta([0, 5])!.pct).toBeNull();
        expect(computeDelta([4, 4])!.direction).toBe("flat");
        expect(computeDelta([1])).toBeNull();
    });
    it("draws sparklines", () => {
        expect(sparklinePath([1])).toBe("");
        const path = sparklinePath([0, 10], 100, 20, 0);
        expect(path).toBe("M0.0,20.0 L100.0,0.0");
        expect(sparklinePath([5, 5, 5], 100, 20, 0)).toMatch(/^M0\.0,/); // flat series doesn't divide by zero
    });
    it("formats compact numbers", () => {
        expect(formatCompact(12)).toBe("12");
        expect(formatCompact(1234)).toBe("1.2K");
        expect(formatCompact(3_400_000)).toBe("3.4M");
    });
});
