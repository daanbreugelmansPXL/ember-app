import {
  SIZE_DURATIONS,
  addDaysToDateString,
  formatHoursSigned,
  formatMinutes,
  formatShortDate,
  resolveTimeZone,
} from "./schedule.js";

const TIME_PATTERN = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/;
const formatterCache = new Map();

function getZonedFormatter(timeZone) {
  const tz = resolveTimeZone(timeZone);
  if (!formatterCache.has(tz)) {
    formatterCache.set(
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
  return formatterCache.get(tz);
}

function pad2(num) {
  return String(num).padStart(2, "0");
}

export function parseTimeToMinutes(timeStr) {
  if (typeof timeStr !== "string" || !TIME_PATTERN.test(timeStr)) return null;
  if (timeStr === "24:00") return 1440;
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function ceilToQuarterHour(exactMinutes) {
  if (!Number.isFinite(exactMinutes)) return 0;
  return Math.ceil(exactMinutes / 15) * 15;
}

export function getZonedDateParts(date = new Date(), timeZone) {
  const tz = resolveTimeZone(timeZone);
  const parts = getZonedFormatter(tz).formatToParts(date);
  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  const hours = map.hour === 24 ? 0 : map.hour;
  const dateStr = `${map.year}-${pad2(map.month)}-${pad2(map.day)}`;
  const exactMinutes = hours * 60 + map.minute + map.second / 60;
  return {
    dateStr,
    hours,
    minutes: map.minute,
    seconds: map.second,
    exactMinutes,
  };
}

function getZoneOffsetMinutes(utcMs, timeZone) {
  const tz = resolveTimeZone(timeZone);
  const parts = getZonedFormatter(tz).formatToParts(new Date(utcMs));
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

export function zonedLocalToUtcMs(
  dateStr,
  minutesFromMidnight,
  timeZone
) {
  const tz = resolveTimeZone(timeZone);
  const dayOffset = Math.floor(minutesFromMidnight / 1440);
  const effectiveDate =
    dayOffset !== 0 ? addDaysToDateString(dateStr, dayOffset) : dateStr;
  const mins = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;

  const [y, m, d] = effectiveDate.split("-").map(Number);
  const localAsUtcMs = Date.UTC(y, m - 1, d, hours, minutes, 0);
  const firstOffset = getZoneOffsetMinutes(localAsUtcMs, tz);
  const refinedUtcMs = localAsUtcMs - firstOffset * 60000;
  const exactOffset = getZoneOffsetMinutes(refinedUtcMs, tz);
  return localAsUtcMs - exactOffset * 60000;
}

export function isOnlineEvent(event, onlineKeywords = []) {
  if (!event || !Array.isArray(onlineKeywords) || onlineKeywords.length === 0) {
    return false;
  }
  const haystack = `${event.summary || ""} ${event.location || ""}`.toLowerCase();
  if (!haystack.trim()) return false;

  for (const rawKw of onlineKeywords) {
    if (typeof rawKw !== "string") continue;
    const kw = rawKw.trim().toLowerCase();
    if (kw && haystack.includes(kw)) {
      return true;
    }
  }
  return false;
}

export function mergeIntervals(intervals) {
  if (!Array.isArray(intervals) || intervals.length === 0) return [];

  const valid = intervals
    .filter(
      (item) =>
        item &&
        Number.isFinite(item.startMin) &&
        Number.isFinite(item.endMin) &&
        item.endMin > item.startMin
    )
    .map((item) => ({ startMin: item.startMin, endMin: item.endMin }))
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (valid.length === 0) return [];

  const merged = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const current = valid[i];
    const last = merged[merged.length - 1];
    if (current.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, current.endMin);
    } else {
      merged.push(current);
    }
  }
  return merged;
}

function mergeLabeledIntervals(intervals) {
  if (!Array.isArray(intervals) || intervals.length === 0) return [];

  const valid = intervals
    .filter(
      (item) =>
        item &&
        Number.isFinite(item.startMin) &&
        Number.isFinite(item.endMin) &&
        item.endMin > item.startMin
    )
    .map((item) => ({
      startMin: item.startMin,
      endMin: item.endMin,
      labels: item.label ? [item.label] : [],
    }))
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (valid.length === 0) return [];

  const merged = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const current = valid[i];
    const last = merged[merged.length - 1];
    if (current.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, current.endMin);
      for (const lbl of current.labels) {
        if (lbl && !last.labels.includes(lbl)) {
          last.labels.push(lbl);
        }
      }
    } else {
      merged.push(current);
    }
  }

  return merged.map((item) => ({
    startMin: item.startMin,
    endMin: item.endMin,
    startLabel: formatMinutes(item.startMin),
    endLabel: formatMinutes(item.endMin),
    durationMinutes: item.endMin - item.startMin,
    labels: item.labels,
    label: item.labels.join(" · "),
  }));
}

