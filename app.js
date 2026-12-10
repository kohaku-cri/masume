(() => {
  const STORAGE_KEY = "masume-grid-v1";
  const HISTORY_KEY = "masume-grid-history-v1";
  const SAVES_KEY = "masume-grid-saves-v1";
  const ACTIVE_SAVE_KEY = "masume-grid-active-save-v1";
  const NOTICE_ACK_KEY = "masume-usage-notice-ack-v1";
  const MAX_SAVES = 100;
  const MAX_SAVE_LABEL_LENGTH = 60;
  const MAX_UNDO_STEPS = 30;
  const MAX_UNDO_STORAGE_CHARS = 4 * 1024 * 1024;
  const MAX_BACKUP_SIZE = 5 * 1024 * 1024;
  const MAX_IMPORT_DIMENSION = 1000;
  const MAX_IMPORT_CELLS = 100000;
  const MAX_IMPORT_MEMO_LENGTH = 500000;
  const INITIAL_ROWS = 20;
  const INITIAL_COLUMNS = 20;
  const GROWTH = 10;
  const COLOR_MARGIN = 4;
  const CENTER_MARGIN = COLOR_MARGIN;
  const DELETE_CONFIRMATION_TEXT = "delete all";
  const OVERVIEW_WIDTH = 160;
  const OVERVIEW_HEIGHT = 88;
  const OVERVIEW_PADDING = 5;
  const DEFAULT_CELL_SIZE = 32;
  const MIN_CELL_SIZE = 16;
  const MIN_SAVED_CELL_SIZE = 8;
  const MAX_CELL_SIZE = 64;
  const DEFAULT_COLOR = "#242522";
  const PRESET_COLORS = [
    { name: "黒", value: DEFAULT_COLOR },
    { name: "赤", value: "#e45959" },
    { name: "橙", value: "#ee8b3b" },
    { name: "黄", value: "#f0c74a" },
    { name: "黄緑", value: "#a7c84a" },
    { name: "緑", value: "#62a86a" },
    { name: "水色", value: "#38a8ae" },
    { name: "青", value: "#5388e8" },
    { name: "紫", value: "#8b6bd6" },
    { name: "桃", value: "#df6a9c" },
  ];
  const TEXTURE_OPTIONS = [
    { value: "solid", label: "ベタ" },
    { value: "dots", label: "ドット" },
    { value: "stripes", label: "斜線" },
    { value: "grid", label: "格子" },
    { value: "horizontal", label: "横線" },
    { value: "vertical", label: "縦線" },
    { value: "crosshatch", label: "交差線" },
    { value: "checkerboard", label: "市松" },
    { value: "diamonds", label: "ひし形" },
    { value: "rings", label: "リング" },
    { value: "weave", label: "織り目" },
    { value: "waves", label: "波線" },
  ];
  const DEFAULT_TEXTURE = "solid";
  const DEFAULT_PAINTED_CELL_MODE = "classic";
  const PAINTED_CELL_MODES = new Set(["classic", "overwrite"]);
  const MAZE_DIRECTIONS = new Set(["auto", "north", "east", "south", "west"]);
  const CELL_MARK_OPTIONS = [
    { value: "floor-1", label: "階層 1", text: "1" },
    { value: "floor-2", label: "階層 2", text: "2" },
    { value: "floor-3", label: "階層 3", text: "3" },
    { value: "stairs-up", label: "上り階段", text: "↑" },
    { value: "stairs-down", label: "下り階段", text: "↓" },
  ];
  const CELL_MARKS = new Map(CELL_MARK_OPTIONS.map((mark) => [mark.value, mark]));
  const CELL_MARK_VALUES = new Set([...CELL_MARKS.keys(), "erase"]);
  const TEXTURES = new Set(TEXTURE_OPTIONS.map(({ value }) => value));
  const COLOR_HEX_PATTERN = /^#[0-9a-f]{6}$/i;
  const HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  const gridElement = document.querySelector("#grid");
  const gridScroll = document.querySelector("#grid-scroll");
  const gridFrame = document.querySelector(".grid-frame");
  const fullscreenToggle = document.querySelector("#toggle-fullscreen");
  const exitFullscreenToggle = document.querySelector("#exit-fullscreen");
  const overviewCanvas = document.querySelector("#canvas-preview");
  const overviewContext = overviewCanvas.getContext("2d");
  const strokeSummary = document.querySelector("#stroke-summary");
  const rectangleToggle = document.querySelector("#rectangle-toggle");
  const mazeToggle = document.querySelector("#maze-toggle");
  const mazeDirectionSelect = document.querySelector("#maze-direction");
  const mazeWallActionSelect = document.querySelector("#maze-wall-action");
  const layerMarkToggle = document.querySelector("#layer-mark-toggle");
  const layerMarkValueSelect = document.querySelector("#layer-mark-value");
  const rectangleSizeModeSelect = document.querySelector("#rectangle-size-mode");
  const saveState = document.querySelector(".save-state");
  const saveStatus = document.querySelector("#save-status");
  const sizeDisplay = document.querySelector("#grid-size");
  const countDisplay = document.querySelector("#filled-count");
  const colorOptions = document.querySelector("#color-options");
  const customColorPicker = document.querySelector("#custom-color-picker");
  const addCustomColorButton = document.querySelector("#add-custom-color");
  const cellSizeInput = document.querySelector("#cell-size");
  const cellSizeValue = document.querySelector("#cell-size-value");
  const textureMode = document.querySelector("#texture-mode");
  const paintedCellModeSelect = document.querySelector("#painted-cell-mode");
  const rulerToggle = document.querySelector("#ruler-toggle");
  const notesEditor = document.querySelector("#notes-editor");
  const notesPanel = document.querySelector("#notes-panel");
  const notesModeHint = document.querySelector("#notes-mode-hint");
  const markdownPreview = document.querySelector("#markdown-preview");
  const appDialog = document.querySelector("#app-dialog");
  const dialogTitle = document.querySelector("#dialog-title");
  const dialogPanels = appDialog.querySelectorAll("[data-dialog-panel]");
  const historyList = document.querySelector("#history-list");
  const deleteConfirmInput = document.querySelector("#delete-confirm-input");
  const confirmDeleteButton = document.querySelector("#confirm-delete");
  const importFileInput = document.querySelector("#import-file");
  const importFileName = document.querySelector("#import-file-name");
  const importSummary = document.querySelector("#import-summary");
  const confirmImportButton = document.querySelector("#confirm-import");
  const activeSaveDisplay = document.querySelector("#active-save");
  const overwriteSaveButton = document.querySelector("#overwrite-save");
  const filledCells = new Map();
  const mazeWalls = new Set();
  const cellMarks = new Map();
  const paintColors = new Set(PRESET_COLORS.map((color) => color.value));
  let customColors = [];
  let paletteOrder = PRESET_COLORS.map(({ value }) => value);
  let rows = INITIAL_ROWS;
  let columns = INITIAL_COLUMNS;
  let centerRow = Math.floor(INITIAL_ROWS / 2);
  let centerColumn = Math.floor(INITIAL_COLUMNS / 2);
  let cellSize = DEFAULT_CELL_SIZE;
  let activeColor = DEFAULT_COLOR;
  let activeTexture = DEFAULT_TEXTURE;
  let paintedCellMode = DEFAULT_PAINTED_CELL_MODE;
  let activeSaveId = null;
  let rulerMode = false;
  let rectangleMode = false;
  let mazeMode = false;
  let layerMarkMode = false;
  let mazeDirection = "auto";
  let mazeWallAction = "wall";
  let selectedCellMark = "floor-1";
  let rectangleSizeMode = "outer";
  let pointerStroke = null;
  let undoSnapshot = null;
  const undoStack = [];
  const redoStack = [];
  let gridPan = null;
  let suppressClick = false;
  let suppressScrollSave = false;
  let pendingBackup = null;
  let saveTimer;
  let resizeTimer;
  let renderedRows = 0;
  let renderedColumns = 0;
  let filledBounds = null;
  let cellSizeFrame = 0;
  let pendingCellSize = cellSize;
  let pendingViewportPosition = null;
  let overviewImageData = null;
  let overviewNeedsRebuild = true;
  let overviewContentTimer = 0;
  let overviewFrame = 0;
  let strokeSummaryTimer = 0;

  function getFilledBounds() {
    if (filledBounds) return filledBounds;
    let maxRow = -1;
    let maxColumn = -1;
    let minRow = Infinity;
    let minColumn = Infinity;
    for (const coordinate of filledCells.keys()) {
      const [row, column] = coordinate.split(",").map(Number);
      maxRow = Math.max(maxRow, row);
      maxColumn = Math.max(maxColumn, column);
      minRow = Math.min(minRow, row);
      minColumn = Math.min(minColumn, column);
    }
    filledBounds = {
      minRow: maxRow === -1 ? -1 : minRow,
      minColumn: maxColumn === -1 ? -1 : minColumn,
      maxRow,
      maxColumn,
    };
    return filledBounds;
  }

  function getContentBounds() {
    const bounds = { ...getFilledBounds() };
    for (const coordinate of cellMarks.keys()) {
      const [row, column] = coordinate.split(",").map(Number);
      bounds.minRow = bounds.minRow < 0 ? row : Math.min(bounds.minRow, row);
      bounds.minColumn = bounds.minColumn < 0
        ? column
        : Math.min(bounds.minColumn, column);
      bounds.maxRow = Math.max(bounds.maxRow, row);
      bounds.maxColumn = Math.max(bounds.maxColumn, column);
    }
    for (const edge of mazeWalls) {
      const match = /^([hv]):(\d+),(\d+)$/.exec(edge);
      if (!match) continue;
      const row = match[1] === "h"
        ? Math.min(Number(match[2]), rows - 1)
        : Number(match[2]);
      const column = match[1] === "v"
        ? Math.min(Number(match[3]), columns - 1)
        : Number(match[3]);
      bounds.minRow = bounds.minRow < 0 ? row : Math.min(bounds.minRow, row);
      bounds.minColumn = bounds.minColumn < 0
        ? column
        : Math.min(bounds.minColumn, column);
      bounds.maxRow = Math.max(bounds.maxRow, row);
      bounds.maxColumn = Math.max(bounds.maxColumn, column);
    }
    return bounds;
  }

  function includeFilledCell(row, column) {
    if (!filledBounds) return;
    filledBounds.minRow = filledBounds.minRow < 0
      ? row
      : Math.min(filledBounds.minRow, row);
    filledBounds.minColumn = filledBounds.minColumn < 0
      ? column
      : Math.min(filledBounds.minColumn, column);
    filledBounds.maxRow = Math.max(filledBounds.maxRow, row);
    filledBounds.maxColumn = Math.max(filledBounds.maxColumn, column);
  }

  function invalidateFilledBoundsIfNeeded(row, column) {
    if (
      filledBounds &&
      (
        row === filledBounds.minRow ||
        row === filledBounds.maxRow ||
        column === filledBounds.minColumn ||
        column === filledBounds.maxColumn
      )
    ) {
      filledBounds = null;
    }
  }

  function updateSummary() {
    sizeDisplay.textContent = `${rows} × ${columns}`;
    countDisplay.textContent = String(filledCells.size);
  }

  function scheduleOverviewContentRender() {
    overviewNeedsRebuild = true;
    if (overviewContentTimer) return;
    overviewContentTimer = window.setTimeout(() => {
      overviewContentTimer = 0;
      const image = overviewContext.createImageData(OVERVIEW_WIDTH, OVERVIEW_HEIGHT);
      const pixels = image.data;
      const background = [245, 247, 242];
      for (let index = 0; index < pixels.length; index += 4) {
        pixels[index] = background[0];
        pixels[index + 1] = background[1];
        pixels[index + 2] = background[2];
        pixels[index + 3] = 255;
      }

      const innerWidth = OVERVIEW_WIDTH - OVERVIEW_PADDING * 2;
      const innerHeight = OVERVIEW_HEIGHT - OVERVIEW_PADDING * 2;
      const colorCache = new Map();
      for (const [coordinate, paint] of filledCells) {
        const [row, column] = coordinate.split(",").map(Number);
        const x = OVERVIEW_PADDING +
          Math.floor(((column + 0.5) / columns) * innerWidth);
        const y = OVERVIEW_PADDING +
          Math.floor(((row + 0.5) / rows) * innerHeight);
        const offset = (y * OVERVIEW_WIDTH + x) * 4;
        let rgb = colorCache.get(paint.color);
        if (!rgb) {
          rgb = [
            Number.parseInt(paint.color.slice(1, 3), 16),
            Number.parseInt(paint.color.slice(3, 5), 16),
            Number.parseInt(paint.color.slice(5, 7), 16),
          ];
          colorCache.set(paint.color, rgb);
        }
        pixels[offset] = rgb[0];
        pixels[offset + 1] = rgb[1];
        pixels[offset + 2] = rgb[2];
      }

      overviewImageData = image;
      overviewNeedsRebuild = false;
      drawOverview();
    }, 250);
  }

  function updateOverviewCell(row, column, paint) {
    if (!overviewImageData || overviewNeedsRebuild) {
      scheduleOverviewContentRender();
      return;
    }

    if (!paint) {
      scheduleOverviewContentRender();
      return;
    }

    const innerWidth = OVERVIEW_WIDTH - OVERVIEW_PADDING * 2;
    const innerHeight = OVERVIEW_HEIGHT - OVERVIEW_PADDING * 2;
    const x = OVERVIEW_PADDING + Math.floor(((column + 0.5) / columns) * innerWidth);
    const y = OVERVIEW_PADDING + Math.floor(((row + 0.5) / rows) * innerHeight);
    const offset = (y * OVERVIEW_WIDTH + x) * 4;
    overviewImageData.data[offset] = Number.parseInt(paint.color.slice(1, 3), 16);
    overviewImageData.data[offset + 1] = Number.parseInt(paint.color.slice(3, 5), 16);
    overviewImageData.data[offset + 2] = Number.parseInt(paint.color.slice(5, 7), 16);
    scheduleOverviewViewportRender();
  }

  function scheduleOverviewViewportRender() {
    if (overviewFrame) return;
    overviewFrame = window.requestAnimationFrame(() => {
      overviewFrame = 0;
      drawOverview();
    });
  }

  function drawOverview() {
    const context = overviewContext;
    context.clearRect(0, 0, OVERVIEW_WIDTH, OVERVIEW_HEIGHT);
    if (overviewImageData) {
      context.putImageData(overviewImageData, 0, 0);
    } else {
      context.fillStyle = "#f5f7f2";
      context.fillRect(0, 0, OVERVIEW_WIDTH, OVERVIEW_HEIGHT);
    }

    const metrics = getGridMetrics();
    const innerWidth = OVERVIEW_WIDTH - OVERVIEW_PADDING * 2;
    const innerHeight = OVERVIEW_HEIGHT - OVERVIEW_PADDING * 2;
    const cellWidth = innerWidth / columns;
    const cellHeight = innerHeight / rows;
    const centerX = OVERVIEW_PADDING + (centerColumn + 0.5) * cellWidth;
    const centerY = OVERVIEW_PADDING + (centerRow + 0.5) * cellHeight;
    context.fillStyle = "#637d46";
    context.beginPath();
    context.arc(centerX, centerY, 2, 0, Math.PI * 2);
    context.fill();

    const columnStep = cellSize + metrics.columnGap;
    const rowStep = cellSize + metrics.rowGap;
    const leftColumn = Math.max(
      0,
      (gridScroll.scrollLeft - metrics.paddingLeft) / columnStep,
    );
    const topRow = Math.max(
      0,
      (gridScroll.scrollTop - metrics.paddingTop) / rowStep,
    );
    const visibleColumns = gridScroll.clientWidth / columnStep;
    const visibleRows = gridScroll.clientHeight / rowStep;
    const viewportX = OVERVIEW_PADDING +
      (Math.min(columns, leftColumn) / columns) * innerWidth;
    const viewportY = OVERVIEW_PADDING +
      (Math.min(rows, topRow) / rows) * innerHeight;
    const viewportWidth = Math.min(
      OVERVIEW_PADDING + innerWidth - viewportX,
      Math.max(2, (visibleColumns / columns) * innerWidth),
    );
    const viewportHeight = Math.min(
      OVERVIEW_PADDING + innerHeight - viewportY,
      Math.max(2, (visibleRows / rows) * innerHeight),
    );
    context.strokeStyle = "rgba(35, 44, 37, 0.78)";
    context.lineWidth = 1;
    context.strokeRect(viewportX + 0.5, viewportY + 0.5, viewportWidth, viewportHeight);
    context.strokeStyle = "rgba(210, 214, 205, 0.95)";
    context.strokeRect(0.5, 0.5, OVERVIEW_WIDTH - 1, OVERVIEW_HEIGHT - 1);
  }

  function syncSettingsControls() {
    if (cellSizeFrame) window.cancelAnimationFrame(cellSizeFrame);
    cellSizeFrame = 0;
    pendingCellSize = cellSize;
    cellSizeInput.value = String(cellSize);
    cellSizeValue.textContent = `${cellSize}px`;
    textureMode.value = activeTexture;
    paintedCellModeSelect.value = paintedCellMode;
  }

  function updateColorSelection() {
    colorOptions.querySelectorAll(".color-option").forEach((option) => {
      const selected = option.dataset.color === activeColor;
      option.classList.toggle("is-selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
  }

  function renderColorOptions() {
    const fragment = document.createDocumentFragment();
    const colorNames = new Map([
      ...PRESET_COLORS.map(({ name, value }) => [value, name]),
      ...customColors.map((value) => [value, `任意色 ${value}`]),
    ]);

    paletteOrder.forEach((value, index) => {
      const name = colorNames.get(value);
      if (!name) return;
      const isCustomColor = customColors.includes(value);
      const wrapper = isCustomColor ? document.createElement("div") : null;
      const option = document.createElement("button");
      const swatch = document.createElement("span");
      const shortcut = index < 9 ? String(index + 1) : index === 9 ? "0" : "";
      if (wrapper) {
        wrapper.className = "custom-color-option";
        const removeButton = document.createElement("button");
        removeButton.className = "remove-custom-color";
        removeButton.type = "button";
        removeButton.dataset.color = value;
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `任意色 ${value} をパレットから削除`);
        removeButton.title = "パレットから削除";
        wrapper.append(removeButton);
      }
      option.className = "color-option";
      option.type = "button";
      option.dataset.color = value;
      option.draggable = true;
      option.setAttribute("aria-label", shortcut ? `${name} (数字キー ${shortcut})` : name);
      option.setAttribute("title", shortcut ? `${name} · ${shortcut}` : name);
      option.setAttribute("aria-pressed", "false");
      swatch.className = "color-swatch";
      swatch.style.setProperty("--paint-color", value);
      option.append(swatch);
      if (shortcut) {
        const keyLabel = document.createElement("span");
        keyLabel.className = "color-key-label";
        keyLabel.textContent = shortcut;
        keyLabel.setAttribute("aria-hidden", "true");
        option.append(keyLabel);
      }
      if (wrapper) {
        wrapper.append(option);
        fragment.append(wrapper);
      } else {
        fragment.append(option);
      }
    });

    colorOptions.replaceChildren(fragment);
    updateColorSelection();
  }

  function renderTextureOptions() {
    const fragment = document.createDocumentFragment();
    TEXTURE_OPTIONS.forEach(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      fragment.append(option);
    });
    textureMode.replaceChildren(fragment);
    textureMode.value = activeTexture;
  }

  function getMazeEdgesForCell(row, column) {
    return {
      north: `h:${row},${column}`,
      east: `v:${row},${column + 1}`,
      south: `h:${row + 1},${column}`,
      west: `v:${row},${column}`,
    };
  }

  function updateCellMazeWalls(row, column) {
    if (row < 0 || row >= rows || column < 0 || column >= columns) return;
    const cell = gridElement.children[row * columns + column];
    if (!cell) return;
    cell.querySelectorAll(".maze-wall").forEach((wall) => wall.remove());
    const edges = getMazeEdgesForCell(row, column);
    Object.entries(edges).forEach(([direction, key]) => {
      if (!mazeWalls.has(key)) return;
      const wall = document.createElement("span");
      wall.className = `maze-wall maze-wall-${direction}`;
      wall.setAttribute("aria-hidden", "true");
      cell.append(wall);
    });
  }

  function applyMazeEdge(key, isWall) {
    const changed = isWall ? !mazeWalls.has(key) : mazeWalls.has(key);
    if (!changed) return false;
    if (isWall) mazeWalls.add(key);
    else mazeWalls.delete(key);
    const match = /^([hv]):(\d+),(\d+)$/.exec(key);
    if (match) {
      const row = Number(match[2]);
      const column = Number(match[3]);
      if (match[1] === "h") {
        updateCellMazeWalls(row - 1, column);
        updateCellMazeWalls(row, column);
      } else {
        updateCellMazeWalls(row, column - 1);
        updateCellMazeWalls(row, column);
      }
    }
    return true;
  }

  function applyMazeWallToCell(row, column, direction, isWall) {
    const edges = getMazeEdgesForCell(row, column);
    const key = edges[direction];
    return key ? applyMazeEdge(key, isWall) : false;
  }

  function updateCellMark(row, column) {
    if (row < 0 || row >= rows || column < 0 || column >= columns) return;
    const cell = gridElement.children[row * columns + column];
    if (!cell) return;
    cell.querySelectorAll(".cell-mark").forEach((mark) => mark.remove());
    const markValue = cellMarks.get(`${row},${column}`);
    const mark = CELL_MARKS.get(markValue);
    cell.setAttribute(
      "aria-label",
      `${row + 1}行 ${column + 1}列${mark ? `、${mark.label}` : ""}`,
    );
    if (!mark) return;
    const label = document.createElement("span");
    label.className = "cell-mark";
    label.textContent = mark.text;
    label.setAttribute("aria-hidden", "true");
    cell.append(label);
  }

  function makeCell(row, column) {
    const cell = document.createElement("button");
    const paint = filledCells.get(`${row},${column}`);
    const isFilled = paint !== undefined;
    cell.type = "button";
    cell.className = isFilled ? "cell is-filled" : "cell";
    cell.dataset.row = String(row);
    cell.dataset.column = String(column);
    cell.setAttribute("aria-label", `${row + 1}行 ${column + 1}列`);
    cell.setAttribute("aria-pressed", String(isFilled));
    if (paint) {
      cell.dataset.texture = paint.texture;
      cell.style.setProperty("--paint-color", paint.color);
    }
    const edges = getMazeEdgesForCell(row, column);
    Object.entries(edges).forEach(([direction, key]) => {
      if (!mazeWalls.has(key)) return;
      const wall = document.createElement("span");
      wall.className = `maze-wall maze-wall-${direction}`;
      wall.setAttribute("aria-hidden", "true");
      cell.append(wall);
    });
    const mark = CELL_MARKS.get(cellMarks.get(`${row},${column}`));
    if (mark) {
      const label = document.createElement("span");
      label.className = "cell-mark";
      label.textContent = mark.text;
      label.setAttribute("aria-hidden", "true");
      cell.append(label);
      cell.setAttribute("aria-label", `${row + 1}行 ${column + 1}列、${mark.label}`);
    }
    return cell;
  }

  function renderGrid() {
    const fragment = document.createDocumentFragment();
    gridElement.style.gridTemplateColumns = `repeat(${columns}, var(--cell-size))`;
    gridElement.style.setProperty("--cell-size", `${cellSize}px`);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        fragment.append(makeCell(row, column));
      }
    }

    gridElement.replaceChildren(fragment);
    renderedRows = rows;
    renderedColumns = columns;
    updateSummary();
    updateGridCenterMarker();
    scheduleOverviewContentRender();
  }

  function makeCellRange(row, startColumn, endColumn) {
    const fragment = document.createDocumentFragment();
    for (let column = startColumn; column < endColumn; column += 1) {
      fragment.append(makeCell(row, column));
    }
    return fragment;
  }

  function syncGridDimensions() {
    const previousRows = renderedRows;
    const previousColumns = renderedColumns;
    if (previousRows === 0 || previousColumns === 0) {
      renderGrid();
      return;
    }

    gridElement.style.gridTemplateColumns = `repeat(${columns}, var(--cell-size))`;
    gridElement.style.setProperty("--cell-size", `${cellSize}px`);
    const retainedRows = Math.min(rows, previousRows);

    for (let row = previousRows - 1; row >= rows; row -= 1) {
      for (let column = previousColumns - 1; column >= 0; column -= 1) {
        gridElement.children[row * previousColumns + column].remove();
      }
    }

    if (columns < previousColumns) {
      for (let row = retainedRows - 1; row >= 0; row -= 1) {
        for (let column = previousColumns - 1; column >= columns; column -= 1) {
          gridElement.children[row * previousColumns + column].remove();
        }
      }
    } else if (columns > previousColumns) {
      const firstCellsByRow = Array.from(
        { length: retainedRows },
        (_, row) => gridElement.children[row * previousColumns],
      );
      for (let row = retainedRows - 1; row >= 0; row -= 1) {
        const nextRow = firstCellsByRow[row + 1] || null;
        gridElement.insertBefore(
          makeCellRange(row, previousColumns, columns),
          nextRow,
        );
      }
    }

    for (let row = previousRows; row < rows; row += 1) {
      gridElement.append(makeCellRange(row, 0, columns));
    }

    renderedRows = rows;
    renderedColumns = columns;
    updateSummary();
    updateGridCenterMarker();
    scheduleOverviewContentRender();
  }

  function shiftGridCellCoordinates(rowOffset, columnOffset) {
    for (let index = 0; index < gridElement.children.length; index += 1) {
      const cell = gridElement.children[index];
      const row = Math.floor(index / renderedColumns);
      const column = index % renderedColumns;
      const nextRow = row + rowOffset;
      const nextColumn = column + columnOffset;
      cell.dataset.row = String(nextRow);
      cell.dataset.column = String(nextColumn);
      const mark = CELL_MARKS.get(cellMarks.get(`${nextRow},${nextColumn}`));
      cell.setAttribute(
        "aria-label",
        `${nextRow + 1}行 ${nextColumn + 1}列${mark ? `、${mark.label}` : ""}`,
      );
    }
  }

  function expandGrid(prependRows, prependColumns, appendRows, appendColumns) {
    const previousRows = rows;
    const previousColumns = columns;
    rows += prependRows + appendRows;
    columns += prependColumns + appendColumns;
    centerRow += prependRows;
    centerColumn += prependColumns;

    if (
      prependRows === 0 &&
      prependColumns === 0
    ) {
      syncGridDimensions();
      return;
    }

    shiftFilledCells(prependRows, prependColumns);
    const rowFirstCells = Array.from(
      { length: previousRows },
      (_, row) => gridElement.children[row * previousColumns],
    );
    const rowFirstNodes = [...rowFirstCells];
    shiftGridCellCoordinates(prependRows, prependColumns);
    gridElement.style.gridTemplateColumns = `repeat(${columns}, var(--cell-size))`;
    gridElement.style.setProperty("--cell-size", `${cellSize}px`);

    for (let row = previousRows - 1; row >= 0; row -= 1) {
      const shiftedRow = row + prependRows;
      const nextRow = row + 1 < previousRows ? rowFirstNodes[row + 1] : null;
      gridElement.insertBefore(
        makeCellRange(shiftedRow, prependColumns + previousColumns, columns),
        nextRow,
      );
      const prefix = makeCellRange(shiftedRow, 0, prependColumns);
      const firstPrefixCell = prefix.firstChild;
      gridElement.insertBefore(prefix, rowFirstCells[row]);
      rowFirstNodes[row] = firstPrefixCell || rowFirstCells[row];
    }

    const firstExistingCell = rowFirstNodes[0] || null;
    for (let row = 0; row < prependRows; row += 1) {
      gridElement.insertBefore(makeCellRange(row, 0, columns), firstExistingCell);
    }
    for (let row = prependRows + previousRows; row < rows; row += 1) {
      gridElement.append(makeCellRange(row, 0, columns));
    }

    renderedRows = rows;
    renderedColumns = columns;
    updateSummary();
    updateGridCenterMarker();
    scheduleOverviewContentRender();
  }

  function growAtBoundary(row, column) {
    const addedRows = row >= rows - 1 ? GROWTH : 0;
    const addedColumns = column >= columns - 1 ? GROWTH : 0;
    if (addedRows || addedColumns) expandGrid(0, 0, addedRows, addedColumns);
    return Boolean(addedRows || addedColumns);
  }

  function shiftFilledCells(rowOffset, columnOffset) {
    if (rowOffset === 0 && columnOffset === 0) return;
    const shiftedBounds = filledBounds && filledCells.size > 0
      ? {
          minRow: filledBounds.minRow + rowOffset,
          minColumn: filledBounds.minColumn + columnOffset,
          maxRow: filledBounds.maxRow + rowOffset,
          maxColumn: filledBounds.maxColumn + columnOffset,
        }
      : filledBounds;
    const shifted = Array.from(filledCells, ([coordinate, paint]) => {
      const [row, column] = coordinate.split(",").map(Number);
      return [`${row + rowOffset},${column + columnOffset}`, paint];
    });
    filledCells.clear();
    shifted.forEach(([coordinate, paint]) => filledCells.set(coordinate, paint));
    filledBounds = shiftedBounds;
    const shiftedWalls = Array.from(mazeWalls, (edge) => {
      const match = /^([hv]):(\d+),(\d+)$/.exec(edge);
      if (!match) return edge;
      return `${match[1]}:${Number(match[2]) + rowOffset},${Number(match[3]) + columnOffset}`;
    });
    mazeWalls.clear();
    shiftedWalls.forEach((edge) => mazeWalls.add(edge));
    const shiftedMarks = Array.from(cellMarks, ([coordinate, mark]) => {
      const [row, column] = coordinate.split(",").map(Number);
      return [`${row + rowOffset},${column + columnOffset}`, mark];
    });
    cellMarks.clear();
    shiftedMarks.forEach(([coordinate, mark]) => cellMarks.set(coordinate, mark));
  }

  function getGridMetrics() {
    const style = window.getComputedStyle(gridElement);
    return {
      columnGap: Number.parseFloat(style.columnGap) || 0,
      rowGap: Number.parseFloat(style.rowGap) || 0,
      paddingLeft: Number.parseFloat(style.paddingLeft) || 0,
      paddingRight: Number.parseFloat(style.paddingRight) || 0,
      paddingTop: Number.parseFloat(style.paddingTop) || 0,
      paddingBottom: Number.parseFloat(style.paddingBottom) || 0,
    };
  }

  function updateGridCenterMarker() {
    const metrics = getGridMetrics();
    gridElement.style.setProperty(
      "--grid-center-x",
      `${metrics.paddingLeft + centerColumn * (cellSize + metrics.columnGap) + cellSize / 2}px`,
    );
    gridElement.style.setProperty(
      "--grid-center-y",
      `${metrics.paddingTop + centerRow * (cellSize + metrics.rowGap) + cellSize / 2}px`,
    );
  }

  function planAxisExpansion(targetOffset, contentSize, viewportSize, stepSize, growth = 1) {
    let prepend = 0;
    let offset = targetOffset;
    if (offset < 0) {
      prepend = Math.ceil(-offset / (stepSize * growth)) * growth;
      offset += prepend * stepSize;
    }

    const missingSpace = viewportSize + offset - (contentSize + prepend * stepSize);
    const append = missingSpace > 0
      ? Math.ceil(missingSpace / (stepSize * growth)) * growth
      : 0;
    return { prepend, append, offset };
  }

  function captureGridCenter() {
    const metrics = getGridMetrics();
    const columnStep = cellSize + metrics.columnGap;
    const rowStep = cellSize + metrics.rowGap;
    return {
      column: (gridScroll.scrollLeft + gridScroll.clientWidth / 2 - metrics.paddingLeft) /
        columnStep,
      row: (gridScroll.scrollTop + gridScroll.clientHeight / 2 - metrics.paddingTop) /
        rowStep,
    };
  }

  function captureGridPoint(clientX, clientY) {
    const metrics = getGridMetrics();
    const bounds = gridScroll.getBoundingClientRect();
    const offsetX = clientX - bounds.left - gridScroll.clientLeft;
    const offsetY = clientY - bounds.top - gridScroll.clientTop;
    return {
      column: (gridScroll.scrollLeft + offsetX - metrics.paddingLeft) /
        (cellSize + metrics.columnGap),
      row: (gridScroll.scrollTop + offsetY - metrics.paddingTop) /
        (cellSize + metrics.rowGap),
      offsetX,
      offsetY,
    };
  }

  function setCellSize(nextSize, focalPoint = null) {
    if (nextSize === cellSize) return;
    const center = focalPoint ? null : captureGridCenter();
    cellSize = nextSize;
    const position = {
      scrollLeft: gridScroll.scrollLeft,
      scrollTop: gridScroll.scrollTop,
    };
    const dimensionsChanged = fitGridToViewport(position);
    if (dimensionsChanged) syncGridDimensions();
    if (focalPoint) {
      const metrics = getGridMetrics();
      gridScroll.scrollLeft = Math.max(
        0,
        metrics.paddingLeft + focalPoint.column * (cellSize + metrics.columnGap) -
          focalPoint.offsetX,
      );
      gridScroll.scrollTop = Math.max(
        0,
        metrics.paddingTop + focalPoint.row * (cellSize + metrics.rowGap) -
          focalPoint.offsetY,
      );
    } else {
      preserveGridCenter(center);
    }
    updateGridCenterMarker();
    scheduleOverviewViewportRender();
    scheduleSave(true);
  }

  function preserveGridCenter(center) {
    const metrics = getGridMetrics();
    const columnStep = cellSize + metrics.columnGap;
    const rowStep = cellSize + metrics.rowGap;
    const horizontal = planAxisExpansion(
      metrics.paddingLeft + center.column * columnStep - gridScroll.clientWidth / 2,
      gridElement.getBoundingClientRect().width,
      gridScroll.clientWidth,
      columnStep,
    );
    const vertical = planAxisExpansion(
      metrics.paddingTop + center.row * rowStep - gridScroll.clientHeight / 2,
      gridElement.getBoundingClientRect().height,
      gridScroll.clientHeight,
      rowStep,
    );
    const prependRows = vertical.prepend;
    const prependColumns = horizontal.prepend;
    const addedRows = prependRows + vertical.append;
    const addedColumns = prependColumns + horizontal.append;

    if (addedRows || addedColumns) {
      expandGrid(
        prependRows,
        prependColumns,
        vertical.append,
        horizontal.append,
      );
    }
    gridScroll.scrollLeft = horizontal.offset;
    gridScroll.scrollTop = vertical.offset;
    const restoredCenter = captureGridCenter();
    gridScroll.scrollLeft +=
      (center.column + prependColumns - restoredCenter.column) * columnStep;
    gridScroll.scrollTop +=
      (center.row + prependRows - restoredCenter.row) * rowStep;
  }

  function startGridPan(event) {
    if (event.button !== 1) return;
    event.preventDefault();
    gridScroll.setPointerCapture(event.pointerId);
    gridPan = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    };
    gridScroll.classList.add("is-panning");
  }

  function handleGridPanMove(event) {
    if (!gridPan || gridPan.pointerId !== event.pointerId) return;
    const deltaX = gridPan.lastX - event.clientX;
    const deltaY = gridPan.lastY - event.clientY;
    if (deltaX === 0 && deltaY === 0) return;
    const targetLeft = gridScroll.scrollLeft + deltaX;
    const targetTop = gridScroll.scrollTop + deltaY;
    gridPan.lastX = event.clientX;
    gridPan.lastY = event.clientY;

    const metrics = getGridMetrics();
    const columnStep = cellSize + metrics.columnGap;
    const rowStep = cellSize + metrics.rowGap;
    const horizontal = planAxisExpansion(
      targetLeft,
      gridElement.getBoundingClientRect().width,
      gridScroll.clientWidth,
      columnStep,
      GROWTH,
    );
    const vertical = planAxisExpansion(
      targetTop,
      gridElement.getBoundingClientRect().height,
      gridScroll.clientHeight,
      rowStep,
      GROWTH,
    );
    const prependRows = vertical.prepend;
    const prependColumns = horizontal.prepend;
    const addedRows = prependRows + vertical.append;
    const addedColumns = prependColumns + horizontal.append;

    if (addedRows || addedColumns) {
      expandGrid(
        prependRows,
        prependColumns,
        vertical.append,
        horizontal.append,
      );
      scheduleSave();
    }
    gridScroll.scrollLeft = horizontal.offset;
    gridScroll.scrollTop = vertical.offset;
  }

  function paintCell(row, column) {
    const coordinate = `${row},${column}`;
    const existing = filledCells.get(coordinate);
    if (
      existing &&
      existing.color === activeColor &&
      existing.texture === activeTexture
    ) {
      return false;
    }

    filledCells.set(coordinate, { color: activeColor, texture: activeTexture });
    includeFilledCell(row, column);
    const cell = row >= 0 && row < rows && column >= 0 && column < columns
      ? gridElement.children[row * columns + column]
      : null;
    if (cell) {
      cell.classList.add("is-filled");
      cell.dataset.texture = activeTexture;
      cell.style.setProperty("--paint-color", activeColor);
      cell.setAttribute("aria-pressed", "true");
    }
    updateOverviewCell(row, column, { color: activeColor });
    updateSummary();
    return true;
  }

  function eraseCell(row, column) {
    const coordinate = `${row},${column}`;
    if (!filledCells.has(coordinate)) return false;
    invalidateFilledBoundsIfNeeded(row, column);
    filledCells.delete(coordinate);
    const cell = row >= 0 && row < rows && column >= 0 && column < columns
      ? gridElement.children[row * columns + column]
      : null;
    if (cell) {
      cell.classList.remove("is-filled");
      cell.removeAttribute("data-texture");
      cell.style.removeProperty("--paint-color");
      cell.setAttribute("aria-pressed", "false");
    }
    updateOverviewCell(row, column, null);
    updateSummary();
    return true;
  }

  function applyPaintToCell(row, column) {
    const existing = filledCells.get(`${row},${column}`);
    if (
      existing &&
      paintedCellMode === "classic" &&
      existing.color === activeColor &&
      existing.texture === activeTexture
    ) {
      return eraseCell(row, column);
    }
    return paintCell(row, column);
  }

  function applyMazeStep(state, previous, current) {
    const isWall = state.mazeWallAction === "wall";
    let edge;
    if (state.mazeDirection === "auto") {
      if (previous.row === current.row) {
        edge = `v:${current.row},${Math.max(previous.column, current.column)}`;
      } else if (previous.column === current.column) {
        edge = `h:${Math.max(previous.row, current.row)},${current.column}`;
      } else {
        return false;
      }
      if (!applyMazeEdge(edge, isWall)) return false;
    } else if (!applyMazeWallToCell(
      current.row,
      current.column,
      state.mazeDirection,
      isWall,
    )) {
      return false;
    }
    state.changed = true;
    state.mazeCells.add(`${current.row},${current.column}`);
    return true;
  }

  function paintMazeStrokeLine(state, start, end) {
    let x = start.column;
    let y = start.row;
    const deltaX = Math.abs(end.column - x);
    const stepX = x < end.column ? 1 : -1;
    const deltaY = -Math.abs(end.row - y);
    const stepY = y < end.row ? 1 : -1;
    let error = deltaX + deltaY;

    while (x !== end.column || y !== end.row) {
      const doubledError = 2 * error;
      if (doubledError >= deltaY && x !== end.column) {
        error += deltaY;
        const previous = { row: y, column: x };
        x += stepX;
        applyMazeStep(state, previous, { row: y, column: x });
      }
      if (doubledError <= deltaX && y !== end.row) {
        error += deltaX;
        const previous = { row: y, column: x };
        y += stepY;
        applyMazeStep(state, previous, { row: y, column: x });
      }
    }
  }

  function applyCellMark(state, row, column) {
    const coordinate = `${row},${column}`;
    if (state.cellMark === "erase") {
      if (!cellMarks.has(coordinate)) return false;
      cellMarks.delete(coordinate);
    } else {
      if (cellMarks.get(coordinate) === state.cellMark) return false;
      cellMarks.set(coordinate, state.cellMark);
    }
    updateCellMark(row, column);
    state.changed = true;
    state.markCells.add(coordinate);
    return true;
  }

  function paintMarkStrokeLine(state, start, end) {
    let x = start.column;
    let y = start.row;
    const deltaX = Math.abs(end.column - x);
    const stepX = x < end.column ? 1 : -1;
    const deltaY = -Math.abs(end.row - y);
    const stepY = y < end.row ? 1 : -1;
    let error = deltaX + deltaY;
    applyCellMark(state, y, x);

    while (x !== end.column || y !== end.row) {
      const doubledError = 2 * error;
      if (doubledError >= deltaY && x !== end.column) {
        error += deltaY;
        x += stepX;
        applyCellMark(state, y, x);
      }
      if (doubledError <= deltaX && y !== end.row) {
        error += deltaX;
        y += stepY;
        applyCellMark(state, y, x);
      }
    }
  }

  function paintStrokeCell(state, row, column) {
    if (row < 0 || column < 0) return;
    const changed = state.erase ? eraseCell(row, column) : paintCell(row, column);
    if (changed) {
      state.changed = true;
      const cells = state.erase ? state.erasedCells : state.paintedCells;
      cells.add(`${row},${column}`);
    }
    if (!state.erase && filledCells.has(`${row},${column}`)) {
      growAtBoundary(row, column);
    }
  }

  function paintStrokeLine(state, start, end) {
    let x = start.column;
    let y = start.row;
    const deltaX = Math.abs(end.column - x);
    const stepX = x < end.column ? 1 : -1;
    const deltaY = -Math.abs(end.row - y);
    const stepY = y < end.row ? 1 : -1;
    let error = deltaX + deltaY;

    while (true) {
      paintStrokeCell(state, y, x);
      if (x === end.column && y === end.row) break;
      const doubledError = 2 * error;
      if (doubledError >= deltaY) {
        error += deltaY;
        x += stepX;
      }
      if (doubledError <= deltaX) {
        error += deltaX;
        y += stepY;
      }
    }
  }

  function cellAtPoint(x, y) {
    const target = document.elementFromPoint(x, y);
    return target instanceof Element ? target.closest(".cell") : null;
  }

  function handlePointerMove(event) {
    if (gridPan) {
      handleGridPanMove(event);
      return;
    }
    const state = pointerStroke;
    if (!state || state.pointerId !== event.pointerId) return;
    const cell = cellAtPoint(event.clientX, event.clientY);
    if (!cell) return;

    const current = {
      row: Number(cell.dataset.row),
      column: Number(cell.dataset.column),
    };
    if (current.row === state.last.row && current.column === state.last.column) return;

    if (state.rectangle) {
      state.isStroke = true;
      state.last = ensureRectangleFits(state, current);
      updateRectanglePreview(state, state.last);
      updateStrokeSummary(state);
      return;
    }

    if (state.maze) {
      state.isStroke = true;
      paintMazeStrokeLine(state, state.last, current);
      state.last = current;
      updateStrokeSummary(state);
      return;
    }

    if (state.layerMark) {
      state.isStroke = true;
      paintMarkStrokeLine(state, state.last, current);
      state.last = current;
      updateStrokeSummary(state);
      return;
    }

    if (!state.isStroke) {
      state.isStroke = true;
      paintStrokeCell(state, state.anchor.row, state.anchor.column);
    }

    if (state.ruler) {
      if (!state.axis) {
        const horizontalDistance = Math.abs(current.column - state.anchor.column);
        const verticalDistance = Math.abs(current.row - state.anchor.row);
        state.axis = horizontalDistance >= verticalDistance ? "horizontal" : "vertical";
      }
      const end = state.axis === "horizontal"
        ? { row: state.anchor.row, column: current.column }
        : { row: current.row, column: state.anchor.column };
      paintStrokeLine(state, state.last, end);
      state.last = end;
    } else {
      paintStrokeLine(state, state.last, current);
      state.last = current;
    }
    updateStrokeSummary(state);
  }

  function finishPointerStroke(event) {
    if (gridPan && gridPan.pointerId === event.pointerId) {
      gridPan = null;
      gridScroll.classList.remove("is-panning");
      if (gridScroll.hasPointerCapture(event.pointerId)) {
        gridScroll.releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (!pointerStroke || pointerStroke.pointerId !== event.pointerId) return;
    const state = pointerStroke;
    pointerStroke = null;
    if (state.rectangle) {
      if (!state.isStroke) {
        suppressClick = true;
        window.setTimeout(() => {
          suppressClick = false;
        }, 0);
        return;
      }

      clearRectanglePreview(state);
      state.last = ensureRectangleFits(state, state.last);
      const rectangleCells = getRectangleCells(
        state.anchor,
        state.last,
        state.rectangleSizeMode,
      );
      rectangleCells.forEach(({ row, column }) => {
        if (paintCell(row, column)) state.changed = true;
        growAtBoundary(row, column);
      });
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      showStrokeSummary(state);
      if (state.changed) scheduleSave(true);
      return;
    }
    if (state.maze) {
      if (!state.isStroke) return;
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      showStrokeSummary(state);
      if (state.changed) scheduleSave(true);
      return;
    }
    if (state.layerMark) {
      if (!state.isStroke) return;
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      showStrokeSummary(state);
      if (state.changed) scheduleSave(true);
      return;
    }
    if (!state.isStroke) return;

    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);
    showStrokeSummary(state);
    if (state.changed) scheduleSave(true);
  }

  function getStrokeSummaryText(state, isActive) {
    if (state.layerMark) {
      const mark = CELL_MARKS.get(state.cellMark);
      const label = mark ? mark.label : "マーク消去";
      return isActive
        ? `階層マーク: ${label} ${state.markCells.size}マス`
        : `${state.markCells.size}マスに${label}を設定しました`;
    }
    if (state.maze) {
      const count = state.mazeCells.size;
      return isActive
        ? `迷路ペン: ${state.mazeWallAction === "wall" ? "壁" : "通路"} ${count}辺`
        : `${count}辺を${state.mazeWallAction === "wall" ? "壁" : "通路"}にしました`;
    }
    if (state.rectangle) {
      const width = Math.abs(state.last.column - state.anchor.column) + 1;
      const height = Math.abs(state.last.row - state.anchor.row) + 1;
      const basis = state.rectangleSizeMode === "inner" ? "内側" : "枠線込み";
      return isActive
        ? `枠線矩形 (${basis}): ${width} × ${height} マス`
        : `枠線矩形を作成 (${basis}): ${width} × ${height} マス`;
    }
    const count = state.erase ? state.erasedCells.size : state.paintedCells.size;
    if (isActive) return `${state.erase ? "消去中" : "描画中"}: ${count}マス`;
    return `${count}マス${state.erase ? "消去" : "塗り"}ました`;
  }

  function getRectangleBounds(start, end, sizeMode) {
    const margin = sizeMode === "inner" ? 1 : 0;
    return {
      top: Math.min(start.row, end.row) - margin,
      bottom: Math.max(start.row, end.row) + margin,
      left: Math.min(start.column, end.column) - margin,
      right: Math.max(start.column, end.column) + margin,
    };
  }

  function getRectangleCells(start, end, sizeMode) {
    const { top, bottom, left, right } = getRectangleBounds(start, end, sizeMode);
    const cells = [];

    for (let column = left; column <= right; column += 1) {
      cells.push({ row: top, column });
      if (bottom !== top) cells.push({ row: bottom, column });
    }
    for (let row = top + 1; row < bottom; row += 1) {
      cells.push({ row, column: left });
      if (right !== left) cells.push({ row, column: right });
    }
    return cells;
  }

  function ensureRectangleFits(state, end) {
    const bounds = getRectangleBounds(state.anchor, end, state.rectangleSizeMode);
    const prependRows = Math.max(0, -bounds.top);
    const prependColumns = Math.max(0, -bounds.left);
    const appendRows = Math.max(0, bounds.bottom - rows + 1);
    const appendColumns = Math.max(0, bounds.right - columns + 1);
    if (!prependRows && !prependColumns && !appendRows && !appendColumns) return end;

    clearRectanglePreview(state);
    const metrics = getGridMetrics();
    const previousScrollTop = gridScroll.scrollTop;
    const previousScrollLeft = gridScroll.scrollLeft;
    expandGrid(prependRows, prependColumns, appendRows, appendColumns);
    gridScroll.scrollTop = previousScrollTop + prependRows * (cellSize + metrics.rowGap);
    gridScroll.scrollLeft = previousScrollLeft + prependColumns * (cellSize + metrics.columnGap);
    state.anchor.row += prependRows;
    state.anchor.column += prependColumns;
    state.last.row += prependRows;
    state.last.column += prependColumns;
    return {
      row: end.row + prependRows,
      column: end.column + prependColumns,
    };
  }

  function clearRectanglePreview(state) {
    state.previewCells.forEach((cell) => {
      cell.classList.remove("is-rectangle-preview");
      if (!cell.classList.contains("is-filled")) {
        cell.style.removeProperty("--paint-color");
      }
    });
    state.previewCells = [];
  }

  function updateRectanglePreview(state, end) {
    clearRectanglePreview(state);
    getRectangleCells(state.anchor, end, state.rectangleSizeMode).forEach(({ row, column }) => {
      const cell = gridElement.children[row * columns + column];
      if (!cell) return;
      cell.classList.add("is-rectangle-preview");
      cell.style.setProperty("--paint-color", activeColor);
      state.previewCells.push(cell);
    });
  }

  function updateStrokeSummary(state) {
    window.clearTimeout(strokeSummaryTimer);
    strokeSummaryTimer = 0;
    strokeSummary.textContent = getStrokeSummaryText(state, true);
    strokeSummary.classList.add("is-active");
    strokeSummary.hidden = false;
  }

  function showStrokeSummary(state) {
    strokeSummary.textContent = getStrokeSummaryText(state, false);
    strokeSummary.classList.remove("is-active");
    strokeSummary.hidden = false;
    window.clearTimeout(strokeSummaryTimer);
    strokeSummaryTimer = window.setTimeout(() => {
      strokeSummary.hidden = true;
    }, 1800);
  }

  function fitGridToViewport(
    position = { scrollLeft: gridScroll.scrollLeft, scrollTop: gridScroll.scrollTop },
  ) {
    gridElement.style.setProperty("--cell-size", `${cellSize}px`);
    const metrics = getGridMetrics();
    const columnsInView = Math.max(
      1,
      Math.ceil(
        (position.scrollLeft + gridScroll.clientWidth - metrics.paddingLeft - metrics.paddingRight) /
          (cellSize + metrics.columnGap),
      ),
    );
    const rowsInView = Math.max(
      1,
      Math.ceil(
        (position.scrollTop + gridScroll.clientHeight - metrics.paddingTop - metrics.paddingBottom) /
          (cellSize + metrics.rowGap),
      ),
    );

    const bounds = getContentBounds();
    const nextRows = Math.max(
      rowsInView,
      bounds.maxRow + 1 + COLOR_MARGIN,
      centerRow + 1 + COLOR_MARGIN,
    );
    const nextColumns = Math.max(
      columnsInView,
      bounds.maxColumn + 1 + COLOR_MARGIN,
      centerColumn + 1 + COLOR_MARGIN,
    );
    const changed = rows !== nextRows || columns !== nextColumns;
    rows = nextRows;
    columns = nextColumns;
    return changed;
  }

  function trimEmptyGridOutsideViewport(position) {
    const bounds = getContentBounds();
    const metrics = getGridMetrics();
    const columnStep = cellSize + metrics.columnGap;
    const rowStep = cellSize + metrics.rowGap;
    const firstVisibleColumn = Math.floor(
      Math.max(0, position.scrollLeft - metrics.paddingLeft) / columnStep,
    );
    const firstVisibleRow = Math.floor(
      Math.max(0, position.scrollTop - metrics.paddingTop) / rowStep,
    );
    const firstRequiredColumn = Math.min(
      firstVisibleColumn,
      bounds.minColumn < 0
        ? Infinity
        : Math.max(0, bounds.minColumn - COLOR_MARGIN),
    );
    const firstRequiredRow = Math.min(
      firstVisibleRow,
      bounds.minRow < 0
        ? Infinity
        : Math.max(0, bounds.minRow - COLOR_MARGIN),
    );
    const columnsToRemove = Math.min(
      firstRequiredColumn,
      columns - 1,
      Math.max(0, centerColumn - CENTER_MARGIN),
    );
    const rowsToRemove = Math.min(
      firstRequiredRow,
      rows - 1,
      Math.max(0, centerRow - CENTER_MARGIN),
    );
    if (columnsToRemove === 0 && rowsToRemove === 0) return false;

    const previousColumns = renderedColumns;
    shiftFilledCells(-rowsToRemove, -columnsToRemove);
    shiftGridCellCoordinates(-rowsToRemove, -columnsToRemove);
    for (let index = rowsToRemove * previousColumns - 1; index >= 0; index -= 1) {
      gridElement.children[index].remove();
    }

    const remainingRows = renderedRows - rowsToRemove;
    for (let row = remainingRows - 1; row >= 0; row -= 1) {
      for (let column = 0; column < columnsToRemove; column += 1) {
        gridElement.children[row * previousColumns].remove();
      }
    }

    rows -= rowsToRemove;
    columns -= columnsToRemove;
    centerRow -= rowsToRemove;
    centerColumn -= columnsToRemove;
    renderedRows = rows;
    renderedColumns = columns;
    gridElement.style.gridTemplateColumns = `repeat(${columns}, var(--cell-size))`;
    position.scrollLeft = Math.max(0, position.scrollLeft - columnsToRemove * columnStep);
    position.scrollTop = Math.max(0, position.scrollTop - rowsToRemove * rowStep);
    gridScroll.scrollLeft = position.scrollLeft;
    gridScroll.scrollTop = position.scrollTop;
    updateSummary();
    updateGridCenterMarker();
    scheduleOverviewContentRender();
    return true;
  }

  function centerGridInViewport(shouldSave = true) {
    preserveGridCenter({
      column: centerColumn + 0.5,
      row: centerRow + 0.5,
    });
    updateGridCenterMarker();
    scheduleOverviewViewportRender();
    if (shouldSave) scheduleSave();
  }

  function optimizeGridToViewport() {
    const position = {
      scrollLeft: gridScroll.scrollLeft,
      scrollTop: gridScroll.scrollTop,
    };
    const dimensionsChanged = fitGridToViewport(position);
    if (dimensionsChanged) syncGridDimensions();
    gridScroll.scrollLeft = position.scrollLeft;
    gridScroll.scrollTop = position.scrollTop;
    const trimmed = trimEmptyGridOutsideViewport(position);
    scheduleOverviewViewportRender();
    if (dimensionsChanged || trimmed) scheduleSave(true);
  }

  function updateFullscreenButton() {
    const isFullscreen = document.fullscreenElement === gridFrame;
    fullscreenToggle.textContent = isFullscreen ? "全画面終了" : "全画面";
    fullscreenToggle.setAttribute("aria-pressed", String(isFullscreen));
    fullscreenToggle.setAttribute(
      "aria-label",
      isFullscreen ? "グリッドの全画面表示を終了" : "グリッドを全画面表示",
    );
    exitFullscreenToggle.hidden = !isFullscreen;
  }

  async function toggleGridFullscreen() {
    try {
      if (document.fullscreenElement === gridFrame) {
        await document.exitFullscreen();
      } else {
        await gridFrame.requestFullscreen();
      }
    } catch (error) {
      console.error("グリッドの全画面表示を切り替えられませんでした。", error);
      setSaveMessage("全画面表示を切り替えられませんでした", "error");
    }
  }

  function setSaveMessage(message, state) {
    saveStatus.textContent = message;
    saveState.classList.toggle("is-saving", state === "saving");
    saveState.classList.toggle("has-error", state === "error");
  }

  function serializeCurrentState() {
    return JSON.stringify(snapshotCurrentState());
  }

  function pushUndoEntry(stack, snapshot) {
    if (!snapshot) return;
    stack.push(snapshot);
    let storedCharacters = stack.reduce((total, entry) => total + entry.length, 0);
    while (
      stack.length > MAX_UNDO_STEPS ||
      (stack.length > 1 && storedCharacters > MAX_UNDO_STORAGE_CHARS)
    ) {
      storedCharacters -= stack.shift().length;
    }
  }

  function recordUndoTransition(previousSnapshot = undoSnapshot) {
    pushUndoEntry(undoStack, previousSnapshot);
    redoStack.length = 0;
  }

  function restoreUndoStep(sourceStack, destinationStack, actionLabel) {
    if (sourceStack.length === 0) return;
    window.clearTimeout(saveTimer);
    const previousSnapshot = serializeCurrentState();
    const targetSnapshot = sourceStack[sourceStack.length - 1];
    try {
      if (!applySavedState(JSON.parse(targetSnapshot))) {
        throw new Error("取り消し履歴の形式が不正です。");
      }
      syncCurrentStateView();
      updateActiveSaveDisplay();
    } catch (error) {
      console.error(`${actionLabel}操作に失敗しました。`, error);
      try {
        applySavedState(JSON.parse(previousSnapshot));
        syncCurrentStateView();
        updateActiveSaveDisplay();
      } catch (restoreError) {
        console.error("操作前の状態を復旧できませんでした。", restoreError);
      }
      setSaveMessage(`${actionLabel}操作に失敗しました`, "error");
      return;
    }

    sourceStack.pop();
    pushUndoEntry(destinationStack, previousSnapshot);
    undoSnapshot = serializeCurrentState();
    scheduleSave();
  }

  function scheduleSave(isUserEdit = false) {
    if (isUserEdit) {
      const currentSnapshot = serializeCurrentState();
      if (currentSnapshot !== undoSnapshot) {
        recordUndoTransition();
        undoSnapshot = currentSnapshot;
      }
    }

    setSaveMessage("保存中…", "saving");
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshotCurrentState()));
        if (activeSaveId) {
          localStorage.setItem(ACTIVE_SAVE_KEY, activeSaveId);
        } else {
          localStorage.removeItem(ACTIVE_SAVE_KEY);
        }
        setSaveMessage("この端末に自動保存", "saved");
      } catch (error) {
        console.error("グリッドとメモを保存できませんでした。", error);
        setSaveMessage("保存できませんでした", "error");
      }
    }, 250);
  }

  function isValidSavedState(saved) {
    const hasLegacyCells = saved && saved.version === 1 && Array.isArray(saved.filled);
    const hasColorCells =
      saved &&
      Number.isInteger(saved.version) &&
      saved.version >= 2 &&
      saved.version <= 12 &&
      Array.isArray(saved.cells);
    const paletteColors = new Set(PRESET_COLORS.map(({ value }) => value));
    if (saved && Array.isArray(saved.customColors)) {
      saved.customColors.forEach((color) => {
        if (typeof color === "string" && COLOR_HEX_PATTERN.test(color)) {
          paletteColors.add(color.toLowerCase());
        }
      });
    }
    const hasValidPaletteOrder = !saved ||
      saved.paletteOrder === undefined ||
      (
        Array.isArray(saved.paletteOrder) &&
        saved.paletteOrder.length <= 40 &&
        saved.paletteOrder.every((color) =>
          typeof color === "string" && paletteColors.has(color.toLowerCase()),
        ) &&
        new Set(saved.paletteOrder.map((color) => color.toLowerCase())).size ===
          saved.paletteOrder.length
      );
    const hasValidMazeWalls = !saved ||
      saved.mazeWalls === undefined ||
      (
        Array.isArray(saved.mazeWalls) &&
        saved.mazeWalls.length <= MAX_IMPORT_CELLS * 2 + MAX_IMPORT_DIMENSION * 2 &&
        saved.mazeWalls.every((edge) => {
          if (typeof edge !== "string") return false;
          const match = /^([hv]):(\d+),(\d+)$/.exec(edge);
          if (!match) return false;
          const row = Number(match[2]);
          const column = Number(match[3]);
          return match[1] === "h"
            ? row <= saved.rows && column < saved.columns
            : row < saved.rows && column <= saved.columns;
        }) &&
        new Set(saved.mazeWalls).size === saved.mazeWalls.length
      );
    const hasValidCellMarks = !saved ||
      saved.cellMarks === undefined ||
      (
        Array.isArray(saved.cellMarks) &&
        saved.cellMarks.length <= MAX_IMPORT_CELLS &&
        saved.cellMarks.every((entry) => {
          if (!Array.isArray(entry) || entry.length !== 2) return false;
          const [coordinate, mark] = entry;
          if (typeof coordinate !== "string" || !CELL_MARKS.has(mark)) return false;
          const match = /^(\d+),(\d+)$/.exec(coordinate);
          if (!match) return false;
          const row = Number(match[1]);
          const column = Number(match[2]);
          return Number.isSafeInteger(row) && Number.isSafeInteger(column) &&
            row < saved.rows && column < saved.columns;
        }) &&
        new Set(saved.cellMarks.map(([coordinate]) => coordinate)).size ===
          saved.cellMarks.length
      );
    const hasValidActiveSaveId = !saved ||
      saved.activeSaveId === undefined ||
      saved.activeSaveId === null ||
      (typeof saved.activeSaveId === "string" && saved.activeSaveId.length <= 120);
    return Boolean(
      saved &&
      Number.isSafeInteger(saved.rows) &&
      Number.isSafeInteger(saved.columns) &&
      saved.rows >= 1 &&
      saved.columns >= 1 &&
      (saved.version < 7 ||
        (Number.isSafeInteger(saved.centerRow) &&
          Number.isSafeInteger(saved.centerColumn) &&
          saved.centerRow >= 0 &&
          saved.centerRow < saved.rows &&
          saved.centerColumn >= 0 &&
          saved.centerColumn < saved.columns)) &&
      hasValidPaletteOrder &&
      hasValidMazeWalls &&
      hasValidCellMarks &&
      hasValidActiveSaveId &&
      (hasLegacyCells || hasColorCells)
    );
  }

  function applySavedState(saved) {
    if (!isValidSavedState(saved)) return false;
    const hasLegacyCells = saved.version === 1;

    rows = saved.rows;
    columns = saved.columns;
    activeSaveId = typeof saved.activeSaveId === "string" ? saved.activeSaveId : null;
    centerRow = saved.version >= 7 ? saved.centerRow : Math.floor(rows / 2);
    centerColumn = saved.version >= 7 ? saved.centerColumn : Math.floor(columns / 2);
    cellSize = DEFAULT_CELL_SIZE;
    activeColor = DEFAULT_COLOR;
    activeTexture = DEFAULT_TEXTURE;
    paintedCellMode = DEFAULT_PAINTED_CELL_MODE;
    customColors = [];
    if (saved.version >= 4 && Array.isArray(saved.customColors)) {
      customColors = Array.from(new Set(
        saved.customColors.filter((color) =>
          typeof color === "string" &&
          COLOR_HEX_PATTERN.test(color) &&
          !PRESET_COLORS.some((preset) => preset.value === color.toLowerCase()),
        ).map((color) => color.toLowerCase()),
      )).slice(0, 30);
    }
    paintColors.clear();
    PRESET_COLORS.forEach(({ value }) => paintColors.add(value));
    customColors.forEach((color) => paintColors.add(color));
    const availableColors = [...paintColors];
    const restoredOrder = Array.isArray(saved.paletteOrder)
      ? [...new Set(
          saved.paletteOrder
            .filter((color) => typeof color === "string" && paintColors.has(color.toLowerCase()))
            .map((color) => color.toLowerCase()),
        )]
      : [];
    paletteOrder = [
      ...restoredOrder,
      ...availableColors.filter((color) => !restoredOrder.includes(color)),
    ];
    mazeWalls.clear();
    if (Array.isArray(saved.mazeWalls)) {
      saved.mazeWalls.forEach((edge) => mazeWalls.add(edge));
    }
    cellMarks.clear();
    if (Array.isArray(saved.cellMarks)) {
      saved.cellMarks.forEach(([coordinate, mark]) => cellMarks.set(coordinate, mark));
    }
    notesEditor.value = "";
    if (
      Number.isInteger(saved.cellSize) &&
      saved.cellSize >= MIN_SAVED_CELL_SIZE &&
      saved.cellSize <= MAX_CELL_SIZE &&
      saved.cellSize % 2 === 0
    ) {
      cellSize = Math.max(MIN_CELL_SIZE, saved.cellSize);
    }
    if (typeof saved.color === "string" && paintColors.has(saved.color.toLowerCase())) {
      activeColor = saved.color.toLowerCase();
    }
    if (saved.version >= 4 && TEXTURES.has(saved.texture)) {
      activeTexture = saved.texture;
    }
    if (saved.paintedCellMode === "erase") {
      paintedCellMode = DEFAULT_PAINTED_CELL_MODE;
    } else if (PAINTED_CELL_MODES.has(saved.paintedCellMode)) {
      paintedCellMode = saved.paintedCellMode;
    }
    if (saved.version >= 3 && typeof saved.memo === "string") {
      notesEditor.value = saved.memo;
    }
    const savedCellSize = cellSize;
    const maxSavedScrollLeft = saved.columns * (savedCellSize + 1) + 36;
    const maxSavedScrollTop = saved.rows * (savedCellSize + 1) + 36;
    pendingViewportPosition = {
      scrollLeft: Number.isFinite(saved.scrollLeft) && saved.scrollLeft >= 0
        ? Math.min(saved.scrollLeft, maxSavedScrollLeft)
        : 0,
      scrollTop: Number.isFinite(saved.scrollTop) && saved.scrollTop >= 0
        ? Math.min(saved.scrollTop, maxSavedScrollTop)
        : 0,
    };

    filledCells.clear();
    filledBounds = null;
    const savedCells = hasLegacyCells
      ? saved.filled.map((coordinate) => [coordinate, DEFAULT_COLOR, DEFAULT_TEXTURE])
      : saved.cells;
    for (const entry of savedCells) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const [coordinate, color, savedTexture] = entry;
      if (typeof coordinate !== "string") continue;
      const match = /^(\d+),(\d+)$/.exec(coordinate);
      if (!match) continue;
      const row = Number(match[1]);
      const column = Number(match[2]);
      const normalizedColor = typeof color === "string" ? color.toLowerCase() : "";
      if (
        row < rows &&
        column < columns &&
        COLOR_HEX_PATTERN.test(normalizedColor)
      ) {
        const texture = TEXTURES.has(savedTexture) ? savedTexture : DEFAULT_TEXTURE;
        filledCells.set(coordinate, { color: normalizedColor, texture });
      }
    }
    const leadingRows = Math.max(0, CENTER_MARGIN - centerRow);
    const leadingColumns = Math.max(0, CENTER_MARGIN - centerColumn);
    if (leadingRows > 0 || leadingColumns > 0) {
      shiftFilledCells(leadingRows, leadingColumns);
      rows += leadingRows;
      columns += leadingColumns;
      centerRow += leadingRows;
      centerColumn += leadingColumns;
      const metrics = getGridMetrics();
      pendingViewportPosition.scrollTop += leadingRows * (cellSize + metrics.rowGap);
      pendingViewportPosition.scrollLeft += leadingColumns * (cellSize + metrics.columnGap);
    }
    return true;
  }

  function loadSavedGrid() {
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (!applySavedState(saved)) {
          setSaveMessage("保存データが不正です", "error");
        }
      }
      const saves = readSaves();
      const storedActiveSaveId = localStorage.getItem(ACTIVE_SAVE_KEY);
      if (storedActiveSaveId !== null) activeSaveId = storedActiveSaveId;
      if (!saves.some((entry) => entry.id === activeSaveId)) {
        activeSaveId = null;
        localStorage.removeItem(ACTIVE_SAVE_KEY);
      }
      updateActiveSaveDisplay(saves);
    } catch (error) {
      console.error("保存データを読み込めませんでした。", error);
      setSaveMessage("保存データを読み込めません", "error");
    }
  }

  function escapeHtml(text) {
    return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function renderInlineMarkdown(text) {
    return escapeHtml(text).split(/(`[^`]*`)/g).map((part) => {
      if (part.startsWith("`") && part.endsWith("`")) {
        return `<code>${part.slice(1, -1)}</code>`;
      }
      return part
        .replace(
          /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
        )
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/_(.+?)_/g, "<em>$1</em>")
        .replace(/~~(.+?)~~/g, "<del>$1</del>");
    }).join("");
  }

  function renderMarkdown(markdown) {
    const output = [];
    const paragraph = [];
    let listType = "";
    let inCodeBlock = false;
    let codeLines = [];

    function flushParagraph() {
      if (paragraph.length === 0) return;
      output.push(`<p>${paragraph.map(renderInlineMarkdown).join(" ")}</p>`);
      paragraph.length = 0;
    }

    function closeList() {
      if (!listType) return;
      output.push(`</${listType}>`);
      listType = "";
    }

    function closeCodeBlock() {
      output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      codeLines = [];
      inCodeBlock = false;
    }

    for (const line of markdown.split(/\r?\n/)) {
      if (/^\s*(```|~~~)/.test(line)) {
        if (inCodeBlock) {
          closeCodeBlock();
        } else {
          flushParagraph();
          closeList();
          inCodeBlock = true;
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      if (!line.trim()) {
        flushParagraph();
        closeList();
        continue;
      }

      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) {
        flushParagraph();
        closeList();
        const level = heading[1].length;
        output.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
        continue;
      }

      if (/^\s*((\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) {
        flushParagraph();
        closeList();
        output.push("<hr>");
        continue;
      }

      const listItem = /^\s*(?:([-+*])|(\d+)\.)\s+(.+)$/.exec(line);
      if (listItem) {
        flushParagraph();
        const nextListType = listItem[2] ? "ol" : "ul";
        if (listType !== nextListType) {
          closeList();
          output.push(`<${nextListType}>`);
          listType = nextListType;
        }
        output.push(`<li>${renderInlineMarkdown(listItem[3])}</li>`);
        continue;
      }

      const quote = /^>\s?(.*)$/.exec(line);
      if (quote) {
        flushParagraph();
        closeList();
        output.push(`<blockquote>${renderInlineMarkdown(quote[1])}</blockquote>`);
        continue;
      }

      closeList();
      paragraph.push(line);
    }

    if (inCodeBlock) closeCodeBlock();
    flushParagraph();
    closeList();
    return output.join("");
  }

  function updateMarkdownPreview() {
    if (!notesEditor.value.trim()) {
      markdownPreview.innerHTML =
        '<p class="preview-empty">クリックしてメモを入力</p>';
      return;
    }
    markdownPreview.innerHTML = renderMarkdown(notesEditor.value);
  }

  function setNotesEditing(editing) {
    notesPanel.classList.toggle("is-editing", editing);
    notesModeHint.textContent = editing ? "入力中 · 外すと整形表示" : "クリックして編集";
  }

  function snapshotCurrentState() {
    return {
      version: 12,
      rows,
      columns,
      centerRow,
      centerColumn,
      cellSize,
      scrollLeft: gridScroll.scrollLeft,
      scrollTop: gridScroll.scrollTop,
      color: activeColor,
      texture: activeTexture,
      paintedCellMode,
      customColors,
      paletteOrder,
      mazeWalls: Array.from(mazeWalls),
      cellMarks: Array.from(cellMarks.entries()),
      activeSaveId,
      cells: Array.from(filledCells.entries()).map(([coordinate, paint]) => [
        coordinate,
        paint.color,
        paint.texture,
      ]),
      memo: notesEditor.value,
    };
  }

  function readLegacyHistory() {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const history = JSON.parse(raw);
    if (!Array.isArray(history)) throw new Error("旧履歴データの形式が不正です。");
    return history.map((entry, index) => {
      if (
        !entry ||
        typeof entry.createdAt !== "string" ||
        typeof entry.label !== "string" ||
        !isValidSavedState(entry.snapshot)
      ) {
        throw new Error("旧履歴データの形式が不正です。");
      }
      return {
        id: typeof entry.id === "string" && entry.id
          ? entry.id
          : `legacy-${entry.createdAt}-${index}`,
        createdAt: entry.createdAt,
        label: entry.label.slice(0, MAX_SAVE_LABEL_LENGTH) || "旧履歴",
        snapshot: entry.snapshot,
      };
    });
  }

  function readSaves() {
    const raw = localStorage.getItem(SAVES_KEY);
    if (raw) {
      const saves = JSON.parse(raw);
      if (!Array.isArray(saves) || saves.length > MAX_SAVES) {
        throw new Error("セーブデータの形式が不正です。");
      }
      saves.forEach((entry) => {
        if (
          !entry ||
          typeof entry.id !== "string" ||
          !entry.id ||
          typeof entry.createdAt !== "string" ||
          typeof entry.label !== "string" ||
          !entry.label.trim() ||
          entry.label.length > MAX_SAVE_LABEL_LENGTH ||
          !isValidSavedState(entry.snapshot)
        ) {
          throw new Error("セーブデータの形式が不正です。");
        }
      });
      return saves;
    }

    const legacy = readLegacyHistory();
    if (legacy.length) {
      localStorage.setItem(SAVES_KEY, JSON.stringify(legacy.slice(0, MAX_SAVES)));
    }
    return legacy.slice(0, MAX_SAVES);
  }

  function writeSaves(saves) {
    if (saves.length > MAX_SAVES) throw new Error("セーブできる件数の上限です。");
    localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
  }

  function updateActiveSaveDisplay(saves = null) {
    const currentSaves = saves || readSaves();
    const activeSave = currentSaves.find((entry) => entry.id === activeSaveId);
    activeSaveDisplay.textContent = activeSave
      ? `セーブ: ${activeSave.label}`
      : "セーブ未選択";
    activeSaveDisplay.title = activeSave
      ? `現在参照中のセーブ: ${activeSave.label}`
      : "編集中の内容はこの端末に自動保存されています";
    overwriteSaveButton.disabled = !activeSave;
  }

  function createSaveId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function createSave(label, snapshot = snapshotCurrentState()) {
    const normalizedLabel = label.trim();
    if (!normalizedLabel || normalizedLabel.length > MAX_SAVE_LABEL_LENGTH) {
      const message = `名前は1〜${MAX_SAVE_LABEL_LENGTH}文字で入力してください。`;
      if (appDialog.open) showDialogError("#history-error", message);
      setSaveMessage(message, "error");
      return;
    }
    try {
      const saves = readSaves();
      if (saves.length >= MAX_SAVES) throw new Error("セーブできる件数の上限です。");
      const entry = {
        id: createSaveId(),
        createdAt: new Date().toISOString(),
        label: normalizedLabel,
        snapshot,
      };
      saves.unshift(entry);
      writeSaves(saves);
      activeSaveId = entry.id;
      localStorage.setItem(ACTIVE_SAVE_KEY, activeSaveId);
      updateActiveSaveDisplay(saves);
      renderHistory();
    } catch (error) {
      console.error("セーブデータを作成できませんでした。", error);
      const message = "セーブできませんでした。保存領域を確認してください。";
      if (appDialog.open) showDialogError("#history-error", message);
      setSaveMessage(message, "error");
    }
  }

  function promptSave() {
    const label = window.prompt("セーブ名を入力してください。", "セーブデータ");
    if (label === null) return;
    createSave(label);
  }

  function overwriteActiveSave() {
    try {
      const saves = readSaves();
      const entry = saves.find((item) => item.id === activeSaveId);
      if (!entry) throw new Error("上書きするセーブが見つかりません。");
      entry.snapshot = snapshotCurrentState();
      entry.updatedAt = new Date().toISOString();
      writeSaves(saves);
      updateActiveSaveDisplay(saves);
      renderHistory();
      setSaveMessage("セーブを上書きしました", "saved");
    } catch (error) {
      console.error("セーブを上書きできませんでした。", error);
      showDialogError("#history-error", "上書きできませんでした。保存領域を確認してください。");
    }
  }

  function renameSaveEntry(id, label) {
    const normalizedLabel = label.trim();
    if (!normalizedLabel || normalizedLabel.length > MAX_SAVE_LABEL_LENGTH) {
      showDialogError(
        "#history-error",
        `名前は1〜${MAX_SAVE_LABEL_LENGTH}文字で入力してください。`,
      );
      return;
    }

    try {
      const saves = readSaves();
      const entry = saves.find((item) => item.id === id);
      if (!entry) throw new Error("名前を変更するセーブが見つかりません。");
      entry.label = normalizedLabel;
      writeSaves(saves);
      updateActiveSaveDisplay(saves);
      document.querySelector("#history-error").hidden = true;
      renderHistory();
    } catch (error) {
      console.error("セーブ名を変更できませんでした。", error);
      showDialogError("#history-error", "名前を保存できませんでした。保存領域を確認してください。");
    }
  }

  function deleteSaveEntry(id) {
    if (!window.confirm("このセーブデータを削除しますか？この操作は取り消せません。")) {
      return;
    }

    try {
      const saves = readSaves();
      const remainingSaves = saves.filter((entry) => entry.id !== id);
      if (remainingSaves.length === saves.length) {
        throw new Error("削除するセーブが見つかりません。");
      }
      writeSaves(remainingSaves);
      if (activeSaveId === id) {
        activeSaveId = null;
        localStorage.removeItem(ACTIVE_SAVE_KEY);
      }
      updateActiveSaveDisplay(remainingSaves);
      renderHistory();
      setSaveMessage("セーブを削除しました", "saved");
    } catch (error) {
      console.error("セーブを削除できませんでした。", error);
      showDialogError("#history-error", "セーブを削除できませんでした。保存領域を確認してください。");
    }
  }

  function showDialogError(id, message) {
    const errorMessage = document.querySelector(id);
    errorMessage.textContent = message;
    errorMessage.hidden = false;
  }

  function openDialog(panelName, title) {
    dialogPanels.forEach((panel) => {
      panel.hidden = panel.dataset.dialogPanel !== panelName;
    });
    dialogTitle.textContent = title;
    document.querySelectorAll(".dialog-error").forEach((message) => {
      message.textContent = "";
      message.hidden = true;
    });
    if (!appDialog.open) appDialog.showModal();
    if (panelName === "history") renderHistory();
    if (panelName === "data") resetImportSelection();
    if (panelName === "delete") {
      deleteConfirmInput.value = "";
      confirmDeleteButton.disabled = true;
      deleteConfirmInput.focus();
    }
  }

  function showUsageNoticeIfNeeded() {
    let acknowledged = false;
    try {
      acknowledged = localStorage.getItem(NOTICE_ACK_KEY) === "true";
    } catch (error) {
      console.error("利用上の注意の確認状態を読み込めませんでした。", error);
    }
    if (!acknowledged) openDialog("notice", "ご利用上の注意");
  }

  function acknowledgeUsageNotice() {
    try {
      localStorage.setItem(NOTICE_ACK_KEY, "true");
      appDialog.close();
    } catch (error) {
      console.error("利用上の注意の確認状態を保存できませんでした。", error);
      showDialogError(
        "#notice-error",
        "確認状態を保存できませんでした。保存領域を確認してください。次回もこの注意が表示されます。",
      );
    }
  }

  function renderHistory() {
    historyList.replaceChildren();
    const historyError = document.querySelector("#history-error");
    historyError.textContent = "";
    historyError.hidden = true;
    try {
      const saves = readSaves();
      if (saves.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "dialog-note";
        emptyMessage.textContent = "セーブデータはありません。";
        historyList.append(emptyMessage);
        updateActiveSaveDisplay(saves);
        return;
      }

      saves.forEach((entry) => {
        const item = document.createElement("article");
        item.className = `history-item${entry.id === activeSaveId ? " is-active-save" : ""}`;
        const info = document.createElement("div");
        info.className = "history-item-info";
        const title = document.createElement("p");
        title.className = "history-item-title";
        title.textContent = entry.label;
        const meta = document.createElement("p");
        meta.className = "history-item-meta";
        const date = new Date(entry.updatedAt || entry.createdAt);
        const timeText = Number.isNaN(date.getTime())
          ? entry.updatedAt || entry.createdAt
          : date.toLocaleString("ja-JP");
        meta.textContent =
          `${entry.id === activeSaveId ? "参照中 · " : ""}${timeText} · ${entry.snapshot.rows} × ${entry.snapshot.columns} · ` +
          `${Array.isArray(entry.snapshot.cells)
            ? entry.snapshot.cells.length
            : entry.snapshot.filled.length}マス`;
        const actions = document.createElement("div");
        actions.className = "history-actions";
        const renameButton = document.createElement("button");
        renameButton.className = "history-rename";
        renameButton.type = "button";
        renameButton.textContent = "名前変更";
        renameButton.addEventListener("click", () => beginHistoryRename(entry, item, title));
        const restoreButton = document.createElement("button");
        restoreButton.className = "history-restore";
        restoreButton.type = "button";
        restoreButton.textContent = "ロード";
        restoreButton.addEventListener("click", () => restoreHistoryEntry(entry));
        const deleteButton = document.createElement("button");
        deleteButton.className = "history-delete";
        deleteButton.type = "button";
        deleteButton.textContent = "削除";
        deleteButton.setAttribute("aria-label", `セーブ「${entry.label}」を削除`);
        deleteButton.addEventListener("click", () => deleteSaveEntry(entry.id));
        info.append(title, meta);
        actions.append(renameButton, restoreButton, deleteButton);
        item.append(info, actions);
        historyList.append(item);
      });
      updateActiveSaveDisplay(saves);
    } catch (error) {
      console.error("セーブデータを読み込めませんでした。", error);
      showDialogError("#history-error", "セーブデータを読み込めませんでした。保存データを確認してください。");
    }
  }

  function beginHistoryRename(entry, item, title) {
    const input = document.createElement("input");
    input.className = "history-rename-input";
    input.type = "text";
    input.maxLength = MAX_SAVE_LABEL_LENGTH;
    input.value = entry.label;
    input.setAttribute("aria-label", "セーブ名");

    const saveButton = document.createElement("button");
    saveButton.className = "history-restore";
    saveButton.type = "button";
    saveButton.textContent = "保存";
    const cancelButton = document.createElement("button");
    cancelButton.className = "history-rename";
    cancelButton.type = "button";
    cancelButton.textContent = "取消";

    const save = () => renameSaveEntry(entry.id, input.value);
    saveButton.addEventListener("click", save);
    cancelButton.addEventListener("click", renderHistory);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") save();
      if (event.key === "Escape") renderHistory();
    });

    title.replaceWith(input);
    item.lastElementChild.replaceChildren(saveButton, cancelButton);
    input.focus();
    input.select();
  }

  function validateImportState(saved) {
    if (!isValidSavedState(saved)) {
      throw new Error("現在のデータまたは履歴の状態形式が不正です。");
    }
    if (
      saved.rows > MAX_IMPORT_DIMENSION ||
      saved.columns > MAX_IMPORT_DIMENSION ||
      saved.rows * saved.columns > MAX_IMPORT_CELLS
    ) {
      throw new Error("グリッドのサイズが上限を超えています。");
    }

    const allowedColors = new Set(PRESET_COLORS.map(({ value }) => value));
    if (saved.version >= 4) {
      if (saved.customColors !== undefined && !Array.isArray(saved.customColors)) {
        throw new Error("任意色のデータ形式が不正です。");
      }
      const importedColors = saved.customColors || [];
      if (
        importedColors.length > 30 ||
        importedColors.some((color) =>
          typeof color !== "string" || !COLOR_HEX_PATTERN.test(color),
        )
      ) {
        throw new Error("任意色のデータ形式が不正です。");
      }
      importedColors.forEach((color) => allowedColors.add(color.toLowerCase()));
    }
    if (
      saved.paletteOrder !== undefined &&
      (
        !Array.isArray(saved.paletteOrder) ||
        saved.paletteOrder.length > 40 ||
        saved.paletteOrder.some((color) =>
          typeof color !== "string" || !allowedColors.has(color.toLowerCase()),
        ) ||
        new Set(saved.paletteOrder.map((color) => color.toLowerCase())).size !==
          saved.paletteOrder.length
      )
    ) {
      throw new Error("色の並び順データが不正です。");
    }
    if (
      saved.color !== undefined &&
      (typeof saved.color !== "string" || !allowedColors.has(saved.color.toLowerCase()))
    ) {
      throw new Error("選択色のデータ形式が不正です。");
    }
    if (
      saved.paintedCellMode !== undefined &&
      !PAINTED_CELL_MODES.has(saved.paintedCellMode) &&
      saved.paintedCellMode !== "erase"
    ) {
      throw new Error("再クリック動作の設定が不正です。");
    }
    if (
      saved.cellSize !== undefined &&
      (!Number.isInteger(saved.cellSize) ||
        saved.cellSize < MIN_SAVED_CELL_SIZE ||
        saved.cellSize > MAX_CELL_SIZE ||
        saved.cellSize % 2 !== 0)
    ) {
      throw new Error("マスのサイズのデータ形式が不正です。");
    }
    if (
      saved.version >= 3 &&
      (typeof saved.memo !== "string" || saved.memo.length > MAX_IMPORT_MEMO_LENGTH)
    ) {
      throw new Error("メモのデータ形式が不正か、長さが上限を超えています。");
    }
    if (saved.version >= 4 && saved.texture !== undefined && !TEXTURES.has(saved.texture)) {
      throw new Error("質感のデータ形式が不正です。");
    }
    if (saved.version >= 5) {
      for (const key of ["scrollLeft", "scrollTop"]) {
        const position = saved[key];
        if (position !== undefined && (!Number.isFinite(position) || position < 0)) {
          throw new Error("表示位置のデータ形式が不正です。");
        }
      }
    }

    const cells = saved.version === 1 ? saved.filled : saved.cells;
    if (cells.length > MAX_IMPORT_CELLS) {
      throw new Error("保存されたマスの数が上限を超えています。");
    }
    for (const entry of cells) {
      const coordinate = saved.version === 1 ? entry : entry && entry[0];
      if (typeof coordinate !== "string") {
        throw new Error("マスの座標データが不正です。");
      }
      const match = /^(\d+),(\d+)$/.exec(coordinate);
      if (!match) throw new Error("マスの座標データが不正です。");
      const row = Number(match[1]);
      const column = Number(match[2]);
      if (!Number.isSafeInteger(row) || !Number.isSafeInteger(column) ||
        row >= saved.rows || column >= saved.columns) {
        throw new Error("グリッド外のマスが含まれています。");
      }
      if (saved.version !== 1) {
        const color = typeof entry[1] === "string" ? entry[1].toLowerCase() : "";
        if (!COLOR_HEX_PATTERN.test(color)) throw new Error("マスの色データが不正です。");
        if (saved.version >= 4 && entry[2] !== undefined && !TEXTURES.has(entry[2])) {
          throw new Error("マスの質感データが不正です。");
        }
      }
    }
    return saved;
  }

  function validateBackup(backup) {
    if (
      !backup ||
      backup.format !== "masume-grid-backup" ||
      ![1, 2].includes(backup.version)
    ) {
      throw new Error("このアプリのバックアップJSONではありません。");
    }
    const current = validateImportState(backup.current);
    const rawSaves = backup.version === 1 ? backup.history : backup.saves;
    if (!Array.isArray(rawSaves) || rawSaves.length > MAX_SAVES) {
      throw new Error("セーブデータの件数または形式が不正です。");
    }
    const ids = new Set();
    const saves = rawSaves.map((entry) => {
      if (
        !entry ||
        typeof entry.createdAt !== "string" ||
        typeof entry.label !== "string" ||
        !entry.label.trim() ||
        entry.label.length > MAX_SAVE_LABEL_LENGTH
      ) {
        throw new Error("セーブ名または日時が不正です。");
      }
      const id = typeof entry.id === "string" && entry.id
        ? entry.id
        : createSaveId();
      if (ids.has(id)) throw new Error("セーブIDが重複しています。");
      ids.add(id);
      return {
        id,
        createdAt: entry.createdAt,
        label: entry.label,
        snapshot: validateImportState(entry.snapshot),
        ...(typeof entry.updatedAt === "string" ? { updatedAt: entry.updatedAt } : {}),
      };
    });
    const activeId = backup.version === 2 ? backup.activeSaveId : null;
    if (activeId !== null && activeId !== undefined &&
      (typeof activeId !== "string" || !ids.has(activeId))) {
      throw new Error("現在参照中のセーブIDが不正です。");
    }
    return { current, saves, activeSaveId: activeId || null };
  }

  function resetImportSelection() {
    pendingBackup = null;
    importFileInput.value = "";
    importFileName.textContent = "ファイル未選択";
    importSummary.textContent = "";
    importSummary.hidden = true;
    confirmImportButton.disabled = true;
  }

  async function loadImportFile() {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;
    pendingBackup = null;
    confirmImportButton.disabled = true;
    importSummary.hidden = true;
    importFileName.textContent = file.name;
    document.querySelector("#data-error").hidden = true;

    try {
      if (file.size > MAX_BACKUP_SIZE) {
        throw new Error("ファイルサイズが5MBの上限を超えています。");
      }
      const backup = validateBackup(JSON.parse(await file.text()));
      pendingBackup = backup;
      const filledCount = backup.current.version === 1
        ? backup.current.filled.length
        : backup.current.cells.length;
      importSummary.textContent =
        `現在のデータ: ${backup.current.rows} × ${backup.current.columns}、` +
        `${filledCount}マス、セーブ ${backup.saves.length}件。`;
      importSummary.hidden = false;
      confirmImportButton.disabled = false;
    } catch (error) {
      console.error("バックアップファイルを読み込めませんでした。", error);
      showDialogError(
        "#data-error",
        error instanceof SyntaxError
          ? "JSONを読み取れません。バックアップファイルを確認してください。"
          : error.message || "バックアップファイルを読み込めませんでした。",
      );
    }
  }

  function exportBackup() {
    try {
      const backup = {
        format: "masume-grid-backup",
        version: 2,
        exportedAt: new Date().toISOString(),
        current: snapshotCurrentState(),
        saves: readSaves().slice(0, MAX_SAVES),
        activeSaveId,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `masume-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("バックアップを書き出せませんでした。", error);
      showDialogError("#data-error", "書き出せませんでした。保存データやブラウザの設定を確認してください。");
    }
  }

  function restoreStorageValue(key, value) {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  }

  function syncCurrentStateView() {
    syncSettingsControls();
    setNotesEditing(false);
    renderColorOptions();
    updateMarkdownPreview();
    const position = pendingViewportPosition || {
      scrollLeft: gridScroll.scrollLeft,
      scrollTop: gridScroll.scrollTop,
    };
    const dimensionsChanged = fitGridToViewport(position);
    renderGrid();
    gridScroll.scrollLeft = position.scrollLeft;
    gridScroll.scrollTop = position.scrollTop;
    const trimmed = trimEmptyGridOutsideViewport(position);
    pendingViewportPosition = null;
    return dimensionsChanged || trimmed;
  }

  function importBackup() {
    if (!pendingBackup) return;
    const storageKeys = [STORAGE_KEY, HISTORY_KEY, SAVES_KEY, ACTIVE_SAVE_KEY];
    const previousStorage = new Map();
    try {
      storageKeys.forEach((key) => previousStorage.set(key, localStorage.getItem(key)));
    } catch (error) {
      console.error("インポート前の保存データを確認できませんでした。", error);
      showDialogError("#data-error", "保存領域にアクセスできないため、インポートしていません。");
      return;
    }

    window.clearTimeout(saveTimer);
    const previousState = snapshotCurrentState();
    const previousUndoSnapshot = JSON.stringify(previousState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pendingBackup.current));
      localStorage.setItem(SAVES_KEY, JSON.stringify(pendingBackup.saves));
      if (pendingBackup.activeSaveId) {
        localStorage.setItem(ACTIVE_SAVE_KEY, pendingBackup.activeSaveId);
      } else {
        localStorage.removeItem(ACTIVE_SAVE_KEY);
      }
      localStorage.removeItem(HISTORY_KEY);
      if (!applySavedState(pendingBackup.current)) {
        throw new Error("現在のデータを適用できませんでした。");
      }
      activeSaveId = pendingBackup.activeSaveId;
      syncCurrentStateView();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshotCurrentState()));
    } catch (error) {
      console.error("バックアップをインポートできませんでした。", error);
      let restoreFailed = false;
      try {
        storageKeys.forEach((key) => restoreStorageValue(key, previousStorage.get(key)));
      } catch (restoreError) {
        console.error("インポート失敗後の保存データ復旧にも失敗しました。", restoreError);
        restoreFailed = true;
      }
      applySavedState(previousState);
      activeSaveId = previousStorage.get(ACTIVE_SAVE_KEY);
      syncCurrentStateView();
      updateActiveSaveDisplay();
      showDialogError(
        "#data-error",
        restoreFailed
          ? "インポートに失敗し、保存データの復旧にも失敗しました。保存領域を確認してください。"
          : "インポートできませんでした。元のデータは維持されています。保存領域を確認してください。",
      );
      return;
    }

    pendingBackup = null;
    recordUndoTransition(previousUndoSnapshot);
    undoSnapshot = serializeCurrentState();
    updateActiveSaveDisplay();
    appDialog.close();
    setSaveMessage("データをインポートしました", "saved");
  }

  function resetCurrentState() {
    filledCells.clear();
    mazeWalls.clear();
    cellMarks.clear();
    filledBounds = {
      minRow: -1,
      minColumn: -1,
      maxRow: -1,
      maxColumn: -1,
    };
    rows = INITIAL_ROWS;
    columns = INITIAL_COLUMNS;
    centerRow = Math.floor(INITIAL_ROWS / 2);
    centerColumn = Math.floor(INITIAL_COLUMNS / 2);
    cellSize = DEFAULT_CELL_SIZE;
    pendingViewportPosition = { scrollLeft: 0, scrollTop: 0 };
    activeColor = DEFAULT_COLOR;
    activeTexture = DEFAULT_TEXTURE;
    activeSaveId = null;
    localStorage.removeItem(ACTIVE_SAVE_KEY);
    customColors = [];
    paintColors.clear();
    PRESET_COLORS.forEach(({ value }) => paintColors.add(value));
    paletteOrder = PRESET_COLORS.map(({ value }) => value);
    notesEditor.value = "";
    syncCurrentStateView();
    centerGridInViewport(false);
  }

  function restoreHistoryEntry(entry) {
    const previousUndoSnapshot = serializeCurrentState();
    const previousState = snapshotCurrentState();
    const previousSaveId = activeSaveId;
    try {
      if (!applySavedState(entry.snapshot)) {
        throw new Error("ロードするセーブの形式が不正です。");
      }
      activeSaveId = entry.id;
      localStorage.setItem(ACTIVE_SAVE_KEY, activeSaveId);
    } catch (error) {
      applySavedState(previousState);
      activeSaveId = previousSaveId;
      syncCurrentStateView();
      console.error("セーブデータをロードできませんでした。", error);
      showDialogError("#history-error", "ロードできませんでした。保存領域やセーブデータを確認してください。");
      return;
    }

    window.clearTimeout(saveTimer);
    syncCurrentStateView();
    updateActiveSaveDisplay();
    recordUndoTransition(previousUndoSnapshot);
    undoSnapshot = serializeCurrentState();
    appDialog.close();
    scheduleSave();
  }

  function resetWithHistory() {
    const previousUndoSnapshot = serializeCurrentState();
    window.clearTimeout(saveTimer);
    try {
      resetCurrentState();
    } catch (error) {
      console.error("状態をリセットできませんでした。", error);
      showDialogError("#reset-error", "リセットできませんでした。保存領域を確認してください。");
      return;
    }
    recordUndoTransition(previousUndoSnapshot);
    undoSnapshot = serializeCurrentState();
    appDialog.close();
    scheduleSave();
  }

  function deleteAllData() {
    if (deleteConfirmInput.value !== DELETE_CONFIRMATION_TEXT) return;
    window.clearTimeout(saveTimer);

    const keys = [STORAGE_KEY, HISTORY_KEY, SAVES_KEY, ACTIVE_SAVE_KEY];
    const previousData = new Map();
    try {
      keys.forEach((key) => previousData.set(key, localStorage.getItem(key)));
      keys.forEach((key) => localStorage.removeItem(key));
    } catch (error) {
      console.error("保存データを削除できませんでした。", error);
      try {
        keys.forEach((key) => restoreStorageValue(key, previousData.get(key)));
      } catch (restoreError) {
        console.error("削除失敗後のデータ復旧にも失敗しました。", restoreError);
      }
      showDialogError("#delete-error", "削除できませんでした。ブラウザの保存領域を確認してください。");
      return;
    }

    suppressScrollSave = true;
    resetCurrentState();
    undoStack.length = 0;
    redoStack.length = 0;
    undoSnapshot = serializeCurrentState();
    appDialog.close();
    setSaveMessage("データを削除しました", "saved");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        suppressScrollSave = false;
      });
    });
  }

  gridElement.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (event.button !== 0) return;
    const cell = event.target.closest(".cell");
    if (!cell) return;

    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    if (layerMarkMode) {
      const state = {
        cellMark: selectedCellMark,
        changed: false,
        markCells: new Set(),
      };
      applyCellMark(state, row, column);
      if (state.changed) {
        showStrokeSummary({ ...state, layerMark: true });
        scheduleSave(true);
      }
      return;
    }
    if (mazeMode) {
      if (mazeDirection === "auto") {
        setSaveMessage("ドラッグして隣り合うマスの境界に壁を描きます", "saved");
        return;
      }
      if (applyMazeWallToCell(row, column, mazeDirection, mazeWallAction === "wall")) {
        showStrokeSummary({
          maze: true,
          mazeWallAction,
          mazeCells: new Set([`${row},${column}`]),
        });
        scheduleSave(true);
      }
      return;
    }
    applyPaintToCell(row, column);

    growAtBoundary(row, column);
    updateSummary();
    scheduleSave(true);
  });

  gridElement.addEventListener("contextmenu", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell) return;
    event.preventDefault();
    const paint = filledCells.get(`${cell.dataset.row},${cell.dataset.column}`);
    if (!paint || !COLOR_HEX_PATTERN.test(paint.color)) return;
    if (!paintColors.has(paint.color)) {
      if (customColors.length >= 30) {
        setSaveMessage("任意色が上限のため選択できません", "error");
        return;
      }
      customColors.push(paint.color);
      paintColors.add(paint.color);
      paletteOrder.push(paint.color);
      renderColorOptions();
    }
    activeColor = paint.color;
    updateColorSelection();
    scheduleSave(true);
  });

  gridElement.addEventListener("pointerdown", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell || event.button !== 0) return;
    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    const existing = filledCells.get(`${row},${column}`);
    window.clearTimeout(strokeSummaryTimer);
    strokeSummaryTimer = 0;
    strokeSummary.hidden = true;
    strokeSummary.classList.remove("is-active");
    pointerStroke = {
      pointerId: event.pointerId,
      anchor: { row, column },
      last: { row, column },
      ruler: rulerMode,
      rectangle: rectangleMode,
      maze: mazeMode,
      layerMark: layerMarkMode,
      cellMark: selectedCellMark,
      mazeDirection,
      mazeWallAction,
      rectangleSizeMode,
      previewCells: [],
      axis: null,
      isStroke: false,
      changed: false,
      paintedCells: new Set(),
      erasedCells: new Set(),
      mazeCells: new Set(),
      markCells: new Set(),
      erase: Boolean(existing) && (
        paintedCellMode === "classic" &&
        existing.color === activeColor &&
        existing.texture === activeTexture
      ),
    };
  });

  gridScroll.addEventListener("pointerdown", startGridPan);
  gridScroll.addEventListener("scroll", () => {
    if (!suppressScrollSave) scheduleSave();
    scheduleOverviewViewportRender();
  }, { passive: true });
  gridScroll.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (event.deltaY === 0) return;
    const nextSize = Math.max(
      MIN_CELL_SIZE,
      Math.min(MAX_CELL_SIZE, cellSize + (event.deltaY < 0 ? 2 : -2)),
    );
    if (nextSize !== cellSize) {
      setCellSize(nextSize, captureGridPoint(event.clientX, event.clientY));
      cellSizeInput.value = String(cellSize);
      cellSizeValue.textContent = `${cellSize}px`;
    }
  }, { passive: false });
  gridScroll.addEventListener("auxclick", (event) => {
    if (event.button === 1) event.preventDefault();
  });
  document.addEventListener("pointermove", handlePointerMove);
  document.addEventListener("pointerup", finishPointerStroke);
  document.addEventListener("pointercancel", finishPointerStroke);
  document.addEventListener("keydown", (event) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      appDialog.open ||
      (event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable='true']"))
    ) {
      return;
    }
    const index = event.key === "0" ? 9 : Number(event.key) - 1;
    const color = paletteOrder[index];
    if (!Number.isInteger(index) || index < 0 || !color) return;
    event.preventDefault();
    activeColor = color;
    updateColorSelection();
    scheduleSave(true);
  });
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || appDialog.open) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [contenteditable='true']")
    ) {
      return;
    }

    const key = event.key.toLowerCase();
    const isUndo = key === "z" && !event.shiftKey;
    const isRedo = key === "y" || (key === "z" && event.shiftKey);
    if (!isUndo && !isRedo) return;
    const stack = isUndo ? undoStack : redoStack;
    if (stack.length === 0 || pointerStroke || gridPan) return;
    event.preventDefault();
    restoreUndoStep(
      stack,
      isUndo ? redoStack : undoStack,
      isUndo ? "元に戻す" : "やり直す",
    );
  });

  rulerToggle.addEventListener("click", () => {
    rulerMode = !rulerMode;
    rulerToggle.setAttribute("aria-pressed", String(rulerMode));
    gridScroll.classList.toggle("is-ruler-mode", rulerMode);
    if (rulerMode) {
      rectangleMode = false;
      mazeMode = false;
      layerMarkMode = false;
      rectangleToggle.setAttribute("aria-pressed", "false");
      mazeToggle.setAttribute("aria-pressed", "false");
      layerMarkToggle.setAttribute("aria-pressed", "false");
      gridScroll.classList.remove("is-maze-mode", "is-layer-mark-mode");
    }
  });

  rectangleToggle.addEventListener("click", () => {
    rectangleMode = !rectangleMode;
    rectangleToggle.setAttribute("aria-pressed", String(rectangleMode));
    if (rectangleMode) {
      rulerMode = false;
      mazeMode = false;
      layerMarkMode = false;
      rulerToggle.setAttribute("aria-pressed", "false");
      mazeToggle.setAttribute("aria-pressed", "false");
      layerMarkToggle.setAttribute("aria-pressed", "false");
      gridScroll.classList.remove("is-ruler-mode", "is-maze-mode", "is-layer-mark-mode");
    }
  });

  mazeToggle.addEventListener("click", () => {
    mazeMode = !mazeMode;
    mazeToggle.setAttribute("aria-pressed", String(mazeMode));
    gridScroll.classList.toggle("is-maze-mode", mazeMode);
    if (mazeMode) {
      rulerMode = false;
      rectangleMode = false;
      layerMarkMode = false;
      rulerToggle.setAttribute("aria-pressed", "false");
      rectangleToggle.setAttribute("aria-pressed", "false");
      layerMarkToggle.setAttribute("aria-pressed", "false");
      gridScroll.classList.remove("is-ruler-mode", "is-layer-mark-mode");
    }
  });

  layerMarkToggle.addEventListener("click", () => {
    layerMarkMode = !layerMarkMode;
    layerMarkToggle.setAttribute("aria-pressed", String(layerMarkMode));
    gridScroll.classList.toggle("is-layer-mark-mode", layerMarkMode);
    if (layerMarkMode) {
      rulerMode = false;
      rectangleMode = false;
      mazeMode = false;
      rulerToggle.setAttribute("aria-pressed", "false");
      rectangleToggle.setAttribute("aria-pressed", "false");
      mazeToggle.setAttribute("aria-pressed", "false");
      gridScroll.classList.remove("is-ruler-mode", "is-maze-mode");
    }
  });

  layerMarkValueSelect.addEventListener("change", () => {
    if (CELL_MARK_VALUES.has(layerMarkValueSelect.value)) {
      selectedCellMark = layerMarkValueSelect.value;
    }
  });

  mazeDirectionSelect.addEventListener("change", () => {
    if (!MAZE_DIRECTIONS.has(mazeDirectionSelect.value)) return;
    mazeDirection = mazeDirectionSelect.value;
  });

  mazeWallActionSelect.addEventListener("change", () => {
    mazeWallAction = mazeWallActionSelect.value === "passage" ? "passage" : "wall";
  });

  rectangleSizeModeSelect.addEventListener("change", () => {
    rectangleSizeMode = rectangleSizeModeSelect.value === "inner" ? "inner" : "outer";
    rectangleSizeModeSelect.value = rectangleSizeMode;
  });

  colorOptions.addEventListener("click", (event) => {
    const removeButton = event.target.closest(".remove-custom-color");
    if (removeButton) {
      const color = removeButton.dataset.color;
      const customColorIndex = customColors.indexOf(color);
      if (customColorIndex < 0) return;
      customColors.splice(customColorIndex, 1);
      paintColors.delete(color);
      paletteOrder = paletteOrder.filter((item) => item !== color);
      if (activeColor === color) activeColor = DEFAULT_COLOR;
      renderColorOptions();
      scheduleSave(true);
      return;
    }
    const option = event.target.closest(".color-option");
    if (!option || !paintColors.has(option.dataset.color)) return;
    activeColor = option.dataset.color;
    updateColorSelection();
    scheduleSave(true);
  });

  colorOptions.addEventListener("dragstart", (event) => {
    const option = event.target.closest(".color-option");
    if (!option) return;
    event.dataTransfer.setData("text/plain", option.dataset.color);
    event.dataTransfer.effectAllowed = "move";
    option.classList.add("is-dragging");
  });

  colorOptions.addEventListener("dragend", (event) => {
    const option = event.target.closest(".color-option");
    if (option) option.classList.remove("is-dragging");
  });

  colorOptions.addEventListener("dragover", (event) => {
    if (event.target.closest(".color-option")) event.preventDefault();
  });

  colorOptions.addEventListener("drop", (event) => {
    const target = event.target.closest(".color-option");
    const sourceColor = event.dataTransfer.getData("text/plain");
    if (!target || !sourceColor || sourceColor === target.dataset.color) return;
    event.preventDefault();
    const sourceIndex = paletteOrder.indexOf(sourceColor);
    const targetIndex = paletteOrder.indexOf(target.dataset.color);
    if (sourceIndex < 0 || targetIndex < 0) return;
    paletteOrder.splice(sourceIndex, 1);
    paletteOrder.splice(targetIndex, 0, sourceColor);
    renderColorOptions();
    scheduleSave(true);
  });

  addCustomColorButton.addEventListener("click", () => {
    const color = customColorPicker.value.toLowerCase();
    if (!paintColors.has(color)) {
      if (customColors.length >= 30) {
        setSaveMessage("追加できる任意色は30色までです", "error");
        return;
      }
      customColors.push(color);
      paintColors.add(color);
      paletteOrder.push(color);
    }
    activeColor = color;
    renderColorOptions();
    scheduleSave(true);
  });

  textureMode.addEventListener("change", () => {
    if (!TEXTURES.has(textureMode.value)) return;
    activeTexture = textureMode.value;
    scheduleSave(true);
  });

  paintedCellModeSelect.addEventListener("change", () => {
    if (!PAINTED_CELL_MODES.has(paintedCellModeSelect.value)) return;
    paintedCellMode = paintedCellModeSelect.value;
    scheduleSave(true);
  });

  cellSizeInput.addEventListener("input", () => {
    pendingCellSize = Number(cellSizeInput.value);
    cellSizeValue.textContent = `${pendingCellSize}px`;
    if (cellSizeFrame) return;
    cellSizeFrame = window.requestAnimationFrame(() => {
      cellSizeFrame = 0;
      if (pendingCellSize === cellSize) return;
      setCellSize(pendingCellSize);
    });
  });

  notesEditor.addEventListener("input", () => {
    updateMarkdownPreview();
    scheduleSave(true);
  });

  notesEditor.addEventListener("focus", () => {
    setNotesEditing(true);
  });

  notesEditor.addEventListener("blur", () => {
    updateMarkdownPreview();
    setNotesEditing(false);
  });

  markdownPreview.addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    setNotesEditing(true);
    notesEditor.focus();
  });

  markdownPreview.addEventListener("keydown", (event) => {
    if (event.target.closest("a")) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setNotesEditing(true);
      notesEditor.focus();
    }
  });

  document.querySelector("#center-grid").addEventListener("click", () => centerGridInViewport());
  document.querySelector("#optimize-grid").addEventListener("click", optimizeGridToViewport);
  fullscreenToggle.addEventListener("click", toggleGridFullscreen);
  exitFullscreenToggle.addEventListener("click", toggleGridFullscreen);
  document.addEventListener("fullscreenchange", () => {
    updateFullscreenButton();
    window.dispatchEvent(new Event("resize"));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.fullscreenElement === gridFrame) {
      document.exitFullscreen().catch((error) => {
        console.error("全画面表示を終了できませんでした。", error);
        setSaveMessage("全画面表示を終了できませんでした", "error");
      });
    }
  });

  document.querySelector("#show-help").addEventListener("click", () => {
    openDialog("help", "使い方");
  });

  document.querySelector("#show-notice").addEventListener("click", () => {
    openDialog("notice", "ご利用上の注意");
  });

  document.querySelector("#acknowledge-notice").addEventListener("click", acknowledgeUsageNotice);

  document.querySelector("#show-history").addEventListener("click", () => {
    openDialog("history", "セーブ＆ロード");
  });
  document.querySelector("#save-current").addEventListener("click", promptSave);
  document.querySelector("#save-new").addEventListener("click", promptSave);
  overwriteSaveButton.addEventListener("click", overwriteActiveSave);

  document.querySelector("#show-data").addEventListener("click", () => {
    openDialog("data", "データの入出力");
  });

  document.querySelector("#show-reset").addEventListener("click", () => {
    openDialog("reset", "リセット方法");
  });

  document.querySelector("#show-delete").addEventListener("click", () => {
    openDialog("delete", "全データ削除");
  });

  document.querySelector("#close-dialog").addEventListener("click", () => {
    appDialog.close();
  });

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => appDialog.close());
  });

  document.querySelector("#confirm-reset").addEventListener("click", resetWithHistory);
  confirmDeleteButton.addEventListener("click", deleteAllData);
  document.querySelector("#export-data").addEventListener("click", exportBackup);
  document.querySelector("#choose-import").addEventListener("click", () => {
    importFileInput.click();
  });
  importFileInput.addEventListener("change", loadImportFile);
  confirmImportButton.addEventListener("click", importBackup);

  deleteConfirmInput.addEventListener("input", () => {
    confirmDeleteButton.disabled = deleteConfirmInput.value !== DELETE_CONFIRMATION_TEXT;
  });

  appDialog.addEventListener("click", (event) => {
    if (event.target === appDialog) appDialog.close();
  });

  appDialog.addEventListener("close", () => {
    deleteConfirmInput.value = "";
    confirmDeleteButton.disabled = true;
  });

  loadSavedGrid();
  renderTextureOptions();
  updateFullscreenButton();
  const dimensionsChanged = syncCurrentStateView();
  undoSnapshot = serializeCurrentState();
  if (dimensionsChanged) scheduleSave();
  showUsageNoticeIfNeeded();

  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const position = {
        scrollLeft: gridScroll.scrollLeft,
        scrollTop: gridScroll.scrollTop,
      };
      const dimensionsChanged = fitGridToViewport(position);
      if (dimensionsChanged) {
        syncGridDimensions();
      }
      gridScroll.scrollLeft = position.scrollLeft;
      gridScroll.scrollTop = position.scrollTop;
      const trimmed = trimEmptyGridOutsideViewport(position);
      scheduleOverviewViewportRender();
      if (dimensionsChanged || trimmed) {
        scheduleSave();
      }
    }, 120);
  });

  gridScroll.addEventListener("keydown", (event) => {
    if (event.key === "Escape") gridScroll.blur();
  });
})();
