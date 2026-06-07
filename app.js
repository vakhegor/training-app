const STORE_KEY = "training-blocks-v1";

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

const state = {
  blocks: loadBlocks(),
  route: { name: "home" },
  workout: null,
};

const screen = document.querySelector("#screen");

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultBlock() {
  return {
    id: uid(),
    name: "Новая тренировка",
    exercises: [],
  };
}

function defaultExercise() {
  return {
    id: uid(),
    name: "Новое упражнение",
    sets: [{ id: uid(), reps: 0, weight: 0 }],
  };
}

function loadBlocks() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return seedBlocks();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : seedBlocks();
  } catch {
    return seedBlocks();
  }
}

function seedBlocks() {
  return [
    {
      id: uid(),
      name: "Понедельник",
      exercises: [
        {
          id: uid(),
          name: "Жим лежа",
          sets: [
            { id: uid(), reps: 10, weight: 50 },
            { id: uid(), reps: 8, weight: 55 },
            { id: uid(), reps: 6, weight: 60 },
          ],
        },
        {
          id: uid(),
          name: "Шраги",
          sets: [
            { id: uid(), reps: 12, weight: 40 },
            { id: uid(), reps: 12, weight: 45 },
          ],
        },
      ],
    },
  ];
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state.blocks));
}

function findBlock(id) {
  return state.blocks.find((block) => block.id === id);
}

function findExercise(block, exerciseId) {
  return block?.exercises.find((exercise) => exercise.id === exerciseId);
}

function navigate(route) {
  state.route = route;
  render();
}

function clearScreen() {
  screen.innerHTML = "";
}

function topbar(titleNode, onBack) {
  const bar = document.createElement("div");
  bar.className = "topbar";

  const back = document.createElement("button");
  back.className = "icon-btn";
  back.type = "button";
  back.textContent = "‹";
  back.setAttribute("aria-label", "Назад");
  back.disabled = !onBack;
  if (onBack) back.addEventListener("click", onBack);

  const spacer = document.createElement("button");
  spacer.className = "icon-btn";
  spacer.type = "button";
  spacer.disabled = true;
  spacer.textContent = " ";

  bar.append(back, titleNode, spacer);
  return bar;
}

function staticTitle(text) {
  const h1 = document.createElement("h1");
  h1.className = "title";
  h1.textContent = text;
  return h1;
}

function editableTitle(value, onChange) {
  const input = document.createElement("input");
  input.className = "editable-title";
  input.value = value;
  input.setAttribute("aria-label", "Название");
  input.addEventListener("change", () => {
    const next = input.value.trim() || value;
    input.value = next;
    onChange(next);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
  });
  return input;
}

function makeEmpty(text) {
  const tpl = document.querySelector("#empty-state-template");
  const node = tpl.content.cloneNode(true).firstElementChild;
  node.querySelector("p").textContent = text;
  return node;
}