function deductDurationFromFreeSlots(freeSlots, durationMinutes) {
  if (!durationMinutes || durationMinutes <= 0 || freeSlots.length === 0) {
    return freeSlots;
  }

  let remainingToDeduct = durationMinutes;
  const updated = [];

  for (const slot of freeSlots) {
    if (remainingToDeduct <= 0) {
      updated.push(slot);
      continue;
    }

    if (slot.durationMinutes <= remainingToDeduct) {
      remainingToDeduct -= slot.durationMinutes;
      continue;
    }

    const nextStartMin = slot.startMin + remainingToDeduct;
    remainingToDeduct = 0;
    updated.push({
      startMin: nextStartMin,
      endMin: slot.endMin,
      startLabel: formatMinutes(nextStartMin),
      endLabel: slot.endLabel,
      durationMinutes: slot.endMin - nextStartMin,
    });
  }

  return updated;
}

function resolveIntervalMinutes(block) {
  if (!block || typeof block !== "object") return null;
  const startMin =
    typeof block.startMin === "number"
      ? block.startMin
      : parseTimeToMinutes(block.start);
  const endMin =
    typeof block.endMin === "number"
      ? block.endMin
      : parseTimeToMinutes(block.end);
  if (
    startMin === null ||
    endMin === null ||
    !Number.isFinite(startMin) ||
    !Number.isFinite(endMin) ||
    endMin <= startMin
  ) {
    return null;
  }
  return { startMin, endMin };
}

