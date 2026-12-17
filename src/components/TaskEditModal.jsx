import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Trash2, X } from "lucide-react";
import {
  PRIORITY_LABELS,
  SIZE_DURATIONS,
  TASK_PRIORITIES,
  TASK_SIZES,
  addDaysToDateString,
  formatDurationLabel,
  formatShortDate,
  getTodayDateString,
  normalizePriority,
} from "../utils/schedule";
import { resolveDeadlinePreset } from "../utils/quickDrop";

export function TaskEditModal({
  task,
  parentTask = null,
  hasSubtasks = false,
  remainingSubtaskMinutes = null,
  categories = [],
  timeZone,
  isSaving = false,
  onClose,
  onSave,
  onDelete,
}) {
  const titleInputRef = useRef(null);

  const availableCategories = useMemo(() => {
    const base = Array.isArray(categories) ? categories : [];
    const currentCat = task?.category;
    if (currentCat && !base.includes(currentCat)) {
      return [...base, currentCat];
    }
    return base;
  }, [categories, task?.category]);

  const [title, setTitle] = useState(() => task?.title || "");
  const [size, setSize] = useState(() => {
    if (task?.size && TASK_SIZES.includes(task.size)) {
      return task.size;
    }
    return task?.size === "XL" ? "L" : "M";
  });
  const [priority, setPriority] = useState(() =>
    normalizePriority(task?.priority)
  );
  const [category, setCategory] = useState(
    () => task?.category || availableCategories[0] || ""
  );
  const [deadline, setDeadline] = useState(() => task?.deadline || null);
  const [notes, setNotes] = useState(() => task?.notes || "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    titleInputRef.current?.focus();
  }, []);

  const todayStr = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const tomorrowStr = useMemo(
    () => addDaysToDateString(todayStr, 1),
    [todayStr]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError("Please enter a title.");
      titleInputRef.current?.focus();
      return;
    }

    setValidationError("");
    onSave(task, {
      title: trimmed.slice(0, 300),
      size,
      priority,
      category,
      deadline: deadline || null,
      notes: notes.trim().slice(0, 5000),
    });
  };

  const modalTitle = hasSubtasks
    ? "Edit Project"
    : parentTask
      ? "Edit Step"
      : "Edit Task";

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-edit-title"
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1019] shadow-2xl shadow-black/85"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id="task-edit-title"
              className="text-sm font-semibold text-slate-100"
            >
              {modalTitle}
            </h2>
            {parentTask && (
              <p className="truncate text-[11px] text-slate-400">
                Project: {parentTask.title}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close edit dialog"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-5"
        >
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label
                htmlFor="edit-task-title"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Title
              </label>
              <input
                id="edit-task-title"
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (validationError) setValidationError("");
                }}
                disabled={isSaving}
                className="w-full rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-2 text-sm text-slate-100 focus:border-orange-500/70 focus:outline-none"
              />
            </div>

            {/* Size */}
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Size
                </span>
                {hasSubtasks && typeof remainingSubtaskMinutes === "number" && (
                  <span className="text-[11px] text-amber-300/85">
                    {formatDurationLabel(remainingSubtaskMinutes)} remaining in steps
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TASK_SIZES.map((sz) => {
                  const active = size === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      aria-pressed={active}
                      className={`flex min-h-[38px] cursor-pointer flex-col items-center justify-center rounded-md border px-2 py-1 transition-colors ${
                        active
                          ? "border-orange-500/65 bg-orange-500/20 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      <span className="text-xs font-bold leading-tight">{sz}</span>
                      <span className="text-[10px] leading-tight opacity-75">
                        {formatDurationLabel(SIZE_DURATIONS[sz])}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Priority */}
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Priority
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {TASK_PRIORITIES.map((prio) => {
                  const active = priority === prio;
                  return (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => setPriority(prio)}
                      aria-pressed={active}
                      className={`min-h-[34px] cursor-pointer rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? prio === "high"
                            ? "border-red-500/55 bg-red-500/15 text-red-200"
                            : "border-orange-500/55 bg-orange-500/15 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {PRIORITY_LABELS[prio]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category */}
            {availableCategories.length > 0 && (
              <div>
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Category
                </span>
                <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                  {availableCategories.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        aria-pressed={active}
                        className={`min-h-[32px] shrink-0 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors ${
                          active
                            ? "border-orange-500/60 bg-orange-500/20 text-orange-200"
                            : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Deadline */}
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Deadline
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "none", label: "None" },
                  { id: "today", label: "Today" },
                  { id: "tomorrow", label: "Tomorrow" },
                ].map((chip) => {
                  const target = resolveDeadlinePreset(chip.id, todayStr);
                  const active = deadline === target;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setDeadline(target)}
                      aria-pressed={active}
                      className={`min-h-[32px] cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-orange-500/55 bg-orange-500/15 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
                <div className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="date"
                    aria-label="Deadline date"
                    value={deadline || ""}
                    onChange={(e) => setDeadline(e.target.value || null)}
                    className="min-h-[32px] rounded-md border border-slate-700/80 bg-[#080b11] px-2 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                  />
                </div>
                {deadline &&
                  deadline !== todayStr &&
                  deadline !== tomorrowStr && (
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(deadline)}
                    </span>
                  )}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="edit-task-notes"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Notes
              </label>
              <textarea
                id="edit-task-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSaving}
                placeholder="Optional links or details..."
                className="w-full resize-none rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-orange-500/70 focus:outline-none"
              />
            </div>

            {validationError && (
              <p
                role="alert"
                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200"
              >
                {validationError}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            {onDelete ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                  } else {
                    onDelete(task);
                  }
                }}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  confirmDelete
                    ? "border-red-500/60 bg-red-600/20 text-red-200 hover:bg-red-600/30"
                    : "border-slate-800 bg-[#101622] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmDelete ? "Confirm Delete" : "Delete"}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="min-h-[38px] cursor-pointer rounded-md border border-slate-800 bg-[#101622] px-3.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[38px] cursor-pointer rounded-md border border-orange-400/40 bg-orange-600 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 disabled:opacity-60"
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
