type TaskStatus = "todo" | "in-progress" | "completed";
type TaskPriority = "low" | "medium" | "high";

interface Task {
  id: string;
  number: number;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  status: TaskStatus;
  createdAt: string;
}

interface TaskFormData {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
}

interface AlertOptions {
  title: string;
  html?: string;
  text?: string;
  icon?: "success" | "warning";
  showCancelButton?: boolean;
  showConfirmButton?: boolean;
  confirmButtonText?: string;
  cancelButtonText?: string;
  focusConfirm?: boolean;
  buttonsStyling?: boolean;
  width?: string;
  toast?: boolean;
  position?: "top-end" | "center";
  timer?: number;
  customClass?: {
    popup?: string;
    title?: string;
    htmlContainer?: string;
    validationMessage?: string;
    confirmButton?: string;
    cancelButton?: string;
  };
  didOpen?: () => void;
  preConfirm?: () => TaskFormData | false | undefined;
}

interface AlertResult<T = unknown> {
  isConfirmed: boolean;
  value?: T;
}

declare const Swal: {
  fire<T = unknown>(options: AlertOptions): Promise<AlertResult<T>>;
  getPopup(): HTMLElement | null;
  close(): void;
  clickConfirm(): void;
  showValidationMessage(message: string): void;
};

const storageKey = "kanban-tasks";

const taskListIds: Record<TaskStatus, string> = {
  todo: "tasks-todo",
  "in-progress": "tasks-in-progress",
  completed: "tasks-completed",
};

const countIds: Record<TaskStatus, string> = {
  todo: "todo-count",
  "in-progress": "progress-count",
  completed: "completed-count",
};