export function computeDailyAvailability({
  events = [],
  settings = {},
  simulatedBlock = null,
  simulatedBlocks = [],
  now = new Date(),
  days = 14,
  timeZone,
} = {}) {
  const tz = resolveTimeZone(timeZone || settings?.timeZone);
  const activeStartMin = parseTimeToMinutes(settings.activeStart) ?? 540;
  const activeEndMin = parseTimeToMinutes(settings.activeEnd) ?? 1320;
  const rawCap = Number(settings.maxFocusCapMinutes);
  const maxFocusCapMinutes = Number.isFinite(rawCap)
    ? Math.max(0, Math.round(rawCap))
    : 300;
  const rawMinSlot = Number(settings.minFocusSlotMinutes);
  const minFocusSlotMinutes = Number.isFinite(rawMinSlot)
    ? Math.max(5, Math.min(120, Math.round(rawMinSlot)))
    : 30;

  const restBlocks = Array.isArray(settings.restBlocks) ? settings.restBlocks : [];
  const onlineKeywords = Array.isArray(settings.onlineKeywords)
    ? settings.onlineKeywords
    : [];
  const calendarRules =
    settings.calendarRules && typeof settings.calendarRules === "object"
      ? settings.calendarRules
      : {};

  const simList = [
    ...(Array.isArray(simulatedBlocks) ? simulatedBlocks : []),
    ...(simulatedBlock ? [simulatedBlock] : []),
  ];

  const { dateStr: todayStr, exactMinutes: nowExactMinutes } = getZonedDateParts(
    now,
    tz
  );

  const eventSpans = [];
  for (const ev of events) {
    if (!ev) continue;
    const startMs = Date.parse(ev.startDateTime || ev.start?.dateTime);
    const endMs = Date.parse(ev.endDateTime || ev.end?.dateTime);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      continue;
    }

    const calRule = calendarRules[ev.calendarId];
    const online = isOnlineEvent(ev, onlineKeywords);
    const rawTravel = ev.travelMinutes ?? calRule?.travelMinutes ?? 0;
    const travelMin = online
      ? 0
      : Math.max(0, Math.round(Number(rawTravel) || 0));
    const blockGaps = Boolean(calRule?.blockGaps ?? ev.blockGaps);

    eventSpans.push({
      calendarId: ev.calendarId || "primary",
      summary: typeof ev.summary === "string" ? ev.summary.trim() : "",
      startMs,
      endMs,
      effectiveStartMs: startMs - travelMin * 60000,
      effectiveEndMs: endMs + travelMin * 60000,
      travelMin,
      online,
      blockGaps,
    });
  }

  const dailyResults = [];

  for (let i = 0; i < days; i++) {
    const dateStr = addDaysToDateString(todayStr, i);
    const windowStartMin =
      i === 0
        ? Math.max(activeStartMin, ceilToQuarterHour(nowExactMinutes))
        : activeStartMin;
    const windowEndMin = activeEndMin;

    const dayStartMs = zonedLocalToUtcMs(dateStr, 0, tz);
    const dayEndMs = zonedLocalToUtcMs(
      addDaysToDateString(dateStr, 1),
      0,
      tz
    );

    const rawCalendarBusy = [];
    const blockGapsGroups = new Map();

    for (const span of eventSpans) {
      if (span.effectiveEndMs <= dayStartMs || span.effectiveStartMs >= dayEndMs) {
        continue;
      }
      const clippedStartMs = Math.max(span.effectiveStartMs, dayStartMs);
      const clippedEndMs = Math.min(span.effectiveEndMs, dayEndMs);
      const startMin = Math.floor((clippedStartMs - dayStartMs) / 60000);
      const endMin = Math.ceil((clippedEndMs - dayStartMs) / 60000);

      if (span.blockGaps && !span.online) {
        if (!blockGapsGroups.has(span.calendarId)) {
          blockGapsGroups.set(span.calendarId, []);
        }
        blockGapsGroups.get(span.calendarId).push({
          startMin,
          endMin,
          summary: span.summary,
          travelMin: span.travelMin,
        });
      } else {
        const baseTitle = span.summary || "Calendar event";
        const label =
          span.travelMin > 0 ? `${baseTitle} (+ travel)` : baseTitle;
        rawCalendarBusy.push({ startMin, endMin, label });
      }
    }

    for (const [, group] of blockGapsGroups.entries()) {
      if (group.length === 0) continue;
      group.sort((a, b) => a.startMin - b.startMin);
      const groupStart = Math.min(...group.map((g) => g.startMin));
      const groupEnd = Math.max(...group.map((g) => g.endMin));
      const firstTitle = group[0].summary || "Schedule";
      const hasTravel = group.some((g) => g.travelMin > 0);
      const label =
        group.length === 1
          ? `${firstTitle}${hasTravel ? " (+ travel)" : ""}`
          : `${firstTitle} + ${group.length - 1} more (gaps blocked${
              hasTravel ? ", + travel" : ""
            })`;
      rawCalendarBusy.push({ startMin: groupStart, endMin: groupEnd, label });
    }

    const calendarBusyBlocks = mergeLabeledIntervals(
      rawCalendarBusy
        .map((interval) => ({
          startMin: Math.max(0, interval.startMin),
          endMin: Math.min(1440, interval.endMin),
          label: interval.label,
        }))
        .filter((interval) => interval.endMin > interval.startMin)
    );

    if (windowEndMin <= windowStartMin) {
      dailyResults.push({
        date: dateStr,
        isToday: i === 0,
        windowStartMin,
        windowEndMin,
        calendarBusyBlocks,
        restBusyBlocks: [],
        busyIntervals: [],
        freeSlots: [],
        ignoredShortSlots: [],
        minFocusSlotMinutes,
        rawFreeMinutes: 0,
        usableFocusMinutes: 0,
        isCapped: false,
      });
      continue;
    }

    const rawRestBusy = [];
    for (const rest of restBlocks) {
      const interval = resolveIntervalMinutes(rest);
      if (interval) {
        rawRestBusy.push({
          ...interval,
          label: rest.label || "Rest",
        });
      }
    }

    const restBusyBlocks = mergeLabeledIntervals(
      rawRestBusy
        .map((interval) => ({
          startMin: Math.max(windowStartMin, interval.startMin),
          endMin: Math.min(windowEndMin, interval.endMin),
          label: interval.label,
        }))
        .filter((interval) => interval.endMin > interval.startMin)
    );

    const rawBusy = [...rawCalendarBusy, ...rawRestBusy];

    let durationOnlySimMinutes = 0;
    for (const sim of simList) {
      if (!sim || sim.date !== dateStr) continue;
      const interval = resolveIntervalMinutes(sim);
      if (interval) {
        rawBusy.push({
          ...interval,
          label: sim.label || "Simulated shift",
        });
      } else if (
        typeof sim.durationMinutes === "number" &&
        Number.isFinite(sim.durationMinutes) &&
        sim.durationMinutes > 0
      ) {
        durationOnlySimMinutes += Math.round(sim.durationMinutes);
      }
    }

    const clippedBusy = rawBusy
      .map((interval) => ({
        startMin: Math.max(windowStartMin, interval.startMin),
        endMin: Math.min(windowEndMin, interval.endMin),
        label: interval.label,
      }))
      .filter((interval) => interval.endMin > interval.startMin);

    const busyIntervals = mergeLabeledIntervals(clippedBusy);

    let candidateSlots = [];
    let cursor = windowStartMin;
    for (const busy of busyIntervals) {
      if (busy.startMin > cursor) {
        candidateSlots.push({
          startMin: cursor,
          endMin: busy.startMin,
          startLabel: formatMinutes(cursor),
          endLabel: formatMinutes(busy.startMin),
          durationMinutes: busy.startMin - cursor,
        });
      }
      cursor = Math.max(cursor, busy.endMin);
    }
    if (cursor < windowEndMin) {
      candidateSlots.push({
        startMin: cursor,
        endMin: windowEndMin,
        startLabel: formatMinutes(cursor),
        endLabel: formatMinutes(windowEndMin),
        durationMinutes: windowEndMin - cursor,
      });
    }

    if (durationOnlySimMinutes > 0) {
      candidateSlots = deductDurationFromFreeSlots(
        candidateSlots,
        durationOnlySimMinutes
      );
    }

    const freeSlots = [];
    const ignoredShortSlots = [];
    for (const slot of candidateSlots) {
      if (slot.durationMinutes >= minFocusSlotMinutes) {
        freeSlots.push(slot);
      } else {
        ignoredShortSlots.push(slot);
      }
    }

    const rawFreeMinutes = freeSlots.reduce(
      (sum, slot) => sum + slot.durationMinutes,
      0
    );
    const usableFocusMinutes = Math.min(rawFreeMinutes, maxFocusCapMinutes);

    dailyResults.push({
      date: dateStr,
      isToday: i === 0,
      windowStartMin,
      windowEndMin,
      calendarBusyBlocks,
      restBusyBlocks,
      busyIntervals,
      freeSlots,
      ignoredShortSlots,
      minFocusSlotMinutes,
      rawFreeMinutes,
      usableFocusMinutes,
      isCapped: rawFreeMinutes > usableFocusMinutes,
    });
  }

  return dailyResults;
}

