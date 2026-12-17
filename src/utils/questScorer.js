import {
  PRIORITY_RANK,
  SIZE_DURATIONS,
  diffDateDays,
  formatShortDate,
  getTodayDateString,
  normalizePriority,
} from "./schedule.js";

export const ENERGY_FILTERS = [
  { id: "all", label: "All" },
  { id: "deep", label: "Deep Focus" },
  { id: "quick", label: "Quick Wins" },
];

export function matchesEnergyFilter(task, energyFilter = "all") {
  if (energyFilter === "deep") {
    return task?.size === "M" || task?.size === "L";
  }
  if (energyFilter === "quick") {
    return task?.size === "XS" || task?.size === "S";
  }
  return true;
}

export function getRadarSummary(radarData) {
  const deadlines = Array.isArray(radarData?.deadlines)
    ? radarData.deadlines
    : [];

  let bindingDeadline = null;
  for (const dl of deadlines) {
    if (
      !bindingDeadline ||
      dl.bufferMinutes < bindingDeadline.bufferMinutes
    ) {
      bindingDeadline = dl;
    }
  }

  return {
    status: radarData?.overallStatus || "Safe",
    bindingDeadline,
    bufferMinutes: bindingDeadline ? bindingDeadline.bufferMinutes : null,
    todayUsableMinutes: radarData?.days?.[0]?.usableFocusMinutes ?? 0,
    nextFreeSlot: radarData?.days?.[0]?.freeSlots?.[0] || null,
  };
}

function computeDeadlineScore(effectiveDeadline, todayStr, deadlineStatusMap) {
  if (!effectiveDeadline) return { score: 0, daysUntil: null };

  const daysUntil = diffDateDays(todayStr, effectiveDeadline);
  let base;
  if (daysUntil < 0) {
    base = 110 + Math.min(40, Math.abs(daysUntil) * 10);
  } else if (daysUntil === 0) {
    base = 100;
  } else if (daysUntil === 1) {
    base = 85;
  } else if (daysUntil <= 3) {
    base = 72 - (daysUntil - 2) * 8;
  } else if (daysUntil <= 7) {
    base = 54 - (daysUntil - 4) * 6;
  } else if (daysUntil <= 14) {
    base = 30 - (daysUntil - 8) * 2;
  } else {
    base = Math.max(8, 16 - Math.floor((daysUntil - 14) / 3));
  }

  const deadlineStatus = deadlineStatusMap.get(effectiveDeadline);
  const bufferBoost =
    deadlineStatus === "Critical"
      ? 30
      : deadlineStatus === "Tight"
        ? 15
        : 0;

  return { score: base + bufferBoost, daysUntil };
}

function buildReasonTag({
  effectiveDeadline,
  daysUntil,
  waitingDays,
  priority,
  fitsNextSlot,
}) {
  if (effectiveDeadline) {
    if (daysUntil < 0) return `Overdue ${Math.abs(daysUntil)}d`;
    if (daysUntil === 0) return "Due today";
    if (daysUntil === 1) return "Due tomorrow";
    if (daysUntil <= 14) return `Due in ${daysUntil}d`;
    return `Due ${formatShortDate(effectiveDeadline)}`;
  }

  if (waitingDays >= 2) return `Waiting ${waitingDays}d`;
  if (priority === "high") return "High priority";
  if (fitsNextSlot) return "Fits next slot";
  return "Flexible";
}

