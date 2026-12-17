import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Radar,
  RefreshCw,
  Unplug,
  X,
  XCircle,
} from "lucide-react";
import {
  formatDurationLabel,
  formatHoursCompact,
  formatHoursSigned,
  formatMinutes,
  formatWeekdayShortDate,
} from "../utils/schedule";
import { evaluateShiftCheck } from "../utils/radarEngine";

const STATUS_BADGE_STYLES = {
  Safe: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  Tight: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Critical: "border-red-500/45 bg-red-500/15 text-red-300",
};

const SHIFT_PRESETS = [
  { id: "morning", label: "Morning", rangeLabel: "09:00–13:00", start: "09:00", end: "13:00" },
  { id: "afternoon", label: "Afternoon", rangeLabel: "13:00–17:00", start: "13:00", end: "17:00" },
  { id: "evening", label: "Evening", rangeLabel: "17:00–21:00", start: "17:00", end: "21:00" },
];

export function RadarDrawer({
  radarData,
  events,
  tasks,
  settings,
  calendarConnected,
  isLoadingCalendar,
  initialDate = "",
  onRefreshCalendar,
  onConnectCalendar,
  onClose,
}) {
  const days = radarData?.days || [];
  const defaultDate = initialDate || days[0]?.date || radarData?.todayStr || "";

  const [simDate, setSimDate] = useState(defaultDate);
  const [simStart, setSimStart] = useState("13:00");
  const [simEnd, setSimEnd] = useState("17:00");
  const [expandedDate, setExpandedDate] = useState(() => initialDate || null);

  const effectiveSimDate = simDate || days[0]?.date || "";
  const deadlineDates = useMemo(
    () => new Set((radarData?.deadlines || []).map((d) => d.date)),
    [radarData?.deadlines]
  );

  const shiftCheck = useMemo(
    () =>
      evaluateShiftCheck({
        events,
        tasks,
        settings,
        date: effectiveSimDate,
        start: simStart,
        end: simEnd,
      }),
    [effectiveSimDate, events, settings, simEnd, simStart, tasks]
  );

  const targetDay = shiftCheck.targetDay;
  const calendarBusyBlocks = targetDay?.calendarBusyBlocks || [];
  const restBusyBlocks = targetDay?.restBusyBlocks || [];
  const overallStatus = radarData?.overallStatus || "Safe";

  const verdictStyle =
    shiftCheck.verdictTone === "safe"
      ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-100"
      : shiftCheck.verdictTone === "tight"
        ? "border-amber-500/45 bg-amber-950/25 text-amber-100"
        : shiftCheck.verdictTone === "critical"
          ? "border-red-500/45 bg-red-950/30 text-red-100"
          : "border-slate-700 bg-[#0b1019] text-slate-300";

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="radar-drawer-title"
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-amber-500/25 bg-[#0c1018] shadow-2xl shadow-black/80"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/50 to-transparent"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-orange-500/30 bg-orange-500/10">
              <Radar className="h-4 w-4 text-orange-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="radar-drawer-title"
                  className="text-base font-semibold tracking-tight text-slate-100"
                >
                  Radar &amp; Shift Check
                </h2>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    STATUS_BADGE_STYLES[overallStatus] ||
                    STATUS_BADGE_STYLES.Safe
                  }`}
                >
                  {overallStatus}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Conflict-aware shift check &amp; 14-day focus breakdown
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close radar"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Two Clear Sections */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* SECTION 1: CAN I TAKE A SHIFT? */}
          <section
            aria-labelledby="shift-check-heading"
            className="space-y-3.5 rounded-md border border-slate-800/90 bg-[#090d15] p-4"
          >
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-orange-400" />
              <h3
                id="shift-check-heading"
                className="text-xs font-semibold uppercase tracking-wider text-slate-100"
              >
                Can I take a shift?
              </h3>
            </div>

            {/* Day + Shift Presets + Time Inputs */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="shift-day-select"
                  className="block text-[10px] font-medium uppercase tracking-wider text-slate-400"
                >
                  Day
                </label>
                <select
                  id="shift-day-select"
                  value={effectiveSimDate}
                  onChange={(e) => setSimDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-2 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                >
                  {days.map((d) => (
                    <option key={d.date} value={d.date}>
                      {formatWeekdayShortDate(d.date)}
                      {d.isToday ? " (Today)" : ""} —{" "}
                      {formatHoursCompact(d.usableFocusMinutes)} usable
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {SHIFT_PRESETS.map((preset) => {
                  const active =
                    simStart === preset.start && simEnd === preset.end;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSimStart(preset.start);
                        setSimEnd(preset.end);
                      }}
                      aria-pressed={active}
                      className={`flex min-h-[38px] cursor-pointer flex-col items-center justify-center rounded-md border px-2 py-1.5 transition-colors ${
                        active
                          ? "border-orange-500/60 bg-orange-500/15 text-orange-200"
                          : "border-slate-800 bg-[#101622] text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span className="text-xs font-semibold">
                        {preset.label}
                      </span>
                      <span className="font-mono text-[10px] opacity-75">
                        {preset.rangeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="shift-start-time"
                    className="block text-[10px] font-medium uppercase tracking-wider text-slate-400"
                  >
                    Start
                  </label>
                  <input
                    id="shift-start-time"
                    type="time"
                    value={simStart}
                    onChange={(e) => setSimStart(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-2 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="shift-end-time"
                    className="block text-[10px] font-medium uppercase tracking-wider text-slate-400"
                  >
                    End
                  </label>
                  <input
                    id="shift-end-time"
                    type="time"
                    value={simEnd}
                    onChange={(e) => setSimEnd(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-700/80 bg-[#080b11] px-3 py-2 text-xs text-slate-100 focus:border-orange-500/70 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Existing Busy Blocks on Selected Day */}
            <div className="rounded border border-slate-800/80 bg-[#070a11] px-3 py-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Scheduled on {formatWeekdayShortDate(effectiveSimDate)}
              </span>
              {calendarBusyBlocks.length === 0 && restBusyBlocks.length === 0 ? (
                <p className="mt-1 text-[11px] text-slate-500">
                  No Google Calendar events or rest blocks scheduled on this day.
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {calendarBusyBlocks.map((block, idx) => (
                    <span
                      key={`cal-${block.startMin}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-700/80 bg-[#101622] px-2 py-0.5 text-[11px] text-slate-200"
                    >
                      <span className="max-w-[180px] truncate font-medium">
                        {block.label || "Busy"}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {block.startLabel}–{block.endLabel}
                      </span>
                    </span>
                  ))}
                  {restBusyBlocks.map((block, idx) => (
                    <span
                      key={`rest-${block.startMin}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b1019] px-2 py-0.5 text-[11px] text-slate-400"
                    >
                      <span className="max-w-[140px] truncate">
                        {block.label || "Rest"}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {block.startLabel}–{block.endLabel}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Single Verdict Card */}
            <div className={`rounded-md border p-3.5 ${verdictStyle}`}>
              <div className="flex items-start gap-2.5">
                {shiftCheck.hasConflict ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                ) : shiftCheck.verdict === "no" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                ) : shiftCheck.verdict === "yes" ? (
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      shiftCheck.verdictTone === "tight"
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold leading-snug sm:text-sm">
                    {shiftCheck.verdictHeadline}
                  </p>

                  {shiftCheck.hasConflict && (
                    <p className="mt-1 text-[11px] text-red-200/80">
                      This shift collides with your existing Google Calendar schedule. Pick an open window above.
                    </p>
                  )}

                  {shiftCheck.valid &&
                    !shiftCheck.hasConflict &&
                    shiftCheck.targetDay &&
                    shiftCheck.simulatedDay && (
                      <p className="mt-1 text-[11px] opacity-85">
                        Day focus:{" "}
                        {formatHoursCompact(
                          shiftCheck.targetDay.usableFocusMinutes
                        )}{" "}
                        →{" "}
                        {formatHoursCompact(
                          shiftCheck.simulatedDay.usableFocusMinutes
                        )}{" "}
                        (
                        {formatHoursSigned(
                          shiftCheck.simulatedDay.usableFocusMinutes -
                            shiftCheck.targetDay.usableFocusMinutes
                        )}
                        )
                      </p>
                    )}
                </div>
              </div>
            </div>

            {/* Affected Deadlines Before -> After (only when no calendar conflict) */}
            {shiftCheck.valid &&
              !shiftCheck.hasConflict &&
              shiftCheck.simulated &&
              shiftCheck.simulated.deadlines.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Deadline impact
                  </span>
                  <div className="space-y-1.5">
                    {shiftCheck.simulated.deadlines.map((simDl, idx) => {
                      const baseDl = shiftCheck.baseline.deadlines[idx];
                      const impactRow =
                        shiftCheck.impact?.deadlineImpacts?.[idx];
                      return (
                        <div
                          key={simDl.date}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#070a11] px-3 py-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-slate-200">
                              {formatWeekdayShortDate(simDl.date)}
                            </span>
                            <span className="ml-2 text-slate-500">
                              {formatHoursSigned(baseDl?.bufferMinutes ?? 0)} →{" "}
                              <strong className="text-slate-200">
                                {formatHoursSigned(simDl.bufferMinutes)}
                              </strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-semibold ${
                                STATUS_BADGE_STYLES[
                                  impactRow?.baselineStatus || "Safe"
                                ]
                              }`}
                            >
                              {impactRow?.baselineStatus || "Safe"}
                            </span>
                            <ArrowRight className="h-3 w-3 text-slate-500" />
                            <span
                              className={`rounded border px-1.5 py-0.5 font-semibold ${
                                STATUS_BADGE_STYLES[simDl.status]
                              }`}
                            >
                              {simDl.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
          </section>

          {/* SECTION 2: 14-DAY BREAKDOWN */}
          <section aria-labelledby="breakdown-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-orange-400" />
                <h3
                  id="breakdown-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-200"
                >
                  14-Day Breakdown
                </h3>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span>
                  14d usable:{" "}
                  <strong className="text-slate-200">
                    {formatHoursCompact(
                      radarData?.totalUsableFocusMinutes ?? 0
                    )}
                  </strong>
                </span>
                <span>
                  Deadline work:{" "}
                  <strong className="text-slate-200">
                    {formatHoursCompact(
                      radarData?.totalDeadlineWorkMinutes ?? 0
                    )}
                  </strong>
                </span>
                {calendarConnected && (
                  <button
                    type="button"
                    onClick={onRefreshCalendar}
                    disabled={isLoadingCalendar}
                    aria-label="Refresh Google Calendar"
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700/80 bg-[#101622] px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-500 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isLoadingCalendar ? "animate-spin" : ""}`}
                    />
                    <span>Refresh</span>
                  </button>
                )}
              </div>
            </div>

            {!calendarConnected && (
              <div className="flex flex-col gap-2.5 rounded-md border border-amber-500/30 bg-amber-950/15 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2 text-xs text-amber-100/90">
                  <Unplug className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Google Calendar is not connected. Availability reflects active hours and rest blocks only.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onConnectCalendar}
                  className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center justify-center rounded border border-orange-400/40 bg-orange-600 px-3 py-1 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500"
                >
                  Connect Google Calendar
                </button>
              </div>
            )}

            <div className="space-y-2">
              {days.map((day) => {
                const firstSlot = day.freeSlots[0] || null;
                const isCapped = day.rawFreeMinutes > day.usableFocusMinutes;
                const isExpanded = expandedDate === day.date;
                const ignoredCount = day.ignoredShortSlots?.length || 0;
                const hasDeadline = deadlineDates.has(day.date);

                return (
                  <div
                    key={day.date}
                    className="overflow-hidden rounded-md border border-slate-800/80 bg-[#090d15]"
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-[#0d131f]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDate((prev) =>
                            prev === day.date ? null : day.date
                          )
                        }
                        aria-expanded={isExpanded}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-slate-100">
                              {formatWeekdayShortDate(day.date)}
                            </span>
                            {day.isToday && (
                              <span className="rounded border border-orange-500/35 bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-300">
                                Today
                              </span>
                            )}
                            {hasDeadline && (
                              <span
                                aria-label="Has hard deadline"
                                className="h-1.5 w-1.5 rounded-full bg-red-400"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {day.freeSlots.length === 0
                              ? "No usable focus slots"
                              : firstSlot
                                ? `${day.freeSlots.length} ${
                                    day.freeSlots.length === 1
                                      ? "slot"
                                      : "slots"
                                  } · next ${firstSlot.startLabel}–${firstSlot.endLabel}`
                                : ""}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="text-right">
                          <span className="block text-xs font-semibold tabular-nums text-amber-200">
                            {formatHoursCompact(day.usableFocusMinutes)}
                          </span>
                          {isCapped && (
                            <span className="block text-[10px] text-slate-500">
                              cap ({formatHoursCompact(day.rawFreeMinutes)} free)
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setSimDate(day.date)}
                          className={`cursor-pointer rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                            effectiveSimDate === day.date
                              ? "border-orange-500/60 bg-orange-500/15 text-orange-200"
                              : "border-slate-700/80 bg-[#101622] text-slate-300 hover:border-orange-500/50 hover:text-orange-200"
                          }`}
                        >
                          Check
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 bg-[#070a11] px-3.5 py-3 text-[11px] sm:grid-cols-2">
                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Busy blocks
                          </span>
                          {day.busyIntervals.length === 0 ? (
                            <p className="mt-1.5 text-slate-500">
                              No busy blocks in active window (
                              {formatMinutes(day.windowStartMin)}–
                              {formatMinutes(day.windowEndMin)}).
                            </p>
                          ) : (
                            <ul className="mt-1.5 space-y-1">
                              {day.busyIntervals.map((busy, idx) => (
                                <li
                                  key={`${busy.startMin}-${busy.endMin}-${idx}`}
                                  className="flex items-start justify-between gap-2 text-slate-300"
                                >
                                  <span className="min-w-0 truncate text-slate-400">
                                    {busy.label || "Busy"}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] text-slate-300">
                                    {busy.startLabel}–{busy.endLabel} ·{" "}
                                    {formatDurationLabel(busy.durationMinutes)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Usable free slots (&ge;
                            {day.minFocusSlotMinutes ?? 30}m)
                          </span>
                          {day.freeSlots.length === 0 ? (
                            <p className="mt-1.5 text-slate-500">
                              No open slots meeting minimum duration.
                            </p>
                          ) : (
                            <ul className="mt-1.5 space-y-1">
                              {day.freeSlots.map((slot, idx) => (
                                <li
                                  key={`${slot.startMin}-${slot.endMin}-${idx}`}
                                  className="flex items-center justify-between gap-2 text-emerald-200/90"
                                >
                                  <span className="font-mono text-[11px]">
                                    {slot.startLabel} – {slot.endLabel}
                                  </span>
                                  <span className="font-medium text-emerald-300">
                                    {formatDurationLabel(slot.durationMinutes)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {isCapped && (
                            <p className="mt-2 text-[10px] text-amber-300/85">
                              Max Focus Cap active:{" "}
                              {formatHoursCompact(day.rawFreeMinutes)} free
                              capped to{" "}
                              {formatHoursCompact(day.usableFocusMinutes)}.
                            </p>
                          )}
                          {ignoredCount > 0 && (
                            <p className="mt-1 text-[10px] text-slate-500">
                              Excluded {ignoredCount} short{" "}
                              {ignoredCount === 1 ? "gap" : "gaps"} under{" "}
                              {day.minFocusSlotMinutes ?? 30}m.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
