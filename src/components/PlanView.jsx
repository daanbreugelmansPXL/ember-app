import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  LayoutList,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  TASK_SIZES,
  compareTasksForDisplay,
  diffDateDays,
  formatDurationLabel,
  formatShortDate,
  getTaskDuration,
  getTodayDateString,
  normalizePriority,
} from "../utils/schedule";

function renderDeadlineBadge(deadline, todayStr) {
  if (!deadline) return null;
  const days = diffDateDays(todayStr, deadline);
  let label = formatShortDate(deadline);
  let tone = "border-slate-700/80 bg-[#101622] text-slate-300";

  if (days < 0) {
    label = `Overdue ${Math.abs(days)}d`;
    tone = "border-red-500/45 bg-red-500/15 text-red-200";
  } else if (days === 0) {
    label = "Today";
    tone = "border-amber-500/50 bg-amber-500/15 text-amber-200";
  } else if (days === 1) {
    label = "Tomorrow";
    tone = "border-amber-500/35 bg-amber-500/10 text-amber-200";
  }

  return (
    <span
      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${tone}`}
    >
      {label}
    </span>
  );
}

function InlineStepForm({ parentTask, isBusy, onSubmit, onCancel }) {
  const [title, setTitle] = useState("");
  const [size, setSize] = useState(null);
  const [error, setError] = useState("");

  const handleSave = (event) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a step title.");
      return;
    }
    if (!size) {
      setError("Pick XS, S, M, or L.");
      return;
    }
    setError("");
    onSubmit(parentTask, { title: trimmed, size });
  };

  return (
    <form
      onSubmit={handleSave}
      className="mt-2 rounded-md border border-orange-500/30 bg-[#080b12] p-2.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          autoFocus
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError("");
          }}
          disabled={isBusy}
          placeholder={`Add step to "${parentTask.title}"...`}
          className="min-w-0 flex-1 rounded border border-slate-700/80 bg-[#0b1019] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-orange-500/70 focus:outline-none"
        />

        <div role="group" aria-label="Step size" className="flex items-center gap-1">
          {TASK_SIZES.map((sz) => {
            const active = size === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setSize(sz);
                  if (error) setError("");
                }}
                aria-pressed={active}
                className={`min-h-[30px] min-w-[30px] cursor-pointer rounded border px-1.5 text-[11px] font-bold transition-colors ${
                  active
                    ? "border-orange-500/65 bg-orange-500/20 text-orange-200"
                    : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="submit"
            disabled={isBusy}
            className="min-h-[30px] cursor-pointer rounded border border-orange-400/40 bg-orange-600 px-2.5 text-xs font-semibold text-slate-950 hover:bg-orange-500 disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="min-h-[30px] cursor-pointer rounded border border-slate-800 bg-[#101622] px-2 text-xs text-slate-400 hover:text-slate-200"
          >
            Cancel
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-1.5 text-[11px] font-medium text-amber-300">{error}</p>
      )}
    </form>
  );
}