export function scoreQuestCandidates({
  tasks = [],
  radarData = null,
  selectedCategory = "ALL",
  energyFilter = "all",
  nowMs = Date.now(),
} = {}) {
  const taskById = new Map();
  const openSubtaskCountByParent = new Map();

  for (const task of tasks) {
    if (!task) continue;
    taskById.set(task.id, task);
    if (!task.completed && task.parentId) {
      openSubtaskCountByParent.set(
        task.parentId,
        (openSubtaskCountByParent.get(task.parentId) || 0) + 1
      );
    }
  }

  const deadlineStatusMap = new Map(
    (radarData?.deadlines || []).map((dl) => [dl.date, dl.status])
  );
  const todayStr = radarData?.todayStr || getTodayDateString();
  const todayFreeSlots = radarData?.days?.[0]?.freeSlots || [];
  const nextFreeSlot = todayFreeSlots[0] || null;

  const candidates = [];

  for (const task of tasks) {
    if (!task || task.completed) continue;

    // Exclude parent containers that still have open subtasks
    if (!task.parentId && (openSubtaskCountByParent.get(task.id) || 0) > 0) {
      continue;
    }

    if (selectedCategory !== "ALL" && task.category !== selectedCategory) {
      continue;
    }

    if (!matchesEnergyFilter(task, energyFilter)) {
      continue;
    }

    const parentTask = task.parentId ? taskById.get(task.parentId) || null : null;
    const effectiveDeadline =
      task.deadline ||
      (parentTask && !parentTask.completed ? parentTask.deadline || null : null);
    const durationMinutes = SIZE_DURATIONS[task.size] ?? 60;
    const priority = normalizePriority(task.priority);

    const { score: deadlineScore, daysUntil } = computeDeadlineScore(
      effectiveDeadline,
      todayStr,
      deadlineStatusMap
    );

    const priorityScore =
      priority === "high" ? 28 : priority === "normal" ? 10 : 0;

    const waitingDays =
      !effectiveDeadline && task.createdAtMs > 0
        ? Math.max(0, Math.floor((nowMs - task.createdAtMs) / 86400000))
        : 0;
    const agingScore = !effectiveDeadline ? Math.min(48, waitingDays * 7) : 0;

    const fitsNextSlot = Boolean(
      nextFreeSlot && durationMinutes <= nextFreeSlot.durationMinutes
    );
    const fitsToday =
      fitsNextSlot ||
      todayFreeSlots.some((slot) => durationMinutes <= slot.durationMinutes);
    const slotMatchScore = fitsNextSlot ? 10 : fitsToday ? 3 : 0;

    const totalScore =
      deadlineScore + priorityScore + agingScore + slotMatchScore;

    const reasonTag = buildReasonTag({
      effectiveDeadline,
      daysUntil,
      waitingDays,
      priority,
      fitsNextSlot,
    });

    candidates.push({
      task,
      parentTitle: parentTask?.title || null,
      effectiveDeadline,
      durationMinutes,
      priority,
      waitingDays,
      fitsNextSlot,
      totalScore,
      reasonTag,
    });
  }

  candidates.sort((a, b) => {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    const hasDlA = Boolean(a.effectiveDeadline);
    const hasDlB = Boolean(b.effectiveDeadline);
    if (hasDlA !== hasDlB) return hasDlA ? -1 : 1;
    if (hasDlA && a.effectiveDeadline !== b.effectiveDeadline) {
      return a.effectiveDeadline < b.effectiveDeadline ? -1 : 1;
    }
    const prioDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
    if (prioDiff !== 0) return prioDiff;
    const createdDiff = (a.task.createdAtMs ?? 0) - (b.task.createdAtMs ?? 0);
    if (createdDiff !== 0) return createdDiff;
    return String(a.task.id || "").localeCompare(String(b.task.id || ""));
  });

  return { candidates, nextFreeSlot };
}

export function selectTopQuests(params = {}) {
  const { candidates, nextFreeSlot } = scoreQuestCandidates(params);
  const overallStatus = params.radarData?.overallStatus || "Safe";

  if (candidates.length <= 2) {
    return {
      quests: candidates,
      totalCandidates: candidates.length,
      nextFreeSlot,
    };
  }

  const picked = [candidates[0], candidates[1]];
  const remaining = candidates.slice(2);

  let third = remaining[0];
  if (overallStatus !== "Critical") {
    const noDeadlineCandidate = remaining.find((c) => !c.effectiveDeadline);
    if (noDeadlineCandidate) {
      third = noDeadlineCandidate;
    } else {
      const quickOrHighCandidate = remaining.find(
        (c) =>
          c.task.size === "XS" ||
          c.task.size === "S" ||
          c.priority === "high"
      );
      if (quickOrHighCandidate) {
        third = quickOrHighCandidate;
      }
    }
  }

  picked.push(third);

  return {
    quests: picked,
    totalCandidates: candidates.length,
    nextFreeSlot,
  };
}
