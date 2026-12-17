import {
  Check,
  Clock,
  Compass,
  CornerDownRight,
  Flag,
  Loader2,
  Pencil,
  Sparkles,
} from "lucide-react";
import { ENERGY_FILTERS } from "../utils/questScorer";
import { formatDurationLabel } from "../utils/schedule";

const PRIORITY_BADGE = {
  high: {
    label: "High",
    className: "border-red-500/35 bg-red-950/30 text-red-300",
  },
  low: {
    label: "Low",
    className: "border-slate-700/80 bg-slate-900/70 text-slate-400",
  },
};

export function QuestBoard({
  quests = [],
  totalCandidates = 0,
  nextFreeSlot = null,
  energyFilter = "all",
  onChangeEnergyFilter,
  busyTaskIds,
  onToggleComplete,
  onOpenEdit,
  onOpenCreate,
}) {
  return (
    <section
      aria-labelledby="quest-board-heading"
      className="rounded-lg border border-amber-500/20 bg-[#0b0f18]/95 p-4 shadow-lg shadow-black/40 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="h-4 w-4 text-orange-400" />
            <h2
              id="quest-board-heading"
              className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base"
            >
              Quest Board
            </h2>
            <span className="rounded border border-slate-800 bg-[#101622] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-400">
              Top {Math.min(3, quests.length)}
              {totalCandidates > 3 ? ` of ${totalCandidates}` : ""}
            </span>
          </div>

          {nextFreeSlot && (
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Clock className="h-3 w-3 text-amber-400/80" />
              <span>
                Next slot today: {nextFreeSlot.startLabel}–{nextFreeSlot.endLabel}{" "}
                ({formatDurationLabel(nextFreeSlot.durationMinutes)})
              </span>
            </p>
          )}
        </div>

        {/* 1-tap Energy Filter */}
        <div
          role="group"
          aria-label="Energy filter"
          className="flex flex-wrap items-center gap-1 rounded-md border border-slate-800 bg-[#080b11] p-1"
        >
          {ENERGY_FILTERS.map((filter) => {
            const active = energyFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => onChangeEnergyFilter(filter.id)}
                aria-pressed={active}
                className={`min-h-[30px] cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                  active
                    ? "bg-orange-500/20 text-orange-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {quests.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-md border border-dashed border-slate-800 bg-[#080c13] px-4 py-7 text-center">
          <Sparkles className="mb-2 h-5 w-5 text-orange-400/70" />
          <p className="text-xs font-medium text-slate-200">
            No matching quests ready right now.
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {energyFilter !== "all"
              ? "Try switching the energy filter back to All, or add a new task."
              : "Create a task to populate your next top focus slots."}
          </p>
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-3 inline-flex min-h-[34px] cursor-pointer items-center rounded-md border border-orange-400/40 bg-orange-600 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500"
          >
            New Task
          </button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {quests.map((quest, index) => {
            const { task, parentTitle, durationMinutes, priority, fitsNextSlot, reasonTag } =
              quest;
            const isBusy = busyTaskIds.has(task.id);
            const prioMeta = PRIORITY_BADGE[priority] || null;
            const isUrgent =
              reasonTag.startsWith("Overdue") || reasonTag === "Due today";

            return (
              <article
                key={task.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-slate-800/90 bg-[#0f1420] p-3.5 transition-colors hover:border-amber-500/35"
              >
                <div className="space-y-2">
                  {/* Top row: Slot rank + reason + priority */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Slot {index + 1}
                    </span>

                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          isUrgent
                            ? "border-red-500/40 bg-red-950/35 text-red-200"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                        }`}
                      >
                        <Flag className="h-2.5 w-2.5" />
                        <span>{reasonTag}</span>
                      </span>

                      {prioMeta && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${prioMeta.className}`}
                        >
                          {prioMeta.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Parent hint for subtasks */}
                  {parentTitle && (
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                      <CornerDownRight className="h-3 w-3 shrink-0" />
                      <span className="truncate">{parentTitle}</span>
                    </div>
                  )}

                  {/* Title */}
                  <h3 className="text-sm font-semibold leading-snug text-slate-50">
                    {task.title}
                  </h3>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    {task.category && <span>{task.category}</span>}
                    {task.category && <span aria-hidden="true">·</span>}
                    <span className="font-medium text-amber-300/90">
                      {task.size} · {formatDurationLabel(durationMinutes)}
                    </span>
                    {fitsNextSlot && !reasonTag.includes("Fits") && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-300/90">
                          Fits next slot
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleComplete(task)}
                    disabled={isBusy}
                    className="inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-orange-400/40 bg-orange-600/90 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Complete</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEdit(task)}
                    disabled={isBusy}
                    aria-label={`Edit ${task.title}`}
                    title="Edit task"
                    className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded border border-slate-700/80 bg-[#101622] text-slate-400 transition-colors hover:border-slate-500 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
