"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";

import {
  getDefaultVisibility,
  getPresetVisibility,
  isPresetActive,
  type ColumnPreset,
} from "./column-presets";
import { useSavedColumnVisibility } from "./use-saved-column-visibility";

/** What the Columns menu needs to list a table's views and switch between them. */
export type ColumnViews = {
  presets: ColumnPreset[];
  isActive: (preset: ColumnPreset) => boolean;
  apply: (preset: ColumnPreset) => void;
};

function columnId<TData, TValue>(column: ColumnDef<TData, TValue>) {
  return column.id ?? String((column as { accessorKey?: string }).accessorKey);
}

/**
 * Column visibility for a table that offers preset views: starts on the
 * "default" preset, remembers the user's choices in this browser under
 * `storageKey`, and exposes the presets for the Columns menu.
 */
export function useColumnViews<TData, TValue>(
  columns: ColumnDef<TData, TValue>[],
  storageKey: string,
  presets: ColumnPreset[],
) {
  const hideableColumnIds = React.useMemo(
    () =>
      columns
        .filter((column) => column.enableHiding !== false)
        .map(columnId),
    [columns],
  );

  const { visibility, onVisibilityChange, applyVisibility } =
    useSavedColumnVisibility(
      storageKey,
      getDefaultVisibility(hideableColumnIds, presets),
    );

  const views: ColumnViews = {
    presets,
    isActive: (preset) => isPresetActive(preset, hideableColumnIds, visibility),
    apply: (preset) =>
      applyVisibility(getPresetVisibility(preset, hideableColumnIds)),
  };

  return {
    columnVisibility: visibility,
    onColumnVisibilityChange: onVisibilityChange,
    views,
  };
}
