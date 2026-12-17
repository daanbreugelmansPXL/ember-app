export const TASK_SIZES = ["XS", "S", "M", "L"];

export const SIZE_DURATIONS = {
  XS: 15,
  S: 30,
  M: 60,
  L: 120,
};

export const TASK_PRIORITIES = ["low", "normal", "high"];

export const PRIORITY_LABELS = {
  low: "Low",
  normal: "Normal",
  high: "High",
};

export const PRIORITY_RANK = {
  high: 2,
  normal: 1,
  low: 0,
};

export function normalizePriority(value) {
  if (typeof value !== "string") return "normal";
  const lower = value.trim().toLowerCase();
  if (lower === "high" || lower === "normal" || lower === "low") {
    return lower;
  }
  return "normal";
}

function pad2(num) {
  return String(num).padStart(2, "0");
}

export function getTaskDuration(task) {
  return SIZE_DURATIONS[task?.size] ?? 60;
}

export function buildSubtaskMetrics(allTasks = []) {
  const metrics = new Map();
  for (const task of allTasks) {
    if (!task || !task.parentId) continue;
    let entry = metrics.get(task.parentId);
    if (!entry) {
      entry = { total: 0, done: 0, open: 0, remainingMinutes: 0 };
      metrics.set(task.parentId, entry);
    }
    entry.total += 1;
    if (task.completed) {
      entry.done += 1;
    } else {
      entry.open += 1;
      entry.remainingMinutes += getTaskDuration(task);
    }
  }
  return metrics;
}

export function getParentIdsWithSubtasks(allTasks = []) {
  const parentIds = new Set();
  for (const task of allTasks) {
    if (task?.parentId) {
      parentIds.add(task.parentId);
    }
  }
  return parentIds;
}

export function isActionableTask(task, parentIdsWithSubtasks) {
  if (!task) return false;
  if (!task.parentId && parentIdsWithSubtasks?.has(task.id)) {
    return false;
  }
  return true;
}

export function getEffectiveTaskMinutes(task, subtaskMetrics) {
  if (!task) return 0;
  if (!task.parentId && subtaskMetrics) {
    const metrics = subtaskMetrics.get(task.id);
    if (metrics && metrics.total > 0) {
      return metrics.remainingMinutes;
    }
  }
  return getTaskDuration(task);
}

