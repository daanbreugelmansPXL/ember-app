import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, FolderKanban, Plus, X, Zap } from "lucide-react";
import {
  PRIORITY_LABELS,
  SIZE_DURATIONS,
  TASK_PRIORITIES,
  TASK_SIZES,
  addDaysToDateString,
  formatDurationLabel,
  formatShortDate,
  getTodayDateString,
} from "../utils/schedule";
import {
  parseQuickDropLines,
  pickInitialCategory,
  resolveDeadlinePreset,
  resolveStepSizes,
  validateQuickDropSubmission,
} from "../utils/quickDrop";

export function QuickDropModal({
  categories = [],
  defaultCategory = "",
  timeZone,
  isSaving = false,
  onClose,
  onSubmit,
}) {
  const inputRef = useRef(null);
  const dateInputRef = useRef(null);

  const [rawText, setRawText] = useState("");
  const [size, setSize] = useState(null); // Required 1-tap choice, no default
  const [stepSizeOverrides, setStepSizeOverrides] = useState({});
  const [priority, setPriority] = useState("normal");
  const [category, setCategory] = useState(() =>
    pickInitialCategory(defaultCategory, categories)
  );
  const [deadline, setDeadline] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [highlightSize, setHighlightSize] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const todayStr = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const tomorrowStr = useMemo(
    () => addDaysToDateString(todayStr, 1),
    [todayStr]
  );

  const parsed = useMemo(() => parseQuickDropLines(rawText), [rawText]);
  const resolvedStepSizes = useMemo(
    () => resolveStepSizes(parsed.steps, size, stepSizeOverrides),
    [parsed.steps, size, stepSizeOverrides]
  );

  const handleSelectMainSize = (nextSize) => {
    setSize(nextSize);
    setHighlightSize(false);
    setValidationError("");
  };

  const handleSelectStepSize = (stepIdx, nextSize) => {
    setStepSizeOverrides((prev) => ({
      ...prev,
      [stepIdx]: nextSize,
    }));
    setHighlightSize(false);
    setValidationError("");
  };

  const submitForm = () => {
    if (isSaving) return;

    const result = validateQuickDropSubmission({
      rawText,
      size,
      stepSizeOverrides,
      priority,
      category,
      deadline,
    });

    if (!result.valid) {
      setValidationError(result.error);
      setHighlightSize(Boolean(result.missingSize));
      if (!result.missingSize) {
        inputRef.current?.focus();
      }
      return;
    }

    setValidationError("");
    setHighlightSize(false);
    onSubmit(result);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    submitForm();
  };

  const handleTextareaKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      submitForm();
    }
    // Plain Enter naturally inserts a new line for multi-line Project steps
  };

  const deadlineMode =
    deadline === null
      ? "none"
      : deadline === todayStr
        ? "today"
        : deadline === tomorrowStr
          ? "tomorrow"
          : "custom";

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
        aria-labelledby="quick-drop-title"
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-orange-500/30 bg-[#0b1019] shadow-2xl shadow-black/85"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/60 to-transparent"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-orange-500/35 bg-orange-500/10 text-orange-400">
              {parsed.isProject ? (
                <FolderKanban className="h-3.5 w-3.5" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
            </div>
            <h2
              id="quick-drop-title"
              className="text-sm font-semibold text-slate-100"
            >
              Quick-Drop
            </h2>
            <span className="rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
              {parsed.isProject
                ? `Project · ${parsed.steps.length} ${
                    parsed.steps.length === 1 ? "step" : "steps"
                  }`
                : "Single task"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close Quick-Drop"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleFormSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4"
        >
          <div className="space-y-3.5">
            {/* Smart Multi-line Input */}
            <div>
              <label htmlFor="quick-drop-input" className="sr-only">
                Task or multi-line project steps
              </label>
              <textarea
                id="quick-drop-input"
                ref={inputRef}
                rows={parsed.isProject ? Math.min(6, parsed.steps.length + 2) : 2}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (validationError) setValidationError("");
                }}
                onKeyDown={handleTextareaKeyDown}
                disabled={isSaving}
                placeholder={"What needs doing?\nPress Enter to split into Project + steps..."}
                className="w-full resize-none rounded-lg border border-slate-700/80 bg-[#080b11] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-orange-500/70 focus:outline-none"
              />
            </div>

            {/* Live Multi-line Project Steps with 1-tap mini size pills */}
            {parsed.isProject && (
              <div className="rounded-lg border border-slate-800/90 bg-[#080b12] p-2.5">
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Steps for &ldquo;{parsed.title}&rdquo;
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Tap size per step
                  </span>
                </div>
                <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                  {parsed.steps.map((stepTitle, idx) => {
                    const effectiveSize = resolvedStepSizes[idx];
                    return (
                      <li
                        key={`${idx}-${stepTitle}`}
                        className="flex items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#0d121d] px-2.5 py-1.5"
                      >
                        <span className="min-w-0 flex-1 truncate text-xs text-slate-200">
                          {idx + 1}. {stepTitle}
                        </span>
                        <div
                          role="group"
                          aria-label={`Size for step ${idx + 1}`}
                          className="flex shrink-0 items-center gap-1"
                        >
                          {TASK_SIZES.map((sz) => {
                            const active = effectiveSize === sz;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => handleSelectStepSize(idx, sz)}
                                aria-pressed={active}
                                className={`min-h-[26px] min-w-[28px] cursor-pointer rounded border px-1.5 text-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-400 ${
                                  active
                                    ? "border-orange-500/60 bg-orange-500/20 text-orange-200"
                                    : "border-slate-800 bg-[#090d15] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Row 1: Size (Required, no default) */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {parsed.isProject ? "Default Step Size" : "Size"}
                </span>
                {size === null && (
                  <span
                    className={`text-[11px] font-medium ${
                      highlightSize ? "text-amber-300" : "text-slate-500"
                    }`}
                  >
                    Required · 1 tap
                  </span>
                )}
              </div>
              <div
                role="group"
                aria-label="Size"
                className={`grid grid-cols-4 gap-1.5 rounded-lg transition-all ${
                  highlightSize
                    ? "p-1 ring-2 ring-amber-400/80 bg-amber-500/10"
                    : ""
                }`}
              >
                {TASK_SIZES.map((sz) => {
                  const active = size === sz;
                  const mins = SIZE_DURATIONS[sz];
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleSelectMainSize(sz)}
                      aria-pressed={active}
                      className={`flex min-h-[40px] cursor-pointer flex-col items-center justify-center rounded-md border px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                        active
                          ? "border-orange-500/65 bg-orange-500/20 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-300 hover:border-slate-700 hover:text-slate-100"
                      }`}
                    >
                      <span className="text-xs font-bold leading-tight">{sz}</span>
                      <span className="text-[10px] leading-tight opacity-75">
                        {formatDurationLabel(mins)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Priority (default Normal) */}
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Priority
              </span>
              <div role="group" aria-label="Priority" className="grid grid-cols-3 gap-1.5">
                {TASK_PRIORITIES.map((prio) => {
                  const active = priority === prio;
                  return (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => setPriority(prio)}
                      aria-pressed={active}
                      className={`min-h-[34px] cursor-pointer rounded-md border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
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

            {/* Row 3: Category (single scrollable row, last selected pre-chosen) */}
            {categories.length > 0 && (
              <div>
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Category
                </span>
                <div
                  role="group"
                  aria-label="Category"
                  className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5"
                >
                  {categories.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        aria-pressed={active}
                        className={`min-h-[32px] shrink-0 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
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

            {/* Row 4: Deadline (optional quick chips) */}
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
                  const active = deadlineMode === chip.id && !showDatePicker;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setShowDatePicker(false);
                        setDeadline(resolveDeadlinePreset(chip.id, todayStr));
                      }}
                      aria-pressed={active}
                      className={`min-h-[32px] cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                        active
                          ? "border-orange-500/55 bg-orange-500/15 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setShowDatePicker(true);
                    if (!deadline) setDeadline(tomorrowStr);
                    requestAnimationFrame(() => dateInputRef.current?.focus());
                  }}
                  aria-pressed={deadlineMode === "custom" || showDatePicker}
                  className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                    deadlineMode === "custom" || showDatePicker
                      ? "border-orange-500/55 bg-orange-500/15 text-orange-200"
                      : "border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    {deadlineMode === "custom"
                      ? formatShortDate(deadline)
                      : "Pick date"}
                  </span>
                </button>

                {(showDatePicker || deadlineMode === "custom") && (
                  <input
                    ref={dateInputRef}
                    type="date"
                    aria-label="Custom deadline date"
                    value={deadline || ""}
                    onChange={(e) => setDeadline(e.target.value || null)}
                    className="min-h-[32px] rounded-md border border-slate-700/80 bg-[#080b11] px-2 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                  />
                )}
              </div>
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

          {/* Submit */}
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-800/80 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-[40px] cursor-pointer rounded-md border border-slate-800 bg-[#101622] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-orange-400/40 bg-orange-600 px-4 text-xs font-semibold text-slate-950 shadow-lg shadow-orange-950/30 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-60 sm:flex-initial"
            >
              <Plus className="h-4 w-4" />
              <span>
                {isSaving
                  ? "Saving..."
                  : parsed.isProject
                    ? `Add Project (${parsed.steps.length})`
                    : "Add Task"}
              </span>
              <kbd className="hidden rounded border border-slate-950/25 bg-slate-950/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/85 sm:inline">
                Ctrl+↵
              </kbd>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