function action(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `action-btn ${className || ""}`.trim();
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderHome() {
  clearScreen();
  screen.append(topbar(staticTitle("ТРЕНИРОВКИ")));

  const list = document.createElement("div");
  list.className = "list";

  if (!state.blocks.length) {
    list.append(makeEmpty("Добавьте первый тренировочный блок"));
  } else {
    state.blocks.forEach((block) => {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.addEventListener("click", () => navigate({ name: "block", blockId: block.id }));
      cell.innerHTML = `
        <span class="cell-title"></span>
        <span class="cell-subtitle">${block.exercises.length} упр.</span>
      `;
      cell.querySelector(".cell-title").textContent = block.name;
      list.append(cell);
    });
  }

  const footer = document.createElement("div");
  footer.className = "footer";
  footer.append(action("ДОБАВИТЬ", "", () => {
    const block = defaultBlock();
    state.blocks.push(block);
    save();
    navigate({ name: "block", blockId: block.id });
  }));

  screen.append(list, footer);
}

function renderBlock() {
  const block = findBlock(state.route.blockId);
  if (!block) return navigate({ name: "home" });

  clearScreen();
  screen.append(topbar(
    editableTitle(block.name, (name) => {
      block.name = name;
      save();
    }),
    () => navigate({ name: "home" }),
  ));

  const list = document.createElement("div");
  list.className = "list";

  if (!block.exercises.length) {
    list.append(makeEmpty("Добавьте упражнения в этот блок"));
  } else {
    let draggedId = null;
    block.exercises.forEach((exercise) => {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.draggable = true;
      cell.dataset.exerciseId = exercise.id;
      cell.innerHTML = `
        <span class="cell-title"></span>
        <span class="cell-subtitle">${exercise.sets.length} подходов</span>
      `;
      cell.querySelector(".cell-title").textContent = exercise.name;
      cell.addEventListener("click", () => {
        if (cell.dataset.pointerDragging === "true") {
          cell.dataset.pointerDragging = "false";
          return;
        }
        navigate({
          name: "exercise",
          blockId: block.id,
          exerciseId: exercise.id,
        });
      });
      cell.addEventListener("dragstart", () => {
        draggedId = exercise.id;
        cell.classList.add("dragging");
      });
      cell.addEventListener("dragend", () => {
        draggedId = null;
        cell.classList.remove("dragging");
      });
      cell.addEventListener("dragover", (event) => {
        event.preventDefault();
      });
      cell.addEventListener("drop", (event) => {
        event.preventDefault();
        const targetId = cell.dataset.exerciseId;
        if (!draggedId || draggedId === targetId) return;
        const from = block.exercises.findIndex((item) => item.id === draggedId);
        const to = block.exercises.findIndex((item) => item.id === targetId);
        const [moved] = block.exercises.splice(from, 1);
        block.exercises.splice(to, 0, moved);
        save();
        render();
      });
      bindPointerReorder(cell, block);
      list.append(cell);
    });
  }

  const footer = document.createElement("div");
  footer.className = "footer";
  footer.append(
    action("Начать тренировку", "", () => startWorkout(block.id)),
    action("Добавить упражнение", "secondary", () => {
      const exercise = defaultExercise();
      block.exercises.push(exercise);
      save();
      navigate({ name: "exercise", blockId: block.id, exerciseId: exercise.id });
    }),
    action("Удалить тренировку", "danger", () => {
      if (!confirm("Удалить тренировку полностью?")) return;
      state.blocks = state.blocks.filter((item) => item.id !== block.id);
      save();
      navigate({ name: "home" });
    }),
  );

  screen.append(list, footer);
}

function bindPointerReorder(cell, block) {
  let holdTimer = null;
  let active = false;

  cell.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    holdTimer = window.setTimeout(() => {
      active = true;
      cell.dataset.pointerDragging = "true";
      cell.classList.add("dragging");
      cell.setPointerCapture(event.pointerId);
    }, 260);
  });

  cell.addEventListener("pointermove", (event) => {
    if (!active) return;
    event.preventDefault();
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell[data-exercise-id]");
    if (!target || target === cell) return;

    const from = block.exercises.findIndex((item) => item.id === cell.dataset.exerciseId);
    const to = block.exercises.findIndex((item) => item.id === target.dataset.exerciseId);
    if (from < 0 || to < 0 || from === to) return;

    const [moved] = block.exercises.splice(from, 1);
    block.exercises.splice(to, 0, moved);
    save();
    render();
  });

  function stop(event) {
    if (holdTimer) window.clearTimeout(holdTimer);
    if (active && cell.hasPointerCapture(event.pointerId)) {
      cell.releasePointerCapture(event.pointerId);
    }
    active = false;
    cell.classList.remove("dragging");
  }

  cell.addEventListener("pointerup", stop);
  cell.addEventListener("pointercancel", stop);
}

function metric(label, value, onChange, step = 1) {
  const row = document.createElement("div");
  row.className = "metric";

  const text = document.createElement("div");
  text.className = "metric-label";
  text.textContent = label;

  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "step-btn";
  minus.textContent = "−";
  minus.addEventListener("click", () => onChange(Math.max(0, Number(valueInput.value || 0) - step)));

  const valueInput = document.createElement("input");
  valueInput.className = "metric-value";
  valueInput.type = "number";
  valueInput.min = "0";
  valueInput.step = String(step);
  valueInput.value = value;
  valueInput.addEventListener("change", () => onChange(Math.max(0, Number(valueInput.value || 0))));

  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "step-btn";
  plus.textContent = "+";
  plus.addEventListener("click", () => onChange(Number(valueInput.value || 0) + step));

  row.append(text, minus, valueInput, plus);
  return row;
}

