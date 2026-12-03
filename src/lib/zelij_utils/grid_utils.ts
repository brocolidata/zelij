// src/lib/dashboard/helpers/tileHelpers.ts
import gridHelp from "svelte-grid/build/helper/index.mjs";
import type { TileItem } from "../types"; // optional if you define types

const COLS = 6;

/** Size of a freshly added tile (in grid cells). */
export const DEFAULT_TILE_SIZE = { w: 2, h: 2 };

export function labelToName(label: string): string {
  return label.replace(/\s+/g, "_");
}

/**
 * Name of a dashboard being saved: an existing dashboard keeps its name (URLs and data apps
 * reference it), a new one is derived from its label.
 */
export function resolveDashboardName(originalName: string | undefined, label: string): string {
  return originalName ? originalName : labelToName(label);
}

/** True when saving would collide with another dashboard (the dashboard's own name is allowed). */
export function isDashboardNameTaken(
  name: string,
  originalName: string | undefined,
  nameExists: (name: string) => boolean
): boolean {
  return name !== originalName && nameExists(name);
}

export function generateId(): string {
  return "_" + Math.random().toString(36).substr(2, 9);
}

export function randomInRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function createNewTile(editMode: boolean, existingItems: any[]): any {
  let newItem = {
    [COLS]: gridHelp.item({
      w: DEFAULT_TILE_SIZE.w,
      h: DEFAULT_TILE_SIZE.h,
      x: 0,
      y: 0,
      fixed: !editMode,
    }),
    id: generateId(),
  };

  const pos = gridHelp.findSpace(newItem, existingItems, COLS);
  newItem[COLS] = { ...newItem[COLS], ...pos };

  return newItem;
}

export function removeTile(items: any[], id: string, adjust = false): any[] {
  let updated = items.filter((item) => item.id !== id);
  return adjust ? gridHelp.adjust(updated, COLS) : updated;
}

export function updateTile(items: any[], updated: any): any[] {
  return items.map((item) =>
    item.id === updated.id
      ? {
          ...item,
          chart: updated.chartConfiguration, // <-- NEW
        }
      : item
  );
}

type Metric = {
  column: string;
  aggregation: string;
}

type UIChartConfiguration = {
  dataset: string;
  dimensions: {
    main: string; secondary: string;
  };
  metrics: {
    main: Metric;
    secondary?: Metric[];
  };
  order_by: {
    column: string;
    type: "asc" | "desc";
  };
  series: Array<{
    column: string;
    type: string;
  }>;
  dimension_on_Y_axis: boolean;
  properties: {
    label: string;
    description: string;
  };
}

type AdvancedChartConfiguration = {
  sqlQuery: string;
  chartOptions: object;
} 

type Layout = {
  x: number;
  y: number;
  w: number;
  h: number;
  fixed?: boolean;
  resizable?: boolean;
  draggable?: boolean;
  customDragger?: boolean;
  customResizer?: boolean;
};

export type GridItem = {
  id: string;
  [key: number]: Layout;
  chart: {
    configuration: UIChartConfiguration | AdvancedChartConfiguration;
    type: 'ui' | 'advanced';
  };
  // other props (like id, name, etc.) can go here if needed
};


export interface DashboardState {
  name: string;
  label: string;
  description: string;
  definition_source: string;
  tiles: GridItem[];
}

export function toggleEditInTiles(
  items: GridItem[],
  cols: number,
  editMode: boolean
): GridItem[] {
  const editProps = {
    fixed: false,
    resizable: true,
    draggable: true,
    // customDragger: true,
    // customResizer: true,
  };

  const editOnlyKeys = Object.keys(editProps);

  return items.map((item) => {
    const base = item[cols] ?? { x: 0, y: 0, w: 1, h: 1 };

    const cleanedBase = Object.fromEntries(
      Object.entries(base).filter(([key]) => !editOnlyKeys.includes(key))
    ) as Layout;

    return {
      ...item,
      [cols]: editMode
        ? { ...base, ...editProps }
        : { ...cleanedBase, fixed: true },
    };
  });
}



export function getExportableDashboardState(
  state: DashboardState,
  cols: number
): DashboardState {
  const editOnlyKeys = ['fixed', 'resizable', 'draggable', 'customDragger', 'customResizer', 'id'];

  const tiles = state.tiles.map((item) => {
    // Process layout keys
    // Ensure item[cols] is treated as Layout
    const currentLayout = item[cols] as Layout; // Type assertion here
    const layout = Object.fromEntries(
      Object.entries(currentLayout).filter(([key]) => !editOnlyKeys.includes(key))
    );

    // Process chartConfiguration if it exists
    let updatedChartConfiguration = { ...item.chart };

    // Type guard: Check if the configuration is a UIChartConfiguration
    if (updatedChartConfiguration.type === 'ui' && updatedChartConfiguration.configuration) {
      const uiConfig = updatedChartConfiguration.configuration as UIChartConfiguration; // Cast to UIChartConfiguration

      // Create a mutable copy of the UI configuration
      const mutableUiConfig: UIChartConfiguration = { ...uiConfig };

      // Remove secondaryDimension if empty string
      if (mutableUiConfig.dimensions?.secondary === "") {
        delete mutableUiConfig.dimensions.secondary;
      }

      // Remove secondaryMetrics if empty array
      if (Array.isArray(mutableUiConfig.metrics?.secondary) && mutableUiConfig.metrics?.secondary.length === 0) {
        delete mutableUiConfig.metrics.secondary;
      }

      // Remove dimension_on_Y_axis if false
      if (mutableUiConfig.dimension_on_Y_axis === false) {
        delete mutableUiConfig.dimension_on_Y_axis;
      }

      updatedChartConfiguration.configuration = mutableUiConfig; // Assign the modified UI config back
    }

    return {
      ...item,
      [cols]: layout,
      chart: updatedChartConfiguration, // Use the updated configuration
    };
  });

  return {
    ...state,
    tiles,
  };
}

/**
 * Stable string of what a dashboard save would store (edit-only grid flags removed),
 * used to tell whether there are unsaved changes.
 */
export function dashboardFingerprint(state: { label?: string; description?: string; theme?: string; tiles?: any[] }, cols: number): string {
  const editOnly = ['fixed', 'resizable', 'draggable', 'customDragger', 'customResizer'];
  const tiles = (state.tiles ?? []).map((t) => {
    const { [cols]: layout, ...rest } = t;
    const cleanLayout = Object.fromEntries(Object.entries(layout ?? {}).filter(([k]) => !editOnly.includes(k)));
    return { ...rest, layout: cleanLayout };
  });
  return JSON.stringify({ label: state.label ?? '', description: state.description ?? '', theme: state.theme || 'default', tiles });
}
