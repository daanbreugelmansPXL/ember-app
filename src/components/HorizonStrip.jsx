import { Activity, Radar, RefreshCw } from "lucide-react";
import { getRadarSummary } from "../utils/questScorer";
import { formatHoursCompact, formatHoursSigned } from "../utils/schedule";

const STATUS_PILL = {
  Safe: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  Tight: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Critical: "border-red-500/45 bg-red-500/15 text-red-300",
};

function getShortWeekdayLabel(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
}

export function HorizonStrip({
  radarData,
  maxFocusCapMinutes = 300,
  calendarConnected,
  isLoadingCalendar,
  onSelectDay,
  onOpenShiftCheck,
  onRefreshCalendar,
}) {
  const days = (radarData?.days || []).slice(0, 7);
  const deadlineDates = new Set((radarData?.deadlines || []).map((d) => d.date));
  const summary = getRadarSummary(radarData);
  const status = summary.status;
  const capMinutes = Math.max(30, Number(maxFocusCapMinutes) || 300);

  const bufferLabel =
    summary.bufferMinutes !== null
      ? summary.bufferMinutes >= 0
        ? `${formatHoursSigned(summary.bufferMinutes)} buffer`
        : `${formatHoursSigned(summary.bufferMinutes)} short`
      : `${formatHoursCompact(summary.todayUsableMinutes)} today`;

  return (
    <section
      aria-label="7-Day Horizon"
      className="rounded-lg border border-slate-800/90 bg-[#0b0f18]/95 p-3.5 shadow-lg shadow-black/40 sm:p-4"
    >
      {/* Instrument Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-tight text-slate-200">
            <Radar className="h-3.5 w-3.5 text-orange-400" />
            <span>7-Day Horizon</span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
              STATUS_PILL[status] || STATUS_PILL.Safe
            }`}
          >
            <span>{status}</span>
            <span className="font-mono text-[10px] opacity-90">
              {bufferLabel}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {calendarConnected && (
            <button
              type="button"
              onClick={onRefreshCalendar}
              disabled={isLoadingCalendar}
              aria-label="Refresh Google Calendar"
              title="Refresh Google Calendar"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isLoadingCalendar ? "animate-spin" : ""}`}
              />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShiftCheck}
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-1.5 rounded border border-amber-500/35 bg-[#121826] px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:border-orange-400/60 hover:bg-orange-500/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Activity className="h-3 w-3 text-orange-400" />
            <span>Shift Check</span>
          </button>
        </div>
      </div>

      {/* 7-Day Capacity Bars */}
      <div className="mt-3 grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day) => {
          const pct = Math.max(
            0,
            Math.min(100, Math.round((day.usableFocusMinutes / capMinutes) * 100))
          );
          const hasDeadline = deadlineDates.has(day.date);
          const barFill =
            pct >= 65
              ? "bg-gradient-to-t from-orange-600 via-amber-500 to-amber-300"
              : pct >= 30
                ? "bg-gradient-to-t from-amber-800/90 to-amber-500/75"
                : pct > 0
                  ? "bg-orange-950/90 border-t border-orange-500/45"
                  : "";

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay(day.date)}
              aria-label={`${getShortWeekdayLabel(day.date)} ${day.date}: ${formatHoursCompact(
                day.usableFocusMinutes
              )} usable${hasDeadline ? ", has hard deadline" : ""}`}
              className={`group flex cursor-pointer flex-col items-center rounded-md border px-1 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                day.isToday
                  ? "border-orange-500/45 bg-orange-500/10 hover:border-orange-400/70"
                  : "border-slate-800/80 bg-[#080b11]/90 hover:border-amber-500/35 hover:bg-[#0f1522]"
              }`}
            >
              {/* Day Label + Deadline Dot */}
              <div className="flex items-center gap-1">
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    day.isToday ? "text-orange-200" : "text-slate-400"
                  }`}
                >
                  {getShortWeekdayLabel(day.date)}
                </span>
                {hasDeadline && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.75)]"
                  />
                )}
              </div>

              {/* Vertical Ember Gauge */}
              <div className="mt-1.5 flex h-8 w-full max-w-[26px] flex-col justify-end overflow-hidden rounded-sm border border-slate-800/90 bg-[#06080d] sm:h-9">
                {pct > 0 && (
                  <div
                    className={`w-full rounded-t-[1px] transition-all ${barFill}`}
                    style={{ height: `${Math.max(8, pct)}%` }}
                  />
                )}
              </div>

              {/* Usable Hours */}
              <span className="mt-1.5 font-mono text-[10px] font-medium tabular-nums text-slate-300 group-hover:text-amber-200">
                {formatHoursCompact(day.usableFocusMinutes)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
