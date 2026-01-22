const dayPanels = document.getElementById("dayPanels");
const dayTabs = document.getElementById("dayTabs");
const addDayButton = document.getElementById("addDayButton");
const placeInput = document.querySelector(".place-input__field");
let isComposing = false;

const randomColor = () => {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue} 85% 78%)`;
};

const pickColor = (excludeColors) => {
  let color = randomColor();
  let attempts = 0;
  while (excludeColors.has(color) && attempts < 12) {
    color = randomColor();
    attempts += 1;
  }
  if (excludeColors.has(color)) {
    color = `hsl(${Math.floor(Math.random() * 360)} 85% 70%)`;
  }
  return color;
};

if (dayPanels && dayTabs) {
  const startMinutes = 4 * 60;
  const slotCount = 48;
  const maxUndo = 50;
  const days = [];
  let activeDayId = null;
  let dayCounter = 1;

  const buildGridSlots = (grid) => {
    for (let i = 0; i < slotCount; i += 1) {
      const minutes = (startMinutes + i * 30) % (24 * 60);
      const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mins = String(minutes % 60).padStart(2, "0");

      const label = document.createElement("div");
      label.className = "time-slot__label";
      label.textContent = `${hours}:${mins}`;

      const cell = document.createElement("div");
      cell.className = "time-slot__cell";
      cell.dataset.selected = "false";
      cell.dataset.label = "";
      cell.dataset.locked = "false";
      cell.dataset.blockId = "";
      cell.dataset.color = "";

      grid.append(label, cell);
    }
  };

  const createGridState = (grid) => {
    const undoStack = [];
    const redoStack = [];
    let blockIdCounter = 0;
    let isDragging = false;
    let dragMode = "select";

    const snapshotCells = (cells) =>
      cells.map((cell) => ({
        cell,
        locked: cell.dataset.locked,
        selected: cell.dataset.selected,
        label: cell.dataset.label,
        blockId: cell.dataset.blockId,
        color: cell.dataset.color,
        text: cell.textContent,
        bg: cell.style.backgroundColor,
        border: cell.style.borderColor,
        selectedClass: cell.classList.contains("is-selected"),
        lockedClass: cell.classList.contains("is-locked"),
      }));

    const pushUndo = (cells) => {
      undoStack.push(snapshotCells(cells));
      redoStack.length = 0;
      if (undoStack.length > maxUndo) {
        undoStack.shift();
      }
    };

    const snapshotFromSnapshot = (snapshot) =>
      snapshotCells(snapshot.map((state) => state.cell));

    const restoreSnapshot = (snapshot) => {
      snapshot.forEach((state) => {
        const cell = state.cell;
        cell.dataset.locked = state.locked;
        cell.dataset.selected = state.selected;
        cell.dataset.label = state.label;
        cell.dataset.blockId = state.blockId;
        cell.dataset.color = state.color;
        cell.textContent = state.text;
        cell.style.backgroundColor = state.bg;
        cell.style.borderColor = state.border;
        cell.classList.toggle("is-selected", state.selectedClass);
        cell.classList.toggle("is-locked", state.lockedClass);
      });
    };

    const unlockBlock = (targetCell) => {
      const blockId = targetCell.dataset.blockId;
      if (!blockId) return;
      const cells = Array.from(
        grid.querySelectorAll(".time-slot__cell")
      ).filter((cell) => cell.dataset.blockId === blockId);
      if (!cells.length) return;
      pushUndo(cells);
      cells.forEach((cell) => {
        cell.classList.remove("is-locked", "is-selected");
        cell.dataset.locked = "false";
        cell.dataset.selected = "false";
        cell.dataset.label = "";
        cell.dataset.blockId = "";
        cell.dataset.color = "";
        cell.textContent = "";
        cell.style.backgroundColor = "";
        cell.style.borderColor = "";
      });
    };

    const setSelected = (cell, shouldSelect) => {
      if (cell.dataset.locked === "true") return;
      cell.classList.toggle("is-selected", shouldSelect);
      cell.dataset.selected = String(shouldSelect);
      if (!shouldSelect) {
        cell.textContent = "";
        cell.dataset.label = "";
      }
    };

    const clearSelection = () => {
      const selectedCells = grid.querySelectorAll(
        ".time-slot__cell.is-selected"
      );
      selectedCells.forEach((cell) => {
        cell.classList.remove("is-selected");
        cell.dataset.selected = "false";
      });
    };

    const handleStart = (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (!event.target.classList.contains("time-slot__cell")) return;
      if (event.target.dataset.locked === "true") return;

      isDragging = true;
      dragMode =
        event.target.dataset.selected === "true" ? "deselect" : "select";
      setSelected(event.target, dragMode === "select");
    };

    const handleMove = (event) => {
      if (!isDragging) return;
      if (!(event.target instanceof HTMLElement)) return;
      if (!event.target.classList.contains("time-slot__cell")) return;
      if (event.target.dataset.locked === "true") return;

      setSelected(event.target, dragMode === "select");
    };

    const handleEnd = () => {
      isDragging = false;
    };

    grid.addEventListener("mousedown", handleStart);
    grid.addEventListener("mouseover", handleMove);
    window.addEventListener("mouseup", handleEnd);
    grid.addEventListener("dblclick", (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (!event.target.classList.contains("time-slot__cell")) return;
      if (event.target.dataset.locked !== "true") return;
      unlockBlock(event.target);
    });

    const applyLabel = (value) => {
      const selectedCells = grid.querySelectorAll(
        ".time-slot__cell.is-selected"
      );
      if (!selectedCells.length) return false;

      const cellsList = Array.from(grid.querySelectorAll(".time-slot__cell"));
      const selectedList = Array.from(selectedCells);
      const indices = selectedList.map((cell) => cellsList.indexOf(cell));
      const minIndex = Math.min(...indices);
      const maxIndex = Math.max(...indices);
      const excludeColors = new Set();
      const prevCell = cellsList[minIndex - 1];
      const nextCell = cellsList[maxIndex + 1];
      if (prevCell && prevCell.dataset.locked === "true") {
        excludeColors.add(prevCell.dataset.color);
      }
      if (nextCell && nextCell.dataset.locked === "true") {
        excludeColors.add(nextCell.dataset.color);
      }
      const color = pickColor(excludeColors);
      const blockId = String(blockIdCounter);
      blockIdCounter += 1;

      pushUndo(selectedList);

      selectedList.forEach((cell, index) => {
        cell.classList.remove("is-selected");
        cell.classList.add("is-locked");
        cell.dataset.locked = "true";
        cell.dataset.selected = "false";
        cell.style.backgroundColor = color;
        cell.style.borderColor = color;
        cell.dataset.color = color;
        cell.dataset.blockId = blockId;
        if (index === 0) {
          cell.textContent = value;
          cell.dataset.label = value;
        } else {
          cell.textContent = "";
          cell.dataset.label = value;
        }
      });

      return true;
    };

    const undo = () => {
      if (!undoStack.length) return;
      const snapshot = undoStack.pop();
      const current = snapshotFromSnapshot(snapshot);
      redoStack.push(current);
      restoreSnapshot(snapshot);
    };

    const redo = () => {
      if (!redoStack.length) return;
      const snapshot = redoStack.pop();
      const current = snapshotFromSnapshot(snapshot);
      undoStack.push(current);
      restoreSnapshot(snapshot);
    };

    return {
      clearSelection,
      applyLabel,
      undo,
      redo,
    };
  };

  const setActiveDay = (dayId) => {
    activeDayId = dayId;
    days.forEach((day) => {
      day.panel.classList.toggle("is-active", day.id === dayId);
      day.tab.classList.toggle("is-active", day.id === dayId);
    });
  };

  const createDay = () => {
    const dayId = dayCounter;
    dayCounter += 1;

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "timetable__tab";
    tab.textContent = `Day ${dayId}`;
    tab.addEventListener("click", () => setActiveDay(dayId));
    dayTabs.append(tab);

    const panel = document.createElement("div");
    panel.className = "timetable__day";
    const grid = document.createElement("div");
    grid.className = "timetable__grid";
    panel.append(grid);
    dayPanels.append(panel);

    buildGridSlots(grid);
    const state = createGridState(grid);

    days.push({ id: dayId, tab, panel, state });
    setActiveDay(dayId);
  };

  createDay();

  if (addDayButton) {
    addDayButton.addEventListener("click", () => {
      createDay();
    });
  }

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (event.target.closest(".timetable__grid")) return;
      if (event.target.closest(".layout__input")) return;
      const active = days.find((day) => day.id === activeDayId);
      if (active) active.state.clearSelection();
    },
    true
  );

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key !== "z") return;
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const active = days.find((day) => day.id === activeDayId);
    if (!active) return;

    if (event.shiftKey) {
      active.state.redo();
      return;
    }

    active.state.undo();
  });

  if (placeInput) {
    placeInput.addEventListener("compositionstart", () => {
      isComposing = true;
    });
    placeInput.addEventListener("compositionend", () => {
      isComposing = false;
    });
    placeInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      if (isComposing) return;
      event.preventDefault();
      const value = placeInput.value.trim();
      if (!value) return;
      const active = days.find((day) => day.id === activeDayId);
      if (!active) return;

      const applied = active.state.applyLabel(value);
      if (!applied) return;

      placeInput.value = "";
      setTimeout(() => {
        placeInput.value = "";
      }, 0);
    });
  }
}
