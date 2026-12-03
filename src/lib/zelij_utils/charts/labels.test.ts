import { describe, it, expect } from "vitest";
import { metricLabel, getSeriesLabel } from "./labels";

const metrics = {
    main: { column: "Order ID", aggregation: "count" },
    secondary: [{ column: "Unit Cost", aggregation: "AVG" }],
};

describe("metricLabel", () => {
    it("builds readable labels", () => {
        expect(metricLabel({ column: "Sales", aggregation: "sum" })).toBe("Sum of Sales");
        expect(metricLabel({ column: "Unit Cost", aggregation: "AVG" })).toBe("Average of Unit Cost");
    });
});

describe("getSeriesLabel", () => {
    it("uses an explicit label first", () => {
        expect(getSeriesLabel({ column: "count_Order_ID", label: "Orders" }, metrics)).toBe("Orders");
    });
    it("maps metric aliases to metric labels", () => {
        expect(getSeriesLabel({ column: "count_Order_ID" }, metrics)).toBe("Count of Order ID");
        expect(getSeriesLabel({ column: "avg_Unit_Cost" }, metrics)).toBe("Average of Unit Cost");
    });
    it("falls back to the column (pivot values)", () => {
        expect(getSeriesLabel({ column: "Consumer" }, metrics)).toBe("Consumer");
        expect(getSeriesLabel({ column: "x", label: "" }, undefined)).toBe("x");
    });
});