export function formatMinutes(totalMinutes) {
  if (totalMinutes === 1440) return "24:00";
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${pad2(hours)}:${pad2(mins)}`;
}

export function formatDurationLabel(minutes) {
  if (!minutes || minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatHoursCompact(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0h";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.round((minutes / 60) * 10) / 10;
  return `${hours}h`;
}

export function formatHoursSigned(minutes) {
  if (!Number.isFinite(minutes)) return "0h";
  const roundedHours = Math.round((minutes / 60) * 10) / 10;
  if (Object.is(roundedHours, -0) || roundedHours === 0) return "+0h";
  return roundedHours > 0 ? `+${roundedHours}h` : `${roundedHours}h`;
}

const dateFormatterCache = new Map();
const dateTimeFormatterCache = new Map();

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timeZone.trim() });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimeZone() {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (isValidTimeZone(resolved)) return resolved;
  } catch {
    // Fallback below if Intl is unavailable
  }
  return "UTC";
}

export function resolveTimeZone(timeZone) {
  return isValidTimeZone(timeZone) ? timeZone.trim() : getBrowserTimeZone();
}

function getDateFormatter(timeZone) {
  const tz = resolveTimeZone(timeZone);
  if (!dateFormatterCache.has(tz)) {
    dateFormatterCache.set(
      tz,
      new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
    );
  }
  return dateFormatterCache.get(tz);
}

function getDateTimeFormatter(timeZone) {
  const tz = resolveTimeZone(timeZone);
  if (!dateTimeFormatterCache.has(tz)) {
    dateTimeFormatterCache.set(
      tz,
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      })
    );
  }
  return dateTimeFormatterCache.get(tz);
}

export function getDateStringForTimestamp(timestampMs, timeZone) {
  if (typeof timestampMs !== "number" || !Number.isFinite(timestampMs)) {
    return "";
  }
  return getDateFormatter(timeZone).format(new Date(timestampMs));
}

export function getTodayDateString(timeZone) {
  return getDateStringForTimestamp(Date.now(), timeZone);
}

export function isTimestampToday(timestampMs, timeZone) {
  if (
    typeof timestampMs !== "number" ||
    !Number.isFinite(timestampMs) ||
    timestampMs <= 0
  ) {
    return false;
  }
  const tz = resolveTimeZone(timeZone);
  return getDateStringForTimestamp(timestampMs, tz) === getTodayDateString(tz);
}

export function addDaysToDateString(dateStr, days) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const year = utc.getUTCFullYear();
  const month = pad2(utc.getUTCMonth() + 1);
  const day = pad2(utc.getUTCDate());
  return `${year}-${month}-${day}`;
}

export function diffDateDays(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return 0;
  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const [ey, em, ed] = endDateStr.split("-").map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86400000);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatWeekdayShortDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function getTimeZoneOffsetMinutes(utcMs, timeZone) {
  const parts = getDateTimeFormatter(timeZone).formatToParts(new Date(utcMs));
  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const asUtcMs = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    hour,
    map.minute,
    map.second
  );
  return Math.round((asUtcMs - utcMs) / 60000);
}

export function toZonedRfc3339(dateStr, minutesFromMidnight, timeZone) {
  const tz = resolveTimeZone(timeZone);
  const dayOffset = Math.floor(minutesFromMidnight / 1440);
  const effectiveDate =
    dayOffset !== 0 ? addDaysToDateString(dateStr, dayOffset) : dateStr;
  const mins = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;

  const [y, m, d] = effectiveDate.split("-").map(Number);
  const localAsUtcMs = Date.UTC(y, m - 1, d, hours, minutes, 0);
  const firstOffset = getTimeZoneOffsetMinutes(localAsUtcMs, tz);
  const refinedUtcMs = localAsUtcMs - firstOffset * 60000;
  const exactOffset = getTimeZoneOffsetMinutes(refinedUtcMs, tz);

  const sign = exactOffset >= 0 ? "+" : "-";
  const absOffset = Math.abs(exactOffset);
  const offHours = pad2(Math.floor(absOffset / 60));
  const offMinutes = pad2(absOffset % 60);

  return `${effectiveDate}T${pad2(hours)}:${pad2(minutes)}:00${sign}${offHours}:${offMinutes}`;
}

export function compareTasksForDisplay(a, b) {
  const hasDeadlineA = Boolean(a.deadline);
  const hasDeadlineB = Boolean(b.deadline);
  if (hasDeadlineA !== hasDeadlineB) return hasDeadlineA ? -1 : 1;

  if (hasDeadlineA && a.deadline !== b.deadline) {
    return a.deadline < b.deadline ? -1 : 1;
  }

  const prioA = PRIORITY_RANK[normalizePriority(a.priority)];
  const prioB = PRIORITY_RANK[normalizePriority(b.priority)];
  if (prioA !== prioB) return prioB - prioA;

  const createdDiff = (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0);
  if (createdDiff !== 0) return createdDiff;
  return String(a.id || "").localeCompare(String(b.id || ""));
}

export function groupTasksWithSubtasks(tasks) {
  const nodeMap = new Map();
  const nodes = tasks.map((task) => {
    const node = { ...task, subtasks: [] };
    nodeMap.set(task.id, node);
    return node;
  });

  const roots = [];
  for (const node of nodes) {
    const parentNode = node.parentId ? nodeMap.get(node.parentId) : null;
    if (parentNode && parentNode.id !== node.id) {
      parentNode.subtasks.push(node);
    } else {
      roots.push(node);
    }
  }

  roots.sort(compareTasksForDisplay);
  for (const node of nodes) {
    if (node.subtasks.length > 1) {
      node.subtasks.sort((a, b) => {
        if (Boolean(a.completed) !== Boolean(b.completed)) {
          return a.completed ? 1 : -1;
        }
        return compareTasksForDisplay(a, b);
      });
    }
  }

  return roots;
}
