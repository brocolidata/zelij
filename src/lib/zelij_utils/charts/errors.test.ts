import { describe, it, expect } from "vitest";
import { formatError } from "./errors";

describe("formatError", () => {
    it("handles Error objects, strings and nullish values", () => {
        expect(formatError(new Error("boom"))).toBe("boom");
        expect(formatError("plain")).toBe("plain");
        expect(formatError(undefined)).toBe("Unknown error");
    });
    it("collapses whitespace and truncates long messages", () => {
        expect(formatError(new Error("a\n  b"))).toBe("a b");
        expect(formatError(new Error("x".repeat(500))).length).toBe(300);
    });
    it("keeps the DuckDB error category", () => {
        expect(formatError(new Error("Catalog Error: Table with name x does not exist!"))).toBe(
            "Catalog Error: Table with name x does not exist!"
        );
    });
});