export function getCountableOpenTasks(tasks = []) {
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

  const countable = [];
  for (const task of tasks) {
    if (!task || task.completed) continue;

    // Anti double-counting rule: if an open parent has open subtasks, count only the open subtasks.
    if (!task.parentId && (openSubtaskCountByParent.get(task.id) || 0) > 0) {
      continue;
    }

    const durationMinutes = SIZE_DURATIONS[task.size] ?? 60;
    const parentTask = task.parentId ? taskById.get(task.parentId) : null;
    const effectiveDeadline =
      task.deadline || (parentTask && !parentTask.completed ? parentTask.deadline || null : null);

    countable.push({
      task,
      durationMinutes,
      effectiveDeadline,
    });
  }

  return countable;
}

function computeBaselineDailyFocusCap(settings = {}) {
  const activeStartMin = parseTimeToMinutes(settings.activeStart) ?? 540;
  const activeEndMin = parseTimeToMinutes(settings.activeEnd) ?? 1320;
  if (activeEndMin <= activeStartMin) return 0;

  const rawCap = Number(settings.maxFocusCapMinutes);
  const maxFocusCapMinutes = Number.isFinite(rawCap)
    ? Math.max(0, Math.round(rawCap))
    : 300;
  const rawMinSlot = Number(settings.minFocusSlotMinutes);
  const minFocusSlotMinutes = Number.isFinite(rawMinSlot)
    ? Math.max(5, Math.min(120, Math.round(rawMinSlot)))
    : 30;

  const restBlocks = Array.isArray(settings.restBlocks) ? settings.restBlocks : [];
  const clippedRest = restBlocks
    .map(resolveIntervalMinutes)
    .filter(Boolean)
    .map((b) => ({
      startMin: Math.max(activeStartMin, b.startMin),
      endMin: Math.min(activeEndMin, b.endMin),
    }))
    .filter((b) => b.endMin > b.startMin);

  const mergedRest = mergeIntervals(clippedRest);
  let rawActiveMinutes = 0;
  let cursor = activeStartMin;
  for (const rest of mergedRest) {
    const gap = rest.startMin - cursor;
    if (gap >= minFocusSlotMinutes) {
      rawActiveMinutes += gap;
    }
    cursor = Math.max(cursor, rest.endMin);
  }
  const tailGap = activeEndMin - cursor;
  if (tailGap >= minFocusSlotMinutes) {
    rawActiveMinutes += tailGap;
  }

  return Math.min(rawActiveMinutes, maxFocusCapMinutes);
}