function loadTasks(): Task[] {
  const savedTasks = localStorage.getItem(storageKey);

  if (!savedTasks) {
    return [];
  }

  try {
    const savedList = JSON.parse(savedTasks) as Partial<Task>[];

    if (!Array.isArray(savedList)) {
      return [];
    }

    return savedList.map((savedTask, index) => {
      const priority: TaskPriority =
        savedTask.priority === "high" || savedTask.priority === "low"
          ? savedTask.priority
          : "medium";
      const status: TaskStatus =
        savedTask.status === "in-progress" || savedTask.status === "completed"
          ? savedTask.status
          : "todo";

      return {
        id: typeof savedTask.id === "string" ? savedTask.id : crypto.randomUUID(),
        number: typeof savedTask.number === "number" ? savedTask.number : index + 1,
        title: typeof savedTask.title === "string" ? savedTask.title : "",
        description: typeof savedTask.description === "string" ? savedTask.description : "",
        priority,
        dueDate: typeof savedTask.dueDate === "string" ? savedTask.dueDate : "",
        status,
        createdAt:
          typeof savedTask.createdAt === "string"
            ? savedTask.createdAt
            : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

let tasks = loadTasks();

function saveTasks(): void {
  localStorage.setItem(storageKey, JSON.stringify(tasks));
}

function escapeHtml(value: string | undefined | null): string {
  return (value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDueDate(value: string): string {
  if (!value) {
    return "";
  }

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getTodayDateValue(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getCreatedLabel(value: string): string {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return `${Math.floor(hours / 24)}d ago`;
}

function getPriorityBadge(priority: TaskPriority): string {
  if (priority === "high") {
    return '<span class="flex items-center gap-1.5 rounded-full bg-red-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-red-600"><span class="h-1.5 w-1.5 rounded-full bg-red-500"></span>High Priority</span>';
  }

  if (priority === "medium") {
    return '<span class="flex items-center gap-1.5 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700"><span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>Medium Priority</span>';
  }

  return '<span class="flex items-center gap-1.5 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-600"><span class="h-1.5 w-1.5 rounded-full bg-blue-500"></span>Low</span>';
}

function getStatusButtons(task: Task): string {
  const toDoButton = '<button class="rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600 transition-all hover:scale-105 hover:bg-slate-200" type="button" data-action="todo"><i class="fa-solid fa-arrow-rotate-left mr-1.5" aria-hidden="true"></i>To Do</button>';
  const startButton = '<button class="rounded-lg bg-amber-100 px-3 py-2 text-[11px] font-semibold text-amber-700 transition-all hover:scale-105 hover:bg-amber-200" type="button" data-action="progress"><i class="fa-solid fa-play mr-1.5" aria-hidden="true"></i>Start</button>';
  const completeButton = '<button class="rounded-lg bg-emerald-100 px-3 py-2 text-[11px] font-semibold text-emerald-700 transition-all hover:scale-105 hover:bg-emerald-200" type="button" data-action="complete"><i class="fa-solid fa-check mr-1.5" aria-hidden="true"></i>Complete</button>';

  if (task.status === "todo") return `${startButton}${completeButton}`;
  if (task.status === "in-progress") return `${toDoButton}${completeButton}`;
  return `${toDoButton}${startButton}`;
}

function createTaskCard(task: Task): string {
  const safeId = escapeHtml(task.id);
  const taskNumber = `#${String(task.number).padStart(3, "0")}`;
  const safeTitle = escapeHtml(task.title);
  const safeDescription = escapeHtml(task.description);
  const statusDot = task.status === "todo" ? "bg-slate-300" : task.status === "in-progress" ? "bg-amber-400" : "bg-emerald-500";
  const completedStyle = task.status === "completed" ? "opacity-75" : "";
  const titleStyle = task.status === "completed" ? "line-through text-slate-500" : "text-slate-800";
  const dueDate = formatDueDate(task.dueDate);
  const description = task.description
    ? `<p class="mb-4 line-clamp-2 text-sm leading-relaxed text-slate-500">${safeDescription}</p>`
    : "";
  const dueDateHtml = dueDate
    ? `<span class="flex items-center gap-1.5"><i class="fa-regular fa-calendar" aria-hidden="true"></i>${dueDate}</span>`
    : "";
  const doneBadge = task.status === "completed"
    ? '<span class="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-600"><i class="fa-solid fa-check" aria-hidden="true"></i>Done</span>'
    : "";

  return `
    <article class="group rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition-all duration-200 hover:border-slate-200 hover:shadow-md ${completedStyle}" data-task-id="${safeId}">
      <div class="mb-3 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="h-2 w-2 rounded-full ${statusDot}"></span>
          <span class="text-[10px] font-medium uppercase tracking-wider text-slate-400">${taskNumber}</span>
        </div>
        <div class="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button class="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-500" type="button" data-action="edit" title="Edit task" aria-label="Edit task"><i class="fa-solid fa-pen text-xs" aria-hidden="true"></i></button>
          <button class="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500" type="button" data-action="delete" title="Delete task" aria-label="Delete task"><i class="fa-solid fa-trash-can text-xs" aria-hidden="true"></i></button>
        </div>
      </div>
      <h3 class="mb-2 font-semibold leading-snug ${titleStyle}">${safeTitle}</h3>
      ${description}
      <div class="mb-4 flex flex-wrap items-center gap-2">${getPriorityBadge(task.priority)}${doneBadge}</div>
      <div class="mb-3 flex items-center gap-3 border-b border-slate-100 pb-3 text-xs text-slate-400">
        ${dueDateHtml}
        <span class="flex items-center gap-1.5"><i class="fa-regular fa-clock" aria-hidden="true"></i>${getCreatedLabel(task.createdAt)}</span>
      </div>
      <div class="flex flex-wrap gap-2">${getStatusButtons(task)}</div>
    </article>`;
}

function renderTasks(): void {
  const statuses: TaskStatus[] = ["todo", "in-progress", "completed"];

  for (const status of statuses) {
    const taskList = document.getElementById(taskListIds[status]);
    const countLabel = document.getElementById(countIds[status]);
    const tasksForStatus = tasks.filter((task) => task.status === status);

    if (!taskList || !countLabel) continue;

    countLabel.textContent = `${tasksForStatus.length} ${tasksForStatus.length === 1 ? "task" : "tasks"}`;

    if (tasksForStatus.length === 0) {
      taskList.innerHTML = `
        <div class="flex flex-col items-center justify-center py-12 text-slate-400">
          <i class="fa-regular fa-folder-open mb-3 text-4xl opacity-50" aria-hidden="true"></i>
          <p class="text-sm">No tasks yet</p>
          <p class="mt-1 text-xs">Click + to add one</p>
        </div>`;
      continue;
    }

    taskList.innerHTML = tasksForStatus.map(createTaskCard).join("");
  }
}

function showMessage(title: string): void {
  void Swal.fire({
    title,
    toast: true,
    position: "top-end",
    timer: 1800,
    showConfirmButton: false,
    customClass: { popup: "rounded-xl" },
  });
}

function openTaskForm(taskToEdit?: Task): void {
  const isEditing = Boolean(taskToEdit);
  const title = taskToEdit ? escapeHtml(taskToEdit.title) : "";
  const description = taskToEdit ? escapeHtml(taskToEdit.description) : "";
  const priority = taskToEdit?.priority ?? "medium";
  const dueDate = taskToEdit?.dueDate ?? "";

  void Swal.fire<TaskFormData>({
    title: "",
    html: `
      <div id="task-modal-content" class="text-left">
        <div class="flex items-center justify-between border-b border-slate-200 p-5">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-slate-800">${isEditing ? "Edit Task" : "Create New Task"}</h2>
          <button id="close-task-modal" class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600" type="button" aria-label="Close task form"><i class="fa-solid fa-xmark text-lg" aria-hidden="true"></i></button>
        </div>
        <form id="task-form" class="p-5" novalidate>
          <div class="mb-4">
            <label for="task-title-input" class="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><i class="fa-solid fa-heading text-slate-400" aria-hidden="true"></i>Task Title <span class="text-red-500">*</span></label>
            <input id="task-title-input" class="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" type="text" maxlength="100" autocomplete="off" aria-describedby="task-title-error" aria-invalid="false" placeholder="What needs to be done?" value="${title}" />
            <p id="task-title-error" class="mt-1 hidden text-xs text-red-500" role="alert"></p>
          </div>
          <div class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="task-priority-input" class="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><i class="fa-solid fa-flag text-slate-400" aria-hidden="true"></i>Priority</label>
              <select id="task-priority-input" class="w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500">
              <option value="low" ${priority === "low" ? "selected" : ""}>Low</option>
              <option value="medium" ${priority === "medium" ? "selected" : ""}>Medium</option>
              <option value="high" ${priority === "high" ? "selected" : ""}>High</option>
              </select>
            </div>
            <div>
              <label for="task-due-date-input" class="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><i class="fa-regular fa-calendar text-slate-400" aria-hidden="true"></i>Due Date</label>
              <input id="task-due-date-input" class="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" type="date" min="${getTodayDateValue()}" aria-describedby="task-due-date-error" aria-invalid="false" value="${dueDate}" />
              <p id="task-due-date-error" class="mt-1 hidden text-xs text-red-500" role="alert"></p>
            </div>
          </div>
          <div class="mb-5">
            <label for="task-description-input" class="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><i class="fa-solid fa-align-left text-slate-400" aria-hidden="true"></i>Description</label>
            <textarea id="task-description-input" class="w-full resize-none rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" rows="3" maxlength="500" placeholder="Add more details about this task...">${description}</textarea>
            <p class="mt-1 text-right text-xs text-slate-400"><span id="task-description-count">${description.length}</span>/500</p>
          </div>
          <div class="flex gap-3">
            <button id="cancel-task-modal" class="flex-1 rounded-lg bg-slate-100 px-4 py-2.5 font-medium text-slate-700 transition-colors hover:bg-slate-200" type="button">Cancel</button>
            <button id="submit-task-modal" class="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700" type="submit"><i class="fa-solid ${isEditing ? "fa-save" : "fa-plus"}" aria-hidden="true"></i>${isEditing ? "Save Changes" : "Add Task"}</button>
          </div>
        </form>
      </div>`,
    width: "32rem",
    showCancelButton: false,
    showConfirmButton: false,
    focusConfirm: false,
    buttonsStyling: false,
    customClass: {
      popup: "!max-h-[90vh] !w-full !max-w-lg !overflow-y-auto !rounded-2xl !bg-white !p-0 !text-left !shadow-xl",
      htmlContainer: "!m-0 !p-0 !text-left",
      validationMessage: "hidden",
    },
    didOpen: () => {
      const popup = Swal.getPopup();
      const titleInput = popup?.querySelector<HTMLInputElement>("#task-title-input");
      const titleError = popup?.querySelector<HTMLElement>("#task-title-error");
      const descriptionInput = popup?.querySelector<HTMLTextAreaElement>("#task-description-input");
      const countLabel = popup?.querySelector<HTMLElement>("#task-description-count");
      const dueDateInput = popup?.querySelector<HTMLInputElement>("#task-due-date-input");
      const dueDateError = popup?.querySelector<HTMLElement>("#task-due-date-error");
      const form = popup?.querySelector<HTMLFormElement>("#task-form");
      const closeButton = popup?.querySelector<HTMLButtonElement>("#close-task-modal");
      const cancelButton = popup?.querySelector<HTMLButtonElement>("#cancel-task-modal");

      titleInput?.focus();
      titleInput?.addEventListener("input", () => {
        titleError?.classList.add("hidden");
        titleInput.setAttribute("aria-invalid", "false");
      });
      dueDateInput?.addEventListener("input", () => {
        dueDateError?.classList.add("hidden");
        dueDateInput.setAttribute("aria-invalid", "false");
      });
      form?.addEventListener("submit", (event) => {
        event.preventDefault();
        Swal.clickConfirm();
      });
      closeButton?.addEventListener("click", () => Swal.close());
      cancelButton?.addEventListener("click", () => Swal.close());
      descriptionInput?.addEventListener("input", () => {
        if (countLabel && descriptionInput) {
          countLabel.textContent = String(descriptionInput.value.length);
        }
      });
    },
    preConfirm: () => {
      const popup = Swal.getPopup();
      const titleInput = popup?.querySelector<HTMLInputElement>("#task-title-input");
      const titleError = popup?.querySelector<HTMLElement>("#task-title-error");
      const priorityInput = popup?.querySelector<HTMLSelectElement>("#task-priority-input");
      const dueDateInput = popup?.querySelector<HTMLInputElement>("#task-due-date-input");
      const dueDateError = popup?.querySelector<HTMLElement>("#task-due-date-error");
      const descriptionInput = popup?.querySelector<HTMLTextAreaElement>("#task-description-input");
      const taskTitle = titleInput?.value.trim() ?? "";

      if (!taskTitle) {
        if (titleError) {
          titleError.textContent = "Task title is required";
          titleError.classList.remove("hidden");
        }
        titleInput?.setAttribute("aria-invalid", "true");
        titleInput?.focus();
        return false;
      }

      const taskDueDate = dueDateInput?.value ?? "";
      if (taskDueDate && taskDueDate < getTodayDateValue()) {
        if (dueDateError) {
          dueDateError.textContent = "Due date cannot be in the past";
          dueDateError.classList.remove("hidden");
        }
        dueDateInput?.setAttribute("aria-invalid", "true");
        dueDateInput?.focus();
        return false;
      }

      return {
        title: taskTitle,
        priority: (priorityInput?.value ?? "medium") as TaskPriority,
        dueDate: taskDueDate,
        description: descriptionInput?.value.trim() ?? "",
      };
    },
  }).then((result) => {
    if (!result.isConfirmed || !result.value) return;

    if (taskToEdit) {
      taskToEdit.title = result.value.title;
      taskToEdit.description = result.value.description;
      taskToEdit.priority = result.value.priority;
      taskToEdit.dueDate = result.value.dueDate;
      showMessage("Task updated successfully!");
    } else {
      tasks.push({
        id: crypto.randomUUID(),
        number: tasks.length ? Math.max(...tasks.map((item) => item.number)) + 1 : 1,
        ...result.value,
        status: "todo",
        createdAt: new Date().toISOString(),
      });
      showMessage("Task added successfully!");
    }

    saveTasks();
    renderTasks();
  });
}

function deleteTask(task: Task): void {
  void Swal.fire({
    title: "Delete this task?",
    text: `“${task.title}” will be removed from the board.`,
    icon: "warning",
    showCancelButton: true,
    buttonsStyling: false,
    confirmButtonText: "Delete Task",
    cancelButtonText: "Cancel",
    customClass: {
      popup: "rounded-2xl p-5",
      confirmButton: "rounded-lg bg-rose-600 px-5 py-2.5 font-medium text-white transition hover:bg-rose-700",
      cancelButton: "mr-3 rounded-lg bg-slate-100 px-5 py-2.5 font-medium text-slate-700 transition hover:bg-slate-200",
    },
  }).then((result) => {
    if (!result.isConfirmed) return;

    tasks = tasks.filter((item) => item.id !== task.id);
    saveTasks();
    renderTasks();
    showMessage("Task deleted");
  });
}

const addTaskButton = document.getElementById("add-task-btn");
const columnsContainer = document.getElementById("columns-container");

addTaskButton?.addEventListener("click", () => openTaskForm());

columnsContainer?.addEventListener("click", (event: MouseEvent) => {
  const clickedElement = event.target;
  if (!(clickedElement instanceof Element)) return;

  const button = clickedElement.closest<HTMLButtonElement>("button[data-action]");
  const card = button?.closest<HTMLElement>("[data-task-id]");
  const taskId = card?.dataset.taskId;
  const action = button?.dataset.action;

  if (!taskId || !action) return;

  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  if (action === "edit") {
    openTaskForm(task);
    return;
  }

  if (action === "delete") {
    deleteTask(task);
    return;
  }

  if (action === "todo" || action === "progress" || action === "complete") {
    task.status = action === "todo" ? "todo" : action === "progress" ? "in-progress" : "completed";
    saveTasks();
    renderTasks();
  }
});

renderTasks();
