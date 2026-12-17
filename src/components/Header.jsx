import { Flame, LogOut, Settings } from "lucide-react";

export function Header({ user, profile, onOpenSettings, onLogout }) {
  const displayName = profile?.displayName || user?.displayName || "Adventurer";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#0a0e16]/90 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        {/* Brand */}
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

        {/* Settings & Sign Out */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Account Settings"
            className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-md border border-slate-700/80 bg-[#101622] text-slate-300 transition-colors hover:border-amber-500/40 hover:bg-slate-800/80 hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign Out"
            title="Sign Out"
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#101622] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
