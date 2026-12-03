import { describe, it, expect } from "vitest";
import { labelToName, resolveDashboardName, isDashboardNameTaken } from "./grid_utils";

describe("dashboard naming", () => {
    it("derives a new name from the label", () => {
        expect(labelToName("My  dash board")).toBe("My_dash_board");
        expect(resolveDashboardName(undefined, "My dash")).toBe("My_dash");
    });
    it("keeps the original name for existing dashboards, even if the label changes", () => {
        expect(resolveDashboardName("Overview_of_Orders", "Renamed")).toBe("Overview_of_Orders");
    });
    it("only flags names taken by another dashboard", () => {
        const exists = (n: string) => n === "A";
        expect(isDashboardNameTaken("A", "A", exists)).toBe(false); // editing A
        expect(isDashboardNameTaken("A", undefined, exists)).toBe(true); // new dashboard called A
        expect(isDashboardNameTaken("B", undefined, exists)).toBe(false);
    });
});

import { createNewTile, DEFAULT_TILE_SIZE, dashboardFingerprint } from "./grid_utils";

describe("createNewTile", () => {
    it("creates a 2x2 tile with an id and a free position", () => {
        const tile = createNewTile(true, []);
        expect(tile.id).toMatch(/^_/);
        expect(tile[6]).toMatchObject({ w: DEFAULT_TILE_SIZE.w, h: DEFAULT_TILE_SIZE.h });
    });
    it("does not overlap existing tiles", () => {
        const first = createNewTile(true, []);
        const second = createNewTile(true, [first]);
        const a = first[6], b = second[6];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap).toBe(false);
    });
});

describe("dashboardFingerprint", () => {
    const base = () => ({
        label: "L", description: "D",
        tiles: [{ id: "a", chart: { type: "ui" }, 6: { x: 0, y: 0, w: 2, h: 2, fixed: true } }],
    });
    it("ignores edit-mode flags", () => {
        const edited = base();
        edited.tiles[0][6] = { x: 0, y: 0, w: 2, h: 2, fixed: false, draggable: true, resizable: true } as any;
        expect(dashboardFingerprint(edited, 6)).toBe(dashboardFingerprint(base(), 6));
    });
    it("changes when label, layout or chart change", () => {
        const f = dashboardFingerprint(base(), 6);
        expect(dashboardFingerprint({ ...base(), label: "X" }, 6)).not.toBe(f);
        expect(dashboardFingerprint({ ...base(), theme: "ocean" }, 6)).not.toBe(f);
        expect(dashboardFingerprint({ ...base(), theme: "default" }, 6)).toBe(f);
        const moved = base(); moved.tiles[0][6].x = 2;
        expect(dashboardFingerprint(moved, 6)).not.toBe(f);
        const changed = base(); (changed.tiles[0] as any).chart = { type: "advanced" };
        expect(dashboardFingerprint(changed, 6)).not.toBe(f);
    });
});
