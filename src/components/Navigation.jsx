import {
  Flame,
  LayoutList,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Zap,
} from "lucide-react";

export function MobileHeader({ user, profile, onOpenSettings, onLogout }) {
  const displayName = profile?.displayName || user?.displayName || "Ember User";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#0a0e16]/90 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-orange-500/35 bg-orange-500/10">
            <Flame className="h-4 w-4 text-orange-400" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-wider text-slate-100">
              EMBER
            </span>
            <span className="block truncate text-[11px] leading-none text-slate-400">
              {displayName}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Account Settings"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-slate-700/80 bg-[#101622] text-slate-300 transition-colors hover:border-amber-500/40 hover:bg-slate-800/80 hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign Out"
            title="Sign Out"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-slate-700/80 bg-[#101622] text-slate-300 transition-colors hover:border-slate-500 hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function DesktopSidebar({
  user,
  profile,
  activeView,
  onSelectView,
  openActionableCount = 0,
  isCampfireEvening = false,
  onOpenQuickDrop,
  onOpenCampfire,
  onOpenSettings,
  onLogout,
}) {
  const displayName = profile?.displayName || user?.displayName || "Ember User";

  return (
    <aside
      aria-label="Workspace navigation"
      className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[232px] lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-800/80 lg:bg-[#0a0e16]/95 lg:p-4"
    >
      <div className="space-y-5">
        {/* Branding */}
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-orange-500/35 bg-orange-500/10">
            <Flame className="h-4.5 w-4.5 text-orange-400" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-wider text-slate-100">
              EMBER
            </span>
            <span className="block truncate text-[11px] text-slate-400">
              {displayName}
            </span>
          </div>
        </div>

        {/* Primary CTA: Quick-Drop */}
        <button
          type="button"
          onClick={onOpenQuickDrop}
          className="flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md border border-orange-400/40 bg-orange-600 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-orange-950/30 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            <span>Quick-Drop</span>
          </span>
          <kbd className="rounded border border-slate-950/25 bg-slate-950/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/85">
            N
          </kbd>
        </button>

        {/* Exact 2 primary views: Now & Plan */}
        <nav aria-label="Primary views" className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectView("now")}
            aria-current={activeView === "now" ? "page" : undefined}
            className={`flex min-h-[40px] w-full cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeView === "now"
                ? "border-orange-500/45 bg-orange-500/15 text-orange-200"
                : "border-transparent text-slate-400 hover:border-slate-800 hover:bg-[#0f1522] hover:text-slate-200"
            }`}
          >
            <Zap className="h-4 w-4" />
            <span>Now</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView("plan")}
            aria-current={activeView === "plan" ? "page" : undefined}
            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeView === "plan"
                ? "border-orange-500/45 bg-orange-500/15 text-orange-200"
                : "border-transparent text-slate-400 hover:border-slate-800 hover:bg-[#0f1522] hover:text-slate-200"
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <LayoutList className="h-4 w-4" />
              <span>Plan</span>
            </span>
            <span className="rounded bg-black/35 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-300">
              {openActionableCount}
            </span>
          </button>
        </nav>

        {/* Direct Campfire Trigger */}
        <div className="border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={onOpenCampfire}
            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              isCampfireEvening
                ? "border-amber-500/45 bg-amber-500/15 text-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.12)] hover:bg-amber-500/20"
                : "border-slate-800/90 bg-[#0d121d] text-slate-300 hover:border-amber-500/35 hover:text-amber-200"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles
                className={`h-4 w-4 ${
                  isCampfireEvening ? "text-amber-300" : "text-amber-400/80"
                }`}
              />
              <span>Campfire</span>
            </span>
            {isCampfireEvening && (
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]"
              />
            )}
          </button>
        </div>
      </div>

      {/* Footer: Settings & Sign Out */}
      <div className="space-y-1.5 border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-md border border-slate-800/90 bg-[#101622] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-amber-500/40 hover:text-orange-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-md border border-slate-800/90 bg-[#101622] px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

export function MobileDock({
  activeView,
  onSelectView,
  openActionableCount = 0,
  isCampfireEvening = false,
  onOpenQuickDrop,
  onOpenCampfire,
}) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 lg:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-1.5 rounded-full border border-slate-700/75 bg-[#0b101a]/95 p-1.5 shadow-2xl shadow-black/85 backdrop-blur-xl">
        {/* 2 Primary Views */}
        <div
          role="tablist"
          aria-label="Primary views"
          className="grid min-w-0 flex-1 grid-cols-2 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "now"}
            onClick={() => onSelectView("now")}
            className={`inline-flex min-h-[42px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeView === "now"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-100"
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Now</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "plan"}
            onClick={() => onSelectView("plan")}
            className={`inline-flex min-h-[42px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeView === "plan"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-100"
            }`}
          >
            <LayoutList className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Plan</span>
            <span className="shrink-0 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] tabular-nums">
              {openActionableCount}
            </span>
          </button>
        </div>

        {/* Direct Action: Campfire */}
        <button
          type="button"
          onClick={onOpenCampfire}
          aria-label="Campfire Check-in"
          title="Campfire Check-in"
          className={`relative inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
            isCampfireEvening
              ? "border-amber-400/55 bg-amber-500/20 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.28)]"
              : "border-slate-700/80 bg-[#101622] text-amber-300/80 hover:border-amber-500/40 hover:text-amber-200"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          {isCampfireEvening && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-amber-400"
            />
          )}
        </button>

        {/* Direct Action: Quick-Drop */}
        <button
          type="button"
          onClick={onOpenQuickDrop}
          aria-label="Quick-Drop"
          title="Quick-Drop"
          className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-orange-400/50 bg-orange-600 text-slate-950 shadow-lg shadow-orange-950/50 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <Plus className="h-5 w-5" strokeWidth={2.25} />
        </button>
      </div>
    </nav>
  );
}
