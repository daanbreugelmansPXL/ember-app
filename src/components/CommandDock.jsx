import { Compass, ListTodo, Plus } from "lucide-react";

export function CommandDock({
  activeMode,
  onSelectMode,
  openActionableCount = 0,
  onOpenCreate,
}) {
  return (
    <nav
      aria-label="Command dock"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-30 lg:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-sm items-center justify-between gap-2 rounded-full border border-slate-700/75 bg-[#0b101a]/90 p-1.5 shadow-2xl shadow-black/85 backdrop-blur-xl">
        <div
          role="tablist"
          aria-label="Workspace mode"
          className="grid flex-1 grid-cols-2 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "cockpit"}
            onClick={() => onSelectMode("cockpit")}
            className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeMode === "cockpit"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-100"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Cockpit</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "questLog"}
            onClick={() => onSelectMode("questLog")}
            className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
              activeMode === "questLog"
                ? "bg-orange-500/20 text-orange-200 ring-1 ring-inset ring-orange-500/40"
                : "text-slate-400 hover:text-slate-100"
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" />
            <span>Quest Log</span>
            <span className="rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] tabular-nums">
              {openActionableCount}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          aria-label="New Task"
          title="New Task"
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-orange-400/50 bg-orange-600 text-slate-950 shadow-lg shadow-orange-950/50 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <Plus className="h-5 w-5" strokeWidth={2.25} />
        </button>
      </div>
    </nav>
  );
}
