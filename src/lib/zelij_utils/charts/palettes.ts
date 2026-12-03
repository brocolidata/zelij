export type Palette = { value: string; label: string; colors: string[] | null; darkColors?: string[] };

/** Chart colour themes. `default` is the Zelij brand palette; `classic` keeps ECharts' own colours. */
export const PALETTES: Palette[] = [
    {
        value: "default",
        label: "Zelij",
        // zellij blue and green first (logo), then supporting tints
        colors: ["#1642a9", "#34a851", "#4f83f0", "#5eba45", "#0f2a6e", "#1b9aaa", "#9db8f5", "#1f7a37"],
        // the deep blue disappears on a black background: brighter variants for dark mode
        darkColors: ["#4f83f0", "#5eba45", "#7ba2f6", "#34a851", "#2a54c0", "#2cc0d1", "#b4c8f8", "#7fd36a"],
    },
    { value: "classic", label: "Classic", colors: null },
    { value: "vibrant", label: "Vibrant", colors: ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#8b5cf6", "#ef4444", "#84cc16"] },
    { value: "ocean", label: "Ocean", colors: ["#0ea5e9", "#14b8a6", "#6366f1", "#22d3ee", "#0369a1", "#2dd4bf", "#818cf8", "#155e75"] },
    { value: "sunset", label: "Sunset", colors: ["#f97316", "#ef4444", "#f59e0b", "#db2777", "#fb923c", "#be123c", "#fbbf24", "#9d174d"] },
    { value: "forest", label: "Forest", colors: ["#16a34a", "#65a30d", "#0d9488", "#ca8a04", "#15803d", "#4d7c0f", "#0f766e", "#a16207"] },
    // Okabe-Ito: distinguishable with the common forms of colour blindness
    { value: "colorblind", label: "Colour-blind safe", colors: ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00", "#f0e442", "#000000"] },
];

export function getPalette(name?: string): Palette {
    return PALETTES.find((p) => p.value === name) ?? PALETTES[0];
}

/** Colours of a palette for the current colour mode. */
export function paletteColors(name?: string, mode: string = "light"): string[] | null {
    const palette = getPalette(name);
    return mode === "dark" && palette.darkColors ? palette.darkColors : palette.colors;
}

/** Adds the palette's colours unless the options already define their own. */
export function withPalette<T extends Record<string, any>>(options: T, name?: string, mode: string = "light"): T {
    const colors = paletteColors(name, mode);
    if (!colors || !options || options.color) return options;
    return { ...options, color: colors };
}
