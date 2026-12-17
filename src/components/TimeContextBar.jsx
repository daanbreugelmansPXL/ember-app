import { Clock, RefreshCw } from "lucide-react";
import {
  TIME_OVERRIDE_OPTIONS,
  resolveTimeContext,
} from "../utils/timeContext";

const STATUS_BADGE = {
  Safe: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  Tight: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Critical: "border-red-500/45 bg-red-500/15 text-red-300",
};

export function TimeContextBar({
  calendarConnected,
  isLoadingCalendar,
  nextFreeSlot,
  horizonStatus,
  timeOverrideMinutes,
  onSelectOverride,
  onRefreshCalendar,
  onConnectCalendar,
}) {
  const context = resolveTimeContext({
    calendarConnected,
    nextFreeSlot,
    horizonStatus,
    timeOverrideMinutes,
  });

  return (
    <section
      aria-label="Time and context bar"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-slate-800/90 bg-[#0b1019]/95 px-3.5 py-2.5"
    >
      {/* Left: Current free block / Manual mode + Horizon Status */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-200">
          <Clock className="h-3.5 w-3.5 shrink-0 text-orange-400" />
          <span className="truncate">{context.label}</span>
        </span>

        {context.mode === "calendar" && context.durationBadge && (
          <span className="rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
            {context.durationBadge}
          </span>
        )}

        <span
          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
            STATUS_BADGE[context.status] || STATUS_BADGE.Safe
          }`}
        >
          {context.status}
        </span>

        {calendarConnected ? (
          <button
            type="button"
            onClick={onRefreshCalendar}
            disabled={isLoadingCalendar}
            aria-label="Refresh Google Calendar"
            title="Refresh Google Calendar"
            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${isLoadingCalendar ? "animate-spin" : ""}`}
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={onConnectCalendar}
            className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium text-orange-300/90 transition-colors hover:bg-orange-500/10 hover:text-orange-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            Connect
          </button>
        )}
      </div>

      {/* Right: 1-tap time override */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div
          role="group"
          aria-label="Time override"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#080b12] p-0.5"
        >
          {TIME_OVERRIDE_OPTIONS.map((opt) => {
            const isActive = timeOverrideMinutes === opt.minutes;
            return (
              <button
                key={opt.minutes}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  onSelectOverride(isActive ? null : opt.minutes)
                }
                className={`min-h-[28px] cursor-pointer rounded px-2 text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                  isActive
                    ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/45"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {calendarConnected && context.hasOverride && (
          <button
            type="button"
            onClick={() => onSelectOverride(null)}
            className="min-h-[28px] cursor-pointer rounded border border-slate-700/80 bg-[#101622] px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            Auto
          </button>
        )}
      </div>
    </section>
  );
}
