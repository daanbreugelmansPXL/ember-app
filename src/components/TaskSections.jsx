import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flag,
  Layers,
  ListPlus,
  Loader2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import {
  buildSubtaskMetrics,
  compareTasksForDisplay,
  diffDateDays,
  formatDurationLabel,
  formatShortDate,
  getTaskDuration,
  getTodayDateString,
  groupTasksWithSubtasks,
} from "../utils/schedule";
import { DEFAULT_USER_SETTINGS } from "../services/userSettings";

const PRIORITY_BADGE = {
  high: "border-red-500/35 bg-red-950/30 text-red-300",
  low: "border-slate-700/80 bg-slate-900/70 text-slate-400",
};

function TaskItemRow({
  task,
  isSubtask,
  todayStr,
  isBusy,
  confirmDeleteId,
  subtaskProgress,
  hasRenderedSubtasks,
  isSubtasksCollapsed,
  onToggleSubtasksCollapse,
  onToggleComplete,
  onOpenAddSubtask,
  onOpenEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}) {
  const isDeletingConfirm = confirmDeleteId === task.id;
  const checkboxId = `ember-task-cb-${task.id}`;
  const durationMin = getTaskDuration(task);

  const waitingDays =
    !task.completed && !task.deadline && task.createdAtMs > 0
      ? Math.max(0, Math.floor((Date.now() - task.createdAtMs) / 86400000))
      : 0;
  const isOverdue = Boolean(
    !task.completed && task.deadline && task.deadline < todayStr
  );
  const daysUntil = task.deadline
    ? diffDateDays(todayStr, task.deadline)
    : null;

  const showNotes =
    Boolean(task.notes) && (!hasRenderedSubtasks || !isSubtasksCollapsed);

  return (
    <div
      className={`flex flex-col gap-2 rounded-md border transition-colors sm:flex-row sm:items-start sm:justify-between sm:gap-3 ${
        isSubtask
          ? "border-transparent px-2.5 py-2 hover:bg-slate-800/40"
          : "border-slate-800/90 bg-[#0d121c]/90 px-3.5 py-3 hover:border-amber-500/30 sm:px-4"
      } ${isSubtask && task.completed ? "opacity-65" : ""}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {!isSubtask && hasRenderedSubtasks && (
          <button
            type="button"
            onClick={() => onToggleSubtasksCollapse(task.id)}
            aria-expanded={!isSubtasksCollapsed}
            aria-label={
              isSubtasksCollapsed ? "Expand subtasks" : "Collapse subtasks"
            }
            className="mt-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            {isSubtasksCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        <div className={`flex items-center ${isSubtask ? "h-5" : "h-6"}`}>
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
          ) : (
            <input
              id={checkboxId}
              type="checkbox"
              className={`ember-checkbox ${isSubtask ? "text-[13px]" : ""}`}
              checked={task.completed}
              disabled={isBusy}
              onChange={() => onToggleComplete(task)}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={checkboxId}
              className={`cursor-pointer font-medium leading-snug ${
                isSubtask ? "text-[13px]" : "text-sm"
              } ${
                task.completed
                  ? "text-slate-500 line-through"
                  : "text-slate-100"
              }`}
            >
              {task.title}
            </label>

            <span className="inline-flex items-center rounded border border-slate-700/70 bg-[#121826] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-300/90">
              {!isSubtask && subtaskProgress && subtaskProgress.total > 0
                ? subtaskProgress.remainingMinutes > 0
                  ? `${formatDurationLabel(subtaskProgress.remainingMinutes)} left`
                  : "0m"
                : `${task.size} · ${formatDurationLabel(durationMin)}`}
            </span>

            {task.priority !== "normal" && PRIORITY_BADGE[task.priority] && (
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                  PRIORITY_BADGE[task.priority]
                }`}
              >
                {task.priority}
              </span>
            )}

            {task.deadline && (
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                  isOverdue
                    ? "border-red-500/50 bg-red-950/50 text-red-200"
                    : "border-red-500/30 bg-red-950/35 text-red-200/90"
                }`}
              >
                <Flag className="h-2.5 w-2.5 text-red-400" />
                <span>
                  {isOverdue
                    ? `Overdue (${formatShortDate(task.deadline)})`
                    : daysUntil === 0
                      ? "Today"
                      : formatShortDate(task.deadline)}
                </span>
              </span>
            )}

            {subtaskProgress && (
              <span className="text-[11px] tabular-nums text-slate-400">
                {subtaskProgress.done}/{subtaskProgress.total}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
            {task.category && <span>{task.category}</span>}
            {waitingDays >= 2 && (
              <>
                {task.category && <span aria-hidden="true">·</span>}
                <span className="text-slate-500">Waiting {waitingDays}d</span>
              </>
            )}
          </div>

          {showNotes && (
            <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-slate-400/80">
              {task.notes}
            </p>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex shrink-0 items-center justify-end gap-1 pl-7 sm:pl-0">
        {!task.completed && !isSubtask && (
          <button
            type="button"
            onClick={() => onOpenAddSubtask(task)}
            disabled={isBusy}
            title="Add subtask"
            aria-label={`Add subtask to ${task.title}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-transparent text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800/80 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <ListPlus className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenEdit(task)}
          disabled={isBusy}
          title="Edit task"
          aria-label={`Edit ${task.title}`}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-transparent text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>

        {isDeletingConfirm ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onConfirmDelete(task)}
              disabled={isBusy}
              className="inline-flex h-8 cursor-pointer items-center rounded border border-red-500/50 bg-red-600/25 px-2 text-[11px] font-semibold text-red-200 hover:bg-red-600/40"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={isBusy}
              aria-label="Cancel delete"
              className="inline-flex h-8 w-7 cursor-pointer items-center justify-center rounded border border-slate-700 text-slate-400 hover:text-slate-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onRequestDelete(task.id)}
            disabled={isBusy}
            title="Delete task"
            aria-label={`Delete ${task.title}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-transparent text-slate-500 transition-colors hover:border-red-500/30 hover:bg-red-950/30 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export function TaskSections({
  allTasks,
  activeTasks,
  completedTodayTasks,
  actionableActiveTasks,
  actionableCompletedTodayTasks,
  subtaskMetrics: externalSubtaskMetrics,
  categories = DEFAULT_USER_SETTINGS.categories,
  questLogTab,
  onSelectQuestLogTab,
  selectedCategory,
  onSelectCategory,
  isLoading,
  busyTaskIds,
  collapsedParentIds,
  onToggleSubtasksCollapse,
  isCompletedPulsing,
  onOpenAddSubtask,
  onOpenEdit,
  onToggleComplete,
  onDeleteTask,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const todayStr = useMemo(() => getTodayDateString(), []);

  const taskById = useMemo(
    () => new Map(allTasks.map((t) => [t.id, t])),
    [allTasks]
  );

  const subtaskCountByParent = useMemo(() => {
    if (externalSubtaskMetrics) return externalSubtaskMetrics;
    return buildSubtaskMetrics(allTasks);
  }, [allTasks, externalSubtaskMetrics]);

  const { deadlineAndProjectRoots, backlogTasks } = useMemo(() => {
    const openRootIds = new Set(
      activeTasks
        .filter((t) => {
          if (t.parentId) return false;
          return selectedCategory === "ALL" || t.category === selectedCategory;
        })
        .map((t) => t.id)
    );

    const visibleItems = allTasks.filter((t) => {
      if (!t.parentId) {
        return !t.completed && openRootIds.has(t.id);
      }
      const parent = taskById.get(t.parentId);
      if (parent && !parent.completed) {
        if (selectedCategory === "ALL") return true;
        return (
          openRootIds.has(parent.id) ||
          (!t.completed && t.category === selectedCategory)
        );
      }
      return (
        !t.completed &&
        (selectedCategory === "ALL" || t.category === selectedCategory)
      );
    });

    const grouped = groupTasksWithSubtasks(visibleItems);
    const deadlinesOrProjects = [];
    const flexible = [];

    for (const root of grouped) {
      const hasDeadline = Boolean(root.deadline);
      const hasSubtasks =
        root.subtasks.length > 0 ||
        (subtaskCountByParent.get(root.id)?.total ?? 0) > 0;
      if (hasDeadline || hasSubtasks) {
        deadlinesOrProjects.push(root);
      } else {
        flexible.push(root);
      }
    }

    deadlinesOrProjects.sort(compareTasksForDisplay);
    flexible.sort(compareTasksForDisplay);

    return {
      deadlineAndProjectRoots: deadlinesOrProjects,
      backlogTasks: flexible,
    };
  }, [activeTasks, allTasks, selectedCategory, subtaskCountByParent, taskById]);

  const groupedCompletedTasks = useMemo(() => {
    const list =
      selectedCategory === "ALL"
        ? completedTodayTasks
        : completedTodayTasks.filter((t) => t.category === selectedCategory);
    return groupTasksWithSubtasks(list);
  }, [completedTodayTasks, selectedCategory]);

  const handleConfirmDelete = (task) => {
    setConfirmDeleteId(null);
    onDeleteTask(task);
  };

  const countActive = actionableActiveTasks ?? activeTasks;
  const countCompletedToday =
    actionableCompletedTodayTasks ?? completedTodayTasks;
  const categoryCountSource =
    questLogTab === "completed" ? countCompletedToday : countActive;

  const renderTaskTree = (roots) => (
    <ul className="space-y-2.5">
      {roots.map((task) => {
        const subtaskProgress = subtaskCountByParent.get(task.id) || null;
        const hasRenderedSubtasks = task.subtasks.length > 0;
        const isSubtasksCollapsed = collapsedParentIds.has(task.id);

        return (
          <li key={task.id} className="space-y-1">
            <TaskItemRow
              task={task}
              isSubtask={false}
              todayStr={todayStr}
              isBusy={busyTaskIds.has(task.id)}
              confirmDeleteId={confirmDeleteId}
              subtaskProgress={subtaskProgress}
              hasRenderedSubtasks={hasRenderedSubtasks}
              isSubtasksCollapsed={isSubtasksCollapsed}
              onToggleSubtasksCollapse={onToggleSubtasksCollapse}
              onToggleComplete={onToggleComplete}
              onOpenAddSubtask={onOpenAddSubtask}
              onOpenEdit={onOpenEdit}
              onRequestDelete={(id) => setConfirmDeleteId(id)}
              onCancelDelete={() => setConfirmDeleteId(null)}
              onConfirmDelete={handleConfirmDelete}
            />

            {hasRenderedSubtasks && !isSubtasksCollapsed && (
              <ul
                aria-label={`Subtasks of ${task.title}`}
                className="ml-[24px] mr-1 space-y-1 border-l border-amber-500/20 pl-3.5"
              >
                {task.subtasks.map((subtask) => (
                  <li key={subtask.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-3.5 top-[20px] h-px w-3 bg-amber-500/20"
                    />
                    <TaskItemRow
                      task={subtask}
                      isSubtask={true}
                      todayStr={todayStr}
                      isBusy={busyTaskIds.has(subtask.id)}
                      confirmDeleteId={confirmDeleteId}
                      subtaskProgress={null}
                      hasRenderedSubtasks={false}
                      isSubtasksCollapsed={false}
                      onToggleSubtasksCollapse={onToggleSubtasksCollapse}
                      onToggleComplete={onToggleComplete}
                      onOpenAddSubtask={onOpenAddSubtask}
                      onOpenEdit={onOpenEdit}
                      onRequestDelete={(id) => setConfirmDeleteId(id)}
                      onCancelDelete={() => setConfirmDeleteId(null)}
                      onConfirmDelete={handleConfirmDelete}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-5">
      {/* Quest Log Header: Active / Done + Scrollable Category Row */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
            Quest Log
          </h1>

          <div
            role="tablist"
            aria-label="Quest Log tabs"
            className="grid grid-cols-2 gap-1 rounded-md border border-slate-800 bg-[#0b0f18] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={questLogTab === "active"}
              onClick={() => onSelectQuestLogTab("active")}
              className={`min-h-[32px] cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                questLogTab === "active"
                  ? "bg-orange-500/20 text-orange-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Active ({countActive.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={questLogTab === "completed"}
              onClick={() => onSelectQuestLogTab("completed")}
              className={`min-h-[32px] cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                questLogTab === "completed"
                  ? "bg-orange-500/20 text-orange-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Done{" "}
              <span
                className={`inline-block rounded px-1 tabular-nums ${
                  isCompletedPulsing
                    ? "ember-badge-pulse bg-orange-500/35 text-orange-200"
                    : ""
                }`}
              >
                {countCompletedToday.length}
              </span>
            </button>
          </div>
        </div>

        {/* Single-row horizontally scrollable category pills */}
        <div className="relative">
          <div
            role="group"
            aria-label="Filter by category"
            className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap pr-8"
          >
            <button
              type="button"
              onClick={() => onSelectCategory("ALL")}
              aria-pressed={selectedCategory === "ALL"}
              className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedCategory === "ALL"
                  ? "border-orange-500/50 bg-orange-500/15 text-orange-200"
                  : "border-slate-800 bg-[#0d121d] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <span>All</span>
              <span className="text-[11px] opacity-75">
                {categoryCountSource.length}
              </span>
            </button>

            {categories.map((category) => {
              const count = categoryCountSource.filter(
                (t) => t.category === category
              ).length;
              const isActive = selectedCategory === category;

              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-orange-500/50 bg-orange-500/15 text-orange-200"
                      : "border-slate-800 bg-[#0d121d] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <span>{category}</span>
                  <span className="text-[11px] opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#07090e] to-transparent"
          />
        </div>
      </div>

      {/* Loading skeleton */}
      {isLoading && allTasks.length === 0 && (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading tasks">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-16 animate-pulse rounded-md border border-slate-800/70 bg-[#0d111a]"
            />
          ))}
        </div>
      )}

      {/* ACTIVE QUEST LOG SECTIONS */}
      {questLogTab === "active" && !isLoading && (
        <>
          <section aria-labelledby="deadlines-projects-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-orange-400" />
                <h2
                  id="deadlines-projects-heading"
                  className="text-sm font-semibold tracking-tight text-slate-100"
                >
                  Upcoming Deadlines &amp; Projects
                </h2>
                <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-400">
                  {deadlineAndProjectRoots.length}
                </span>
              </div>
              {selectedCategory !== "ALL" && (
                <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                  {selectedCategory}
                </span>
              )}
            </div>

            {deadlineAndProjectRoots.length === 0 ? (
              <div className="rounded-md border border-slate-800/80 bg-[#0b0f18]/70 px-4 py-6 text-center text-xs text-slate-500">
                No tasks with hard deadlines or subtasks
                {selectedCategory !== "ALL" ? ` in ${selectedCategory}` : ""}.
              </div>
            ) : (
              renderTaskTree(deadlineAndProjectRoots)
            )}
          </section>

          <section aria-labelledby="backlog-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-amber-400/80" />
                <h2
                  id="backlog-heading"
                  className="text-sm font-semibold tracking-tight text-slate-100"
                >
                  Backlog / Flexible Tasks
                </h2>
                <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-400">
                  {backlogTasks.length}
                </span>
              </div>
            </div>

            {backlogTasks.length === 0 ? (
              <div className="rounded-md border border-slate-800/80 bg-[#0b0f18]/70 px-4 py-6 text-center text-xs text-slate-500">
                No flexible backlog tasks
                {selectedCategory !== "ALL" ? ` in ${selectedCategory}` : ""}.
              </div>
            ) : (
              renderTaskTree(backlogTasks)
            )}
          </section>
        </>
      )}

      {/* COMPLETED TODAY VIEW */}
      {questLogTab === "completed" && !isLoading && (
        <section aria-labelledby="completed-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div>
              <h2
                id="completed-heading"
                className="text-base font-semibold tracking-tight text-slate-100"
              >
                Completed Today
              </h2>
              <p className="text-xs text-slate-400">
                Finished today · Auto-cleans safely after 48 hours
              </p>
            </div>
            {selectedCategory !== "ALL" && (
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                {selectedCategory}
              </span>
            )}
          </div>

          {groupedCompletedTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800/80 bg-[#0b0f18]/80 px-6 py-10 text-center">
              <CheckCircle2
                className="mb-2.5 h-7 w-7 text-orange-400/70"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-slate-200">
                No tasks completed today.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tasks you check off today will appear here.
              </p>
            </div>
          ) : (
            renderTaskTree(groupedCompletedTasks)
          )}
        </section>
      )}
    </div>
  );
}
