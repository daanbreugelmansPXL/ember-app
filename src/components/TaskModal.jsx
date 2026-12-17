import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, ChevronUp, Flag, Trash2, X } from "lucide-react";
import {
  PRIORITY_LABELS,
  SIZE_DURATIONS,
  TASK_PRIORITIES,
  TASK_SIZES,
  formatDurationLabel,
  formatShortDate,
  normalizePriority,
} from "../utils/schedule";
import { DEFAULT_USER_SETTINGS } from "../services/userSettings";
import { formatCalendarDuration } from "../services/googleCalendar";

export function TaskModal({
  editingTask,
  parentTask,
  hasSubtasks = false,
  remainingSubtaskMinutes = null,
  categories = DEFAULT_USER_SETTINGS.categories,
  onClose,
  onSave,
  onDelete,
  isSaving,
}) {
  const isEditing = Boolean(editingTask);
  const isSubtask = Boolean(parentTask || editingTask?.parentId);
  const titleInputRef = useRef(null);

  const availableCategories = useMemo(() => {
    const base =
      Array.isArray(categories) && categories.length > 0
        ? categories
        : DEFAULT_USER_SETTINGS.categories;
    const currentCat = editingTask?.category || parentTask?.category;
    if (currentCat && !base.includes(currentCat)) {
      return [...base, currentCat];
    }
    return base;
  }, [categories, editingTask?.category, parentTask?.category]);

  const [title, setTitle] = useState(() => editingTask?.title || "");
  const [size, setSize] = useState(() => {
    if (editingTask?.size && TASK_SIZES.includes(editingTask.size)) {
      return editingTask.size;
    }
    return editingTask?.size === "XL" ? "L" : "M";
  });
  const [category, setCategory] = useState(
    () =>
      editingTask?.category ||
      parentTask?.category ||
      availableCategories[0] ||
      ""
  );
  const [priority, setPriority] = useState(() =>
    normalizePriority(editingTask?.priority)
  );
  const [deadline, setDeadline] = useState(() => editingTask?.deadline || "");
  const [notes, setNotes] = useState(() => editingTask?.notes || "");
  const [showOptional, setShowOptional] = useState(() =>
    Boolean(editingTask?.deadline || editingTask?.notes)
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    titleInputRef.current?.focus();
  }, []);

  const effectiveCalendarMins =
    hasSubtasks && typeof remainingSubtaskMinutes === "number"
      ? remainingSubtaskMinutes
      : (SIZE_DURATIONS[size] ?? 60);
  const calDurationTag = formatCalendarDuration(effectiveCalendarMins);
  const calPrefixPreview = calDurationTag ? `!${calDurationTag}` : "!";

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError("Please enter a task title.");
      titleInputRef.current?.focus();
      return;
    }

    setValidationError("");
    onSave({
      title: trimmed,
      size,
      category,
      priority,
      deadline: deadline || null,
      notes: notes.trim(),
      parentId: editingTask ? editingTask.parentId : parentTask?.id || null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-lg border border-amber-500/25 bg-[#0c1018] p-5 shadow-2xl shadow-black/80 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/50 to-transparent"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div>
            <h2
              id="task-modal-title"
              className="text-base font-semibold tracking-tight text-slate-100"
            >
              {isEditing
                ? "Edit Task"
                : parentTask
                  ? "New Subtask"
                  : "New Task"}
            </h2>
            {parentTask && (
              <p className="mt-0.5 text-xs text-amber-300/80">
                Subtask under:{" "}
                <span className="font-medium">{parentTask.title}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Title */}
          <div>
            <label
              htmlFor="task-title-input"
              className="block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Title
            </label>
            <input
              ref={titleInputRef}
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Summarize Chapter 4"
              maxLength={140}
              className="mt-1.5 w-full rounded-md border border-slate-700/80 bg-[#080b11] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-orange-500/70 focus:outline-none focus:ring-1 focus:ring-orange-500/40"
            />
            {validationError && (
              <p className="mt-1.5 text-xs text-red-400">{validationError}</p>
            )}
          </div>

          {/* Size */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Size &amp; Duration
              </span>
              {hasSubtasks && (
                <span className="text-[11px] font-medium text-amber-300/85">
                  Auto-calculated from remaining subtasks
                </span>
              )}
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {TASK_SIZES.map((sz) => {
                const active = size === sz;
                const mins = SIZE_DURATIONS[sz];
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSize(sz)}
                    aria-pressed={active}
                    className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center rounded-md border px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                      active
                        ? "border-orange-500/60 bg-orange-500/15 text-orange-200"
                        : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <span className="text-xs font-bold">{sz}</span>
                    <span className="text-[10px] opacity-75">
                      {formatDurationLabel(mins)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category */}
          <div>
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Category
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {availableCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={active}
                    className={`min-h-[34px] cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                      active
                        ? "border-orange-500/60 bg-orange-500/15 text-orange-200"
                        : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority */}
          <div>
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Priority
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {TASK_PRIORITIES.map((prio) => {
                const active = priority === prio;
                const activeStyle =
                  prio === "high"
                    ? "border-red-500/55 bg-red-500/15 text-red-200"
                    : prio === "low"
                      ? "border-slate-600 bg-slate-800/80 text-slate-200"
                      : "border-orange-500/60 bg-orange-500/15 text-orange-200";
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => setPriority(prio)}
                    aria-pressed={active}
                    className={`min-h-[36px] cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                      active
                        ? activeStyle
                        : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    {PRIORITY_LABELS[prio]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Toggle: + Deadline & notes */}
          <div className="rounded-md border border-slate-800/90 bg-[#090d15]">
            <button
              type="button"
              onClick={() => setShowOptional((prev) => !prev)}
              aria-expanded={showOptional}
              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-slate-300 transition-colors hover:text-orange-200"
            >
              <span className="inline-flex items-center gap-2">
                <Flag className="h-3.5 w-3.5 text-red-400/85" />
                <span>+ Deadline &amp; notes</span>
                {(deadline || notes.trim()) && !showOptional && (
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                    {deadline ? formatShortDate(deadline) : "Notes set"}
                  </span>
                )}
              </span>
              {showOptional ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {showOptional && (
              <div className="space-y-3.5 border-t border-slate-800/80 p-3.5">
                {/* Hard Deadline */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="task-deadline-input"
                      className="text-[11px] font-medium uppercase tracking-wider text-slate-400"
                    >
                      Hard Deadline (optional)
                    </label>
                    {deadline && (
                      <button
                        type="button"
                        onClick={() => setDeadline("")}
                        className="cursor-pointer text-[11px] font-medium text-slate-400 hover:text-orange-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0 text-slate-500" />
                    <input
                      id="task-deadline-input"
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="min-h-[36px] flex-1 rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-1.5 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                    />
                  </div>

                  {isSubtask && parentTask?.deadline && (
                    <p className="mt-1.5 text-[11px] text-amber-300/85">
                      Optional — parent deadline is{" "}
                      {formatShortDate(parentTask.deadline)}
                    </p>
                  )}

                  <p className="mt-1 text-[11px] text-slate-500">
                    Synced to Google Calendar as an all-day &quot;{calPrefixPreview}{" "}
                    Title&quot; event.
                  </p>
                </div>

                {/* Notes */}
                <div>
                  <label
                    htmlFor="task-notes-input"
                    className="block text-[11px] font-medium uppercase tracking-wider text-slate-400"
                  >
                    Notes (optional)
                  </label>
                  <textarea
                    id="task-notes-input"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Details synced only to the event description..."
                    maxLength={500}
                    className="mt-1.5 w-full resize-none rounded-md border border-slate-700/80 bg-[#080b11] px-3.5 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-orange-500/70 focus:outline-none focus:ring-1 focus:ring-orange-500/40"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
            {isEditing ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(editingTask)}
                    disabled={isSaving}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-red-500/50 bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-600/35 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Confirm delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={isSaving}
                    className="min-h-[38px] cursor-pointer rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={isSaving}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-800 bg-[#101622] px-3 py-1.5 text-xs font-medium text-red-300/90 transition-colors hover:border-red-500/40 hover:bg-red-950/30 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="min-h-[40px] cursor-pointer rounded-md border border-slate-700/80 bg-[#101622] px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[40px] cursor-pointer rounded-md border border-orange-400/40 bg-orange-600 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Task"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