function diffDays(startDateStr, endDateStr) {
  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const [ey, em, ed] = endDateStr.split("-").map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86400000);
}

function classifyBufferStatus({
  isOverdue,
  bufferMinutes,
  cumulativeRequiredMinutes,
  availableFocusMinutes,
}) {
  if (isOverdue || bufferMinutes < 0) return "Critical";
  if (cumulativeRequiredMinutes === 0) return "Safe";

  const utilizationRatio =
    availableFocusMinutes > 0
      ? cumulativeRequiredMinutes / availableFocusMinutes
      : Infinity;

  if (utilizationRatio >= 0.75 || bufferMinutes <= 60) {
    return "Tight";
  }
  return "Safe";
}

export function computeDeadlineWorkloads(
  tasks = [],
  dailyAvailability = [],
  settings = {},
  todayStr
) {
  const countable = getCountableOpenTasks(tasks);
  const tasksByDeadline = new Map();
  let noDeadlineWorkMinutes = 0;
  let totalOpenWorkMinutes = 0;

  for (const entry of countable) {
    totalOpenWorkMinutes += entry.durationMinutes;
    if (!entry.effectiveDeadline) {
      noDeadlineWorkMinutes += entry.durationMinutes;
      continue;
    }
    if (!tasksByDeadline.has(entry.effectiveDeadline)) {
      tasksByDeadline.set(entry.effectiveDeadline, []);
    }
    tasksByDeadline.get(entry.effectiveDeadline).push(entry);
  }

  const sortedDeadlines = Array.from(tasksByDeadline.keys()).sort();
  const lastRadarDate =
    dailyAvailability.length > 0
      ? dailyAvailability[dailyAvailability.length - 1].date
      : todayStr;
  const baselineDailyCap = computeBaselineDailyFocusCap(settings);

  let cumulativeRequiredMinutes = 0;
  const deadlines = [];

  for (const deadlineDate of sortedDeadlines) {
    const entries = tasksByDeadline.get(deadlineDate) || [];
    const requiredOnDateMinutes = entries.reduce(
      (sum, entry) => sum + entry.durationMinutes,
      0
    );
    cumulativeRequiredMinutes += requiredOnDateMinutes;

    const isOverdue = Boolean(todayStr && deadlineDate < todayStr);
    const beyondHorizon = Boolean(lastRadarDate && deadlineDate > lastRadarDate);

    let availableFocusMinutes = 0;
    if (!isOverdue) {
      for (const day of dailyAvailability) {
        if (day.date <= deadlineDate) {
          availableFocusMinutes += day.usableFocusMinutes;
        }
      }
      if (beyondHorizon && lastRadarDate) {
        const extraDays = Math.max(0, diffDays(lastRadarDate, deadlineDate));
        availableFocusMinutes += extraDays * baselineDailyCap;
      }
    }

    const bufferMinutes = availableFocusMinutes - cumulativeRequiredMinutes;
    const utilizationRatio =
      availableFocusMinutes > 0
        ? cumulativeRequiredMinutes / availableFocusMinutes
        : cumulativeRequiredMinutes > 0
          ? Infinity
          : 0;

    const status = classifyBufferStatus({
      isOverdue,
      bufferMinutes,
      cumulativeRequiredMinutes,
      availableFocusMinutes,
    });

    deadlines.push({
      date: deadlineDate,
      isOverdue,
      beyondHorizon,
      tasksDueOnDate: entries.map((e) => e.task),
      taskCountOnDate: entries.length,
      requiredOnDateMinutes,
      cumulativeRequiredMinutes,
      availableFocusMinutes,
      bufferMinutes,
      utilizationRatio,
      status,
    });
  }

  return {
    deadlines,
    countableTasks: countable,
    totalOpenWorkMinutes,
    totalDeadlineWorkMinutes: cumulativeRequiredMinutes,
    noDeadlineWorkMinutes,
  };
}