export function PlanView({
  allTasks = [],
  activeTasks = [],
  completedTasks = [],
  subtaskMetrics,
  categories = [],
  timeZone,
  isLoading = false,
  busyTaskIds,
  onOpenQuickDrop,
  onToggleComplete,
  onAddSubtask,
  onOpenEdit,
  onDeleteTask,
}) {
  const [statusTab, setStatusTab] = useState("active");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [addingStepParentId, setAddingStepParentId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const todayStr = useMemo(() => getTodayDateString(timeZone), [timeZone]);

  const taskById = useMemo(
    () => new Map(allTasks.map((t) => [t.id, t])),
    [allTasks]
  );

  const subtasksByParent = useMemo(() => {
    const map = new Map();
    for (const task of allTasks) {
      if (!task?.parentId) continue;
      if (!map.has(task.parentId)) {
        map.set(task.parentId, []);
      }
      map.get(task.parentId).push(task);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (Boolean(a.completed) !== Boolean(b.completed)) {
          return a.completed ? 1 : -1;
        }
        return compareTasksForDisplay(a, b);
      });
    }
    return map;
  }, [allTasks]);

  const { activeProjects, standaloneTasks } = useMemo(() => {
    const matchesCategory = (task) =>
      selectedCategory === "ALL" || task.category === selectedCategory;

    const projects = [];
    const tasksList = [];

    for (const task of activeTasks) {
      if (!task || task.completed) continue;
      if (!task.parentId) {
        const metrics = subtaskMetrics?.get(task.id);
        const hasSubs = Boolean(metrics && metrics.total > 0);
        if (hasSubs) {
          if (matchesCategory(task)) {
            projects.push(task);
          }
        } else if (matchesCategory(task)) {
          tasksList.push(task);
        }
      } else {
        const parent = taskById.get(task.parentId);
        // Orphaned open subtask (parent missing or already completed)
        if ((!parent || parent.completed) && matchesCategory(task)) {
          tasksList.push(task);
        }
      }
    }

    projects.sort(compareTasksForDisplay);
    tasksList.sort(compareTasksForDisplay);
    return { activeProjects: projects, standaloneTasks: tasksList };
  }, [activeTasks, selectedCategory, subtaskMetrics, taskById]);

  const visibleCompletedTasks = useMemo(() => {
    return completedTasks
      .filter(
        (t) => selectedCategory === "ALL" || t.category === selectedCategory
      )
      .slice()
      .sort((a, b) => (b.completedAtMs ?? 0) - (a.completedAtMs ?? 0));
  }, [completedTasks, selectedCategory]);

  const toggleCollapse = (projectId) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  const handleInlineAddStep = async (parentTask, payload) => {
    await onAddSubtask(parentTask, payload);
    setAddingStepParentId(null);
    setCollapsedIds((prev) => {
      if (!prev.has(parentTask.id)) return prev;
      const next = new Set(prev);
      next.delete(parentTask.id);
      return next;
    });
  };

  const handleRowDeleteClick = (task) => {
    if (confirmDeleteId === task.id) {
      setConfirmDeleteId(null);
      onDeleteTask(task);
    } else {
      setConfirmDeleteId(task.id);
    }
  };

  const openActionableCount = useMemo(() => {
    let count = 0;
    for (const t of activeTasks) {
      if (!t || t.completed) continue;
      if (!t.parentId && (subtaskMetrics?.get(t.id)?.total ?? 0) > 0) continue;
      count += 1;
    }
    return count;
  }, [activeTasks, subtaskMetrics]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#0b1019]/95 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <LayoutList className="h-4 w-4 text-orange-400" />
          <h1 className="text-sm font-semibold text-slate-100">Plan</h1>
          <span className="rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
            {openActionableCount} open
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenQuickDrop}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-orange-400/40 bg-orange-600 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Quick-Drop</span>
        </button>
      </header>

      {/* Filters: Active/Completed + Single-row Categories */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-slate-800/80 bg-[#0b1019]/80 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Task status filter"
          className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-slate-800 bg-[#080b12] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusTab === "active"}
            onClick={() => setStatusTab("active")}
            className={`min-h-[30px] cursor-pointer rounded px-2.5 text-xs font-semibold transition-colors ${
              statusTab === "active"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Active
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusTab === "completed"}
            onClick={() => setStatusTab("completed")}
            className={`min-h-[30px] cursor-pointer rounded px-2.5 text-xs font-semibold transition-colors ${
              statusTab === "completed"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Completed ({completedTasks.length})
          </button>
        </div>

        <div
          role="group"
          aria-label="Category filter"
          className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto"
        >
          {["ALL", ...categories].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className={`min-h-[28px] shrink-0 cursor-pointer rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-orange-500/60 bg-orange-500/20 text-orange-200"
                    : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                {cat === "ALL" ? "All" : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-lg border border-slate-800/80 bg-[#0b1019]/90 py-12 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
        </div>
      ) : statusTab === "active" ? (
        <div className="space-y-4">
          {/* Projects */}
          {activeProjects.length > 0 && (
            <section aria-label="Projects" className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Projects ({activeProjects.length})
                </h2>
              </div>

              {activeProjects.map((project) => {
                const metrics = subtaskMetrics?.get(project.id) || {
                  total: 0,
                  done: 0,
                  open: 0,
                  remainingMinutes: 0,
                };
                const steps = subtasksByParent.get(project.id) || [];
                const isCollapsed = collapsedIds.has(project.id);
                const progressPct =
                  metrics.total > 0
                    ? Math.round((metrics.done / metrics.total) * 100)
                    : 0;
                const isBusy = busyTaskIds?.has(project.id);
                const isHigh = normalizePriority(project.priority) === "high";
                const allStepsDone = metrics.total > 0 && metrics.open === 0;

                return (
                  <div
                    key={project.id}
                    className="rounded-lg border border-slate-800/90 bg-[#0b1019]/90 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCollapse(project.id)}
                          aria-expanded={!isCollapsed}
                          aria-label={
                            isCollapsed
                              ? `Expand ${project.title}`
                              : `Collapse ${project.title}`
                          }
                          className="mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>

                        <input
                          type="checkbox"
                          checked={Boolean(project.completed)}
                          disabled={isBusy}
                          onChange={() => onToggleComplete(project)}
                          aria-label={`Complete project ${project.title}`}
                          className="ember-checkbox mt-0.5"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <FolderKanban className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                            <span className="truncate text-sm font-semibold text-slate-100">
                              {project.title}
                            </span>
                            {isHigh && (
                              <span className="rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-200">
                                High
                              </span>
                            )}
                            {renderDeadlineBadge(project.deadline, todayStr)}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span className="font-medium tabular-nums text-slate-300">
                              {metrics.done}/{metrics.total} steps
                            </span>
                            <span className="tabular-nums">
                              ·{" "}
                              {metrics.remainingMinutes > 0
                                ? `${formatDurationLabel(metrics.remainingMinutes)} left`
                                : "All steps done"}
                            </span>
                            {project.category && (
                              <span className="rounded border border-slate-800 bg-[#101622] px-1.5 py-0.5 text-[10px] text-slate-400">
                                {project.category}
                              </span>
                            )}
                          </div>

                          {/* Slim progress bar */}
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                            <div
                              className={`h-full rounded-full transition-all ${
                                allStepsDone
                                  ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                                  : "bg-gradient-to-r from-orange-500 to-amber-400"
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Project actions */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setAddingStepParentId((prev) =>
                              prev === project.id ? null : project.id
                            )
                          }
                          aria-label={`Add step to ${project.title}`}
                          title="Add step"
                          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-slate-800 bg-[#101622] px-2 text-[11px] font-medium text-slate-300 hover:border-orange-500/45 hover:text-orange-200"
                        >
                          <Plus className="h-3 w-3" />
                          <span className="hidden sm:inline">Step</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onOpenEdit(project)}
                          aria-label={`Edit ${project.title}`}
                          title="Edit project"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRowDeleteClick(project)}
                          aria-label={`Delete ${project.title}`}
                          title={
                            confirmDeleteId === project.id
                              ? "Click again to confirm delete"
                              : "Delete project"
                          }
                          className={`inline-flex h-7 cursor-pointer items-center justify-center rounded border px-1.5 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                            confirmDeleteId === project.id
                              ? "border-red-500/60 bg-red-600/20 text-red-200"
                              : "border-slate-800 bg-[#101622] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                          {confirmDeleteId === project.id && (
                            <span className="ml-1">Confirm</span>
                          )}
                        </button>
                      </div>
                    </div>

                    {allStepsDone && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/35 bg-emerald-950/25 px-3 py-2">
                        <span className="text-xs font-medium text-emerald-200">
                          All steps completed
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onToggleComplete(project)}
                          className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded border border-emerald-400/50 bg-emerald-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Finish Project</span>
                        </button>
                      </div>
                    )}

                    {addingStepParentId === project.id && (
                      <InlineStepForm
                        parentTask={project}
                        isBusy={isBusy}
                        onSubmit={handleInlineAddStep}
                        onCancel={() => setAddingStepParentId(null)}
                      />
                    )}

                    {!isCollapsed && steps.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-slate-800/70 pt-2.5 pl-2 sm:pl-7">
                        {steps.map((step) => {
                          const stepBusy = busyTaskIds?.has(step.id);
                          return (
                            <li
                              key={step.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-slate-800/75 bg-[#090d15] px-2.5 py-2"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={Boolean(step.completed)}
                                  disabled={stepBusy}
                                  onChange={() => onToggleComplete(step)}
                                  aria-label={`Complete ${step.title}`}
                                  className="ember-checkbox"
                                />
                                <span
                                  className={`truncate text-xs ${
                                    step.completed
                                      ? "text-slate-500 line-through"
                                      : "text-slate-200"
                                  }`}
                                >
                                  {step.title}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <span className="rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-300">
                                  {formatDurationLabel(getTaskDuration(step))}
                                </span>
                                <button
                                  type="button"
                                  disabled={stepBusy}
                                  onClick={() => onOpenEdit(step, project)}
                                  aria-label={`Edit ${step.title}`}
                                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={stepBusy}
                                  onClick={() => handleRowDeleteClick(step)}
                                  aria-label={`Delete ${step.title}`}
                                  className={`inline-flex h-6 cursor-pointer items-center justify-center rounded px-1 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                                    confirmDeleteId === step.id
                                      ? "bg-red-600/25 text-red-200"
                                      : "text-slate-400 hover:bg-slate-800 hover:text-red-300"
                                  }`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                  {confirmDeleteId === step.id && (
                                    <span className="ml-0.5">?</span>
                                  )}
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {/* Standalone Tasks */}
          <section
            aria-label="Tasks"
            className="rounded-lg border border-slate-800/90 bg-[#0b1019]/90 p-3.5 sm:p-4"
          >
            <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tasks ({standaloneTasks.length})
            </h2>

            {standaloneTasks.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                {activeProjects.length === 0
                  ? "No active tasks in this view. Tap Quick-Drop (+) to add one."
                  : "No standalone tasks in this category."}
              </p>
            ) : (
              <ul className="space-y-2">
                {standaloneTasks.map((task) => {
                  const isBusy = busyTaskIds?.has(task.id);
                  const isHigh = normalizePriority(task.priority) === "high";
                  return (
                    <li
                      key={task.id}
                      className="rounded-md border border-slate-800/85 bg-[#090d15] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={Boolean(task.completed)}
                            disabled={isBusy}
                            onChange={() => onToggleComplete(task)}
                            aria-label={`Complete ${task.title}`}
                            className="ember-checkbox"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm text-slate-100">
                                {task.title}
                              </span>
                              {isHigh && (
                                <span className="rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-200">
                                  High
                                </span>
                              )}
                              {renderDeadlineBadge(task.deadline, todayStr)}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {task.category && (
                            <span className="hidden rounded border border-slate-800 bg-[#101622] px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline">
                              {task.category}
                            </span>
                          )}
                          <span className="rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-300">
                            {formatDurationLabel(getTaskDuration(task))}
                          </span>
                          {!task.parentId && (
                            <button
                              type="button"
                              onClick={() =>
                                setAddingStepParentId((prev) =>
                                  prev === task.id ? null : task.id
                                )
                              }
                              aria-label={`Add step to ${task.title}`}
                              title="Break into project steps"
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-800 bg-[#101622] text-slate-400 hover:border-orange-500/45 hover:text-orange-200"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onOpenEdit(task)}
                            aria-label={`Edit ${task.title}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRowDeleteClick(task)}
                            aria-label={`Delete ${task.title}`}
                            className={`inline-flex h-7 cursor-pointer items-center justify-center rounded border px-1.5 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                              confirmDeleteId === task.id
                                ? "border-red-500/60 bg-red-600/20 text-red-200"
                                : "border-slate-800 bg-[#101622] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                            }`}
                          >
                            <Trash2 className="h-3 w-3" />
                            {confirmDeleteId === task.id && (
                              <span className="ml-1">Confirm</span>
                            )}
                          </button>
                        </div>
                      </div>

                      {addingStepParentId === task.id && (
                        <InlineStepForm
                          parentTask={task}
                          isBusy={isBusy}
                          onSubmit={handleInlineAddStep}
                          onCancel={() => setAddingStepParentId(null)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : (
        /* Completed (last 30 days) */
        <section
          aria-label="Completed tasks"
          className="rounded-lg border border-slate-800/90 bg-[#0b1019]/90 p-3.5 sm:p-4"
        >
          <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Completed · Last 30 days ({visibleCompletedTasks.length})
          </h2>

          {visibleCompletedTasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No completed tasks in this category over the last 30 days.
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleCompletedTasks.map((task) => {
                const isBusy = busyTaskIds?.has(task.id);
                const parent = task.parentId
                  ? taskById.get(task.parentId) || null
                  : null;
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-800/75 bg-[#090d15] px-3 py-2"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(task.completed)}
                        disabled={isBusy}
                        onChange={() => onToggleComplete(task)}
                        aria-label={`Reopen ${task.title}`}
                        className="ember-checkbox"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs text-slate-400 line-through">
                          {task.title}
                        </span>
                        {parent && (
                          <span className="block truncate text-[10px] text-slate-500">
                            {parent.title}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {task.category && (
                        <span className="hidden rounded border border-slate-800 bg-[#101622] px-1.5 py-0.5 text-[10px] text-slate-500 sm:inline">
                          {task.category}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onOpenEdit(task, parent)}
                        aria-label={`Edit ${task.title}`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRowDeleteClick(task)}
                        aria-label={`Delete ${task.title}`}
                        className={`inline-flex h-7 cursor-pointer items-center justify-center rounded border px-1.5 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                          confirmDeleteId === task.id
                            ? "border-red-500/60 bg-red-600/20 text-red-200"
                            : "border-slate-800 bg-[#101622] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                        }`}
                      >
                        <Trash2 className="h-3 w-3" />
                        {confirmDeleteId === task.id && (
                          <span className="ml-1">Confirm</span>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
