import {
  Activity,
  Compass,
  Flame,
  ListTodo,
  LogOut,
  Plus,
  Radar,
  RefreshCw,
  Settings,
} from "lucide-react";
import { getRadarSummary } from "../utils/questScorer";
import { formatHoursCompact, formatHoursSigned } from "../utils/schedule";

const STATUS_BADGE = {
  Safe: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  Tight: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Critical: "border-red-500/45 bg-red-500/15 text-red-300",
};

export function Sidebar({
  user,
  profile,
  radarData,
  calendarConnected,
  isLoadingCalendar,
  activeMode,
  onSelectMode,
  openActionableCount = 0,
  onOpenCreate,
  onOpenRadar,
  onRefreshCalendar,
  onOpenSettings,
  onLogout,
}) {
  const displayName = profile?.displayName || user?.displayName || "Adventurer";
  const summary = getRadarSummary(radarData);
  const status = summary.status;

  return (
    <aside
      aria-label="Workspace navigation"
      className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[264px] lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-800/80 lg:bg-[#0a0e16]/95 lg:p-5"
    >
      <div className="space-y-5 overflow-y-auto pr-0.5">
        {/* Branding + Subtle Settings Gear */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-orange-500/35 bg-orange-500/10 shadow-inner shadow-orange-500/10">
              <Flame className="h-5 w-5 text-orange-400" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <span className="block text-base font-bold tracking-wider text-slate-100">
                EMBER
              </span>
              <span className="block truncate text-xs text-slate-400">
                {displayName}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Account Settings"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 transition-colors hover:border-amber-500/40 hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onOpenCreate}
          className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-md border border-orange-400/40 bg-orange-600 px-3.5 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-orange-950/30 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </span>
          <kbd className="rounded border border-slate-950/25 bg-slate-950/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/85">
            N
          </kbd>
        </button>

        {/* 2-Mode Switch: Cockpit <-> Quest Log */}
        <nav aria-label="Workspace mode" className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectMode("cockpit")}
            aria-current={activeMode === "cockpit" ? "page" : undefined}
            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeMode === "cockpit"
                ? "border-orange-500/45 bg-orange-500/15 text-orange-200"
                : "border-transparent text-slate-400 hover:border-slate-800 hover:bg-[#0f1522] hover:text-slate-200"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Compass className="h-4 w-4" />
              <span>Cockpit</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode("questLog")}
            aria-current={activeMode === "questLog" ? "page" : undefined}
            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeMode === "questLog"
                ? "border-orange-500/45 bg-orange-500/15 text-orange-200"
                : "border-transparent text-slate-400 hover:border-slate-800 hover:bg-[#0f1522] hover:text-slate-200"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <ListTodo className="h-4 w-4" />
              <span>Quest Log</span>
            </span>
            <span className="rounded bg-black/30 px-1.5 py-0.5 text-[11px] tabular-nums">
              {openActionableCount}
            </span>
          </button>
        </nav>

        {/* Compact Week Radar Summary Card */}
        <div className="rounded-md border border-slate-800/90 bg-[#0d121d] p-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenRadar("")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-orange-200"
            >
              <Radar className="h-3.5 w-3.5 text-orange-400" />
              <span>Week Radar</span>
            </button>

            <div className="flex items-center gap-1">
              {calendarConnected && (
                <button
                  type="button"
                  onClick={onRefreshCalendar}
                  disabled={isLoadingCalendar}
                  aria-label="Refresh Google Calendar"
                  title="Refresh Google Calendar"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoadingCalendar ? "animate-spin" : ""}`}
                  />
                </button>
              )}
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                  STATUS_BADGE[status] || STATUS_BADGE.Safe
                }`}
              >
                {status}
              </span>
            </div>
          </div>

          <div className="mt-2.5 space-y-1 text-[11px] text-slate-400">
            <div className="flex items-center justify-between">
              <span>Today usable</span>
              <span className="font-medium text-slate-200">
                {formatHoursCompact(summary.todayUsableMinutes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Deadline buffer</span>
              <span className="font-semibold text-slate-100">
                {summary.bufferMinutes !== null
                  ? summary.bufferMinutes >= 0
                    ? `${formatHoursSigned(summary.bufferMinutes)} buffer`
                    : `${formatHoursSigned(summary.bufferMinutes)} short`
                  : "No deadlines"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenRadar("")}
            className="mt-3 inline-flex min-h-[32px] w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-700/80 bg-[#101622] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-orange-500/45 hover:text-orange-200"
          >
            <Activity className="h-3 w-3 text-orange-400" />
            <span>Shift Check</span>
          </button>
        </div>
      </div>

      {/* Sign Out */}
      <div className="mt-5 border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-800 bg-[#101622] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