export function getTodayNextFreeSlot(todayAvailability) {
  const freeSlots = Array.isArray(todayAvailability?.freeSlots)
    ? todayAvailability.freeSlots
    : [];
  if (freeSlots.length === 0) return null;

  const slot = freeSlots[0];
  const windowStartMin = Number.isFinite(todayAvailability?.windowStartMin)
    ? todayAvailability.windowStartMin
    : slot.startMin;

  return {
    ...slot,
    isNow: slot.startMin <= windowStartMin,
    startsInMinutes: Math.max(0, slot.startMin - windowStartMin),
  };
}

export function computeRadar({
  events = [],
  tasks = [],
  settings = {},
  simulatedBlock = null,
  simulatedBlocks = [],
  now = new Date(),
  days = 14,
  timeZone,
} = {}) {
  const tz = resolveTimeZone(timeZone || settings?.timeZone);
  const dailyAvailability = computeDailyAvailability({
    events,
    settings,
    simulatedBlock,
    simulatedBlocks,
    now,
    days,
    timeZone: tz,
  });

  const todayAvailability = dailyAvailability[0] || null;
  const todayStr =
    todayAvailability?.date || getZonedDateParts(now, tz).dateStr;

  const workload = computeDeadlineWorkloads(
    tasks,
    dailyAvailability,
    settings,
    todayStr
  );

  let overallStatus = "Safe";
  for (const dl of workload.deadlines) {
    if (dl.status === "Critical") {
      overallStatus = "Critical";
      break;
    }
    if (dl.status === "Tight") {
      overallStatus = "Tight";
    }
  }

  const totalUsableFocusMinutes = dailyAvailability.reduce(
    (sum, day) => sum + day.usableFocusMinutes,
    0
  );

  const nextFreeSlot = getTodayNextFreeSlot(todayAvailability);
  const todayUsableMinutes = todayAvailability?.usableFocusMinutes ?? 0;

  return {
    todayStr,
    days: dailyAvailability,
    deadlines: workload.deadlines,
    overallStatus,
    horizonStatus: overallStatus,
    nextFreeSlot,
    todayUsableMinutes,
    totalUsableFocusMinutes,
    totalOpenWorkMinutes: workload.totalOpenWorkMinutes,
    totalDeadlineWorkMinutes: workload.totalDeadlineWorkMinutes,
    noDeadlineWorkMinutes: workload.noDeadlineWorkMinutes,
    countableTasks: workload.countableTasks,
  };
}

export function simulateRadarWithBlock({
  events = [],
  tasks = [],
  settings = {},
  simulatedBlock = null,
  now = new Date(),
  days = 14,
  timeZone,
} = {}) {
  const tz = resolveTimeZone(timeZone || settings?.timeZone);
  const baseline = computeRadar({
    events,
    tasks,
    settings,
    now,
    days,
    timeZone: tz,
  });

  const simulated = computeRadar({
    events,
    tasks,
    settings,
    simulatedBlock,
    now,
    days,
    timeZone: tz,
  });

  const baselineByDate = new Map(
    baseline.deadlines.map((dl) => [dl.date, dl])
  );

  const deadlineImpacts = simulated.deadlines.map((simDl) => {
    const baseDl = baselineByDate.get(simDl.date);
    const baselineStatus = baseDl?.status || "Safe";
    const bufferDeltaMinutes = baseDl
      ? simDl.bufferMinutes - baseDl.bufferMinutes
      : 0;
    return {
      date: simDl.date,
      baselineStatus,
      simulatedStatus: simDl.status,
      bufferDeltaMinutes,
      statusChanged: baselineStatus !== simDl.status,
    };
  });

  return {
    baseline,
    simulated,
    impact: {
      overallStatusChanged:
        baseline.overallStatus !== simulated.overallStatus,
      baselineOverallStatus: baseline.overallStatus,
      simulatedOverallStatus: simulated.overallStatus,
      deadlineImpacts,
    },
  };
}

function formatAbsHoursShort(absMinutes) {
  if (!Number.isFinite(absMinutes) || absMinutes <= 0) return "0h";
  const roundedHours = Math.round((absMinutes / 60) * 10) / 10;
  return `${roundedHours}h`;
}

