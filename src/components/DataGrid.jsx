import { useEffect, useMemo, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import {
  ModuleRegistry, CellStyleModule, themeQuartz, colorSchemeDark, colorSchemeLight,
} from 'ag-grid-community';
import { useComputedColorScheme } from '@mantine/core';

// The Theming API supplies layout/styles, but `colDef.cellClass` (used for
// narrow action columns) needs CellStyleModule registered explicitly.
ModuleRegistry.registerModules([CellStyleModule]);

/* ---------------------------------------------------------------------------
   DataGrid — AG Grid Community, themed from the JasadPlus tokens.

   Thin wrapper only: pages keep owning their data, column definitions, search,
   pagination and row actions. Defaults here cover the shared look (row height,
   typography, borders, hover, empty/loading overlays) so every grid matches.
   ------------------------------------------------------------------------- */

function buildTheme(dark) {
  return themeQuartz
    .withPart(dark ? colorSchemeDark : colorSchemeLight)
    .withParams({
      accentColor: 'var(--jp-brand)',
      backgroundColor: 'var(--jp-surface)',
      foregroundColor: 'var(--jp-text)',
      borderColor: 'var(--jp-border)',
      headerBackgroundColor: 'var(--jp-surface-2)',
      headerTextColor: 'var(--jp-muted)',
      headerFontWeight: 600,
      headerFontSize: '11.5px',
      fontFamily: 'var(--jp-font-sans)',
      fontSize: '13px',
      cellHorizontalPadding: 14,
      headerHeight: 42,
      rowHeight: 44,
      rowHoverColor: 'var(--jp-surface-2)',
      selectedRowBackgroundColor: 'var(--jp-brand-soft)',
      oddRowBackgroundColor: 'transparent',
      wrapperBorderRadius: 'var(--jp-radius-lg)',
      wrapperBorder: false,
      iconSize: '14px',
      inputBorderRadius: 'var(--jp-radius-sm)',
    });
}

const BASE_COL = {
  sortable: true,
  resizable: true,
  filter: false,
  suppressHeaderMenuButton: true,
  flex: 1,
  minWidth: 96,
};

const NO_ROWS = (title, hint) => `
  <div class="jp-grid-empty">
    <strong>${title}</strong>
    ${hint ? `<span>${hint}</span>` : ''}
  </div>
`;

const LOADING = `
  <div class="jp-grid-empty">
    <strong>Loading records…</strong>
    <span>Reading from the records database</span>
  </div>
`;

export default function DataGrid({
  columnDefs,
  rowData,
  height = 560,
  loading = false,
  emptyTitle = 'No records to show',
  emptyHint = '',
  defaultColDef,
  gridOptions,
  pagination = false,
  paginationPageSize = 50,
  onGridReady,
  ...rest
}) {
  const apiRef = useRef(null);
  const scheme = useComputedColorScheme('light');
  const dark = scheme === 'dark';

  // Short datasets should not leave a 560px void under four rows; long ones
  // stay at the fixed viewport height so virtualisation keeps working.
  const rowCount = Array.isArray(rowData) ? rowData.length : 0;
  const computedHeight = pagination
    ? height
    : Math.min(height, Math.max(240, 42 + Math.max(rowCount, loading ? 4 : 1) * 44 + 48));
  const gridTheme = useMemo(() => buildTheme(dark), [dark]);

  // Keep the overlay in step with the current state, including the first mount
  // (the ref is populated by onGridReady, which calls this same function).
  const syncOverlay = (api) => {
    if (!api) return;
    if (loading) {
      api.showLoadingOverlay();
    } else if (!rowData || rowData.length === 0) {
      api.showNoRowsOverlay();
    } else {
      api.hideOverlay();
    }
  };

  useEffect(() => {
    syncOverlay(apiRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, rowData]);

  return (
    <div style={{ height: computedHeight, width: '100%' }}>
      <AgGridReact
        theme={gridTheme}
        columnDefs={columnDefs}
        rowData={rowData}
        loading={loading}
        defaultColDef={{ ...BASE_COL, ...(defaultColDef || {}) }}
        gridOptions={{
          suppressCellFocus: true,
          animateRows: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
          ...(gridOptions || {}),
        }}
        pagination={pagination}
        paginationPageSize={paginationPageSize}
        overlayNoRowsTemplate={NO_ROWS(emptyTitle, emptyHint)}
        overlayLoadingTemplate={LOADING}
        onGridReady={(params) => {
          apiRef.current = params.api;
          syncOverlay(params.api);
          onGridReady?.(params);
        }}
        {...rest}
        style={{ width: '100%', height: '100%', '--ag-range-selection-border-style': 'none' }}
      />
    </div>
  );
}