function renderExercise() {
  const block = findBlock(state.route.blockId);
  const exercise = findExercise(block, state.route.exerciseId);
  if (!block || !exercise) return navigate({ name: "block", blockId: state.route.blockId });

  clearScreen();
  screen.append(topbar(
    editableTitle(exercise.name, (name) => {
      exercise.name = name;
      save();
    }),
    () => navigate({ name: "block", blockId: block.id }),
  ));

  const list = document.createElement("div");
  list.className = "list";

  if (!exercise.sets.length) {
    list.append(makeEmpty("Добавьте подход"));
  } else {
    exercise.sets.forEach((set, index) => {
      const card = document.createElement("article");
      card.className = "set-card";
      const head = document.createElement("div");
      head.className = "set-head";
      head.innerHTML = `<span class="set-name">Подход ${index + 1}</span>`;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-inline";
      del.textContent = "Удалить";
      del.addEventListener("click", () => {
        exercise.sets = exercise.sets.filter((item) => item.id !== set.id);
        save();
        render();
      });
      head.append(del);

      const metrics = document.createElement("div");
      metrics.className = "metrics";
      metrics.append(
        metric("Повторений", set.reps, (next) => {
          set.reps = next;
          save();
          render();
        }),
        metric("Вес", set.weight, (next) => {
          set.weight = next;
          save();
          render();
        }, 2.5),
      );

      card.append(head, metrics);
      list.append(card);
    });
  }

  const footer = document.createElement("div");
  footer.className = "footer";
  footer.append(
    action("Добавить подход", "", () => {
      exercise.sets.push({ id: uid(), reps: 0, weight: 0 });
      save();
      render();
    }),
    action("Удалить упражнение", "danger", () => {
      if (!confirm("Удалить упражнение полностью?")) return;
      block.exercises = block.exercises.filter((item) => item.id !== exercise.id);
      save();
      navigate({ name: "block", blockId: block.id });
    }),
    action("Сохранить", "secondary", () => {
      save();
      navigate({ name: "block", blockId: block.id });
    }),
  );

  screen.append(list, footer);
}

function startWorkout(blockId) {
  const block = findBlock(blockId);
  if (!block || !block.exercises.length) return;
  const firstWithSets = block.exercises.findIndex((exercise) => exercise.sets.length > 0);
  if (firstWithSets < 0) return;
  state.workout = { blockId, exerciseIndex: firstWithSets, setIndex: 0 };
  navigate({ name: "workout" });
}

function currentWorkoutItems() {
  const block = findBlock(state.workout?.blockId);
  const exercise = block?.exercises[state.workout.exerciseIndex];
  const set = exercise?.sets[state.workout.setIndex];
  return { block, exercise, set };
}

function nextWorkoutStep() {
  const { block, exercise } = currentWorkoutItems();
  if (!block || !exercise) return navigate({ name: "finish" });

  if (state.workout.setIndex + 1 < exercise.sets.length) {
    state.workout.setIndex += 1;
    return render();
  }

  for (let index = state.workout.exerciseIndex + 1; index < block.exercises.length; index += 1) {
    if (block.exercises[index].sets.length > 0) {
      state.workout.exerciseIndex = index;
      state.workout.setIndex = 0;
      return render();
    }
  }

  navigate({ name: "finish" });
}

function renderWorkout() {
  const { exercise, set } = currentWorkoutItems();
  if (!exercise || !set) return navigate({ name: "finish" });

  clearScreen();
  screen.append(topbar(staticTitle(exercise.name), () => navigate({ name: "block", blockId: state.workout.blockId })));

  const panel = document.createElement("div");
  panel.className = "workout-panel";
  const card = document.createElement("article");
  card.className = "workout-card";
  const label = document.createElement("p");
  label.className = "approach-label";
  label.textContent = `${state.workout.setIndex + 1}-й подход`;
  const metrics = document.createElement("div");
  metrics.className = "metrics";
  metrics.append(
    metric("Повторений", set.reps, (next) => {
      set.reps = next;
      save();
      render();
    }),
    metric("Кг", set.weight, (next) => {
      set.weight = next;
      save();
      render();
    }, 2.5),
  );
  card.append(label, metrics);
  panel.append(card);

  const footer = document.createElement("div");
  footer.className = "footer";
  footer.append(action("Дальше", "", () => {
    save();
    nextWorkoutStep();
  }));

  screen.append(panel, footer);
}

function renderFinish() {
  clearScreen();
  screen.append(topbar(staticTitle("ФИНИШ")));
  const finish = document.createElement("div");
  finish.className = "finish";
  finish.innerHTML = "<h1>Тренировка окончена!</h1>";
  const footer = document.createElement("div");
  footer.className = "footer";
  footer.append(action("Главный экран", "", () => {
    state.workout = null;
    navigate({ name: "home" });
  }));
  screen.append(finish, footer);
}

function render() {
  if (state.route.name === "block") return renderBlock();
  if (state.route.name === "exercise") return renderExercise();
  if (state.route.name === "workout") return renderWorkout();
  if (state.route.name === "finish") return renderFinish();
  return renderHome();
}

render();