function getDeadlineHeadlineLabel(deadlineEntry) {
  const tasksDue = Array.isArray(deadlineEntry?.tasksDueOnDate)
    ? deadlineEntry.tasksDueOnDate
    : [];
  if (tasksDue.length === 0) {
    return formatShortDate(deadlineEntry?.date || "");
  }
  const firstTitle = tasksDue[0]?.title || formatShortDate(deadlineEntry.date);
  return tasksDue.length > 1
    ? `${firstTitle} (+${tasksDue.length - 1})`
    : firstTitle;
}

export function evaluateShiftCheck({
  events = [],
  tasks = [],
  settings = {},
  date,
  start,
  end,
  now = new Date(),
  days = 14,
  timeZone,
} = {}) {
  const tz = resolveTimeZone(timeZone || settings?.timeZone);
  const startMin = parseTimeToMinutes(start);
  const endMin = parseTimeToMinutes(end);
  const baseline = computeRadar({
    events,
    tasks,
    settings,
    now,
    days,
    timeZone: tz,
  });

  const targetDay = baseline.days.find((d) => d.date === date) || null;

  if (!date || startMin === null || endMin === null || endMin <= startMin) {
    return {
      valid: false,
      hasConflict: false,
      conflicts: [],
      conflictMessage: "",
      verdict: "invalid",
      verdictTone: "neutral",
      verdictHeadline: "Choose a valid start and end time.",
      failingDeadline: null,
      tightestDeadline: null,
      baseline,
      simulated: null,
      impact: null,
      targetDay,
      simulatedDay: null,
    };
  }

  const calendarBlocks = targetDay?.calendarBusyBlocks || [];
  const conflicts = calendarBlocks.filter(
    (block) => startMin < block.endMin && endMin > block.startMin
  );

  if (conflicts.length > 0) {
    const conflictSummary = conflicts
      .map(
        (c) => `${c.label || "Calendar event"} (${c.startLabel}–${c.endLabel})`
      )
      .join(", ");

    return {
      valid: true,
      hasConflict: true,
      conflicts,
      conflictMessage: `Conflict: overlaps with ${conflictSummary}`,
      verdict: "conflict",
      verdictTone: "critical",
      verdictHeadline: `Conflict: overlaps with ${conflictSummary}`,
      failingDeadline: null,
      tightestDeadline: null,
      baseline,
      simulated: null,
      impact: null,
      targetDay,
      simulatedDay: null,
    };
  }

  const sim = simulateRadarWithBlock({
    events,
    tasks,
    settings,
    simulatedBlock: { date, start, end, label: "Proposed shift" },
    now,
    days,
    timeZone: tz,
  });

  const simulatedDay =
    sim.simulated.days.find((d) => d.date === date) || null;
  const simDeadlines = sim.simulated.deadlines || [];

  let failingDeadline = null;
  let tightestDeadline = null;
  for (const dl of simDeadlines) {
    if (!tightestDeadline || dl.bufferMinutes < tightestDeadline.bufferMinutes) {
      tightestDeadline = dl;
    }
    if ((dl.bufferMinutes < 0 || dl.isOverdue) && !failingDeadline) {
      failingDeadline = dl;
    }
  }

  let verdict = "yes";
  let verdictTone = "safe";
  let verdictHeadline = "Yes, doable (no upcoming deadlines)";

  if (failingDeadline) {
    const shortAmount = formatAbsHoursShort(
      Math.abs(failingDeadline.bufferMinutes)
    );
    const label = getDeadlineHeadlineLabel(failingDeadline);
    verdict = "no";
    verdictTone = "critical";
    verdictHeadline = `No, ${shortAmount} short for ${label}`;
  } else if (tightestDeadline) {
    verdict = "yes";
    verdictTone = tightestDeadline.status === "Tight" ? "tight" : "safe";
    verdictHeadline = `Yes, doable (${formatHoursSigned(
      tightestDeadline.bufferMinutes
    )} buffer left)`;
  }

  return {
    valid: true,
    hasConflict: false,
    conflicts: [],
    conflictMessage: "",
    verdict,
    verdictTone,
    verdictHeadline,
    failingDeadline,
    tightestDeadline,
    baseline: sim.baseline,
    simulated: sim.simulated,
    impact: sim.impact,
    targetDay,
    simulatedDay,
  };
}
