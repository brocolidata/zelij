/** Turns DuckDB/network errors into a short message suitable for a tile. */
export function formatError(error: unknown): string {
    let message = error instanceof Error ? error.message : String(error ?? "Unknown error");
    message = message.replace(/^(Invalid Error|Catalog Error|Binder Error|Parser Error|IO Error): ?/i, (m) => m.replace(/: ?$/, "") + ": ");
    message = message.replace(/^Error: /, "").replace(/\s+/g, " ").trim();
    return message.length > 300 ? message.slice(0, 297) + "..." : message;
}
