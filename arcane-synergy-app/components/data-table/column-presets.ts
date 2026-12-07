import type { VisibilityState } from "@tanstack/react-table";

/**
 * A named set of columns offered under "Views" in a table's Columns menu.
 * Each table defines its own presets next to its columns.
 */
export type ColumnPreset = {
  id: string;
  label: string;
  /** Hideable columns to show; every other hideable column is hidden. "all" shows everything. */
  columns: string[] | "all";
};

/** Every table's preset list must include one with this id; it sets the starting columns. */
export const DEFAULT_PRESET_ID = "default";

export function getPresetVisibility(
  preset: ColumnPreset,
  hideableColumnIds: string[],
): VisibilityState {
  return Object.fromEntries(
    hideableColumnIds.map((id) => [
      id,
      preset.columns === "all" || preset.columns.includes(id),
    ]),
  );
}

export function getDefaultVisibility(
  hideableColumnIds: string[],
  presets: ColumnPreset[],
) {
  const preset = presets.find((p) => p.id === DEFAULT_PRESET_ID)!;
  return getPresetVisibility(preset, hideableColumnIds);
}

/** Whether the current visibility exactly matches the preset. */
export function isPresetActive(
  preset: ColumnPreset,
  hideableColumnIds: string[],
  visibility: VisibilityState,
) {
  const expected = getPresetVisibility(preset, hideableColumnIds);
  return hideableColumnIds.every(
    (id) => (visibility[id] ?? true) === expected[id],
  );
}
