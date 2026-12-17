import {
  SIZE_DURATIONS,
  addDaysToDateString,
  getDateStringForTimestamp,
  resolveTimeZone,
  toZonedRfc3339,
} from "../utils/schedule.js";

const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";
export const EMBER_DEADLINES_CALENDAR_SUMMARY = "Ember Deadlines";

function getCalendarEventsBase(calendarId) {
  return `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`;
}

export class CalendarAuthError extends Error {
  constructor(
    message = "Google Calendar session expired or disconnected.",
    status = 401
  ) {
    super(message);
    this.name = "CalendarAuthError";
    this.status = status;
  }
}

async function calendarRequest(url, accessToken, options = {}) {
  if (!accessToken) {
    throw new CalendarAuthError("No active Google OAuth token found.", 401);
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      ...options.headers,
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new CalendarAuthError(
      "Google Calendar authorization expired or denied.",
      response.status
    );
  }

  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    const error = new Error(
      `Google Calendar API error (${response.status}): ${errorBody || response.statusText}`
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function fetchCalendarList(accessToken) {
  const items = [];
  let pageToken = "";

  do {
    const url = new URL(`${CALENDAR_API_BASE}/users/me/calendarList`);
    url.searchParams.set("maxResults", "250");
    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const data = await calendarRequest(url.toString(), accessToken);
    if (Array.isArray(data?.items)) {
      for (const item of data.items) {
        if (!item?.id || item.deleted) continue;
        items.push({
          id: item.id,
          summary: item.summaryOverride || item.summary || item.id,
          primary: Boolean(item.primary),
          backgroundColor: item.backgroundColor || null,
          accessRole: item.accessRole || "reader",
        });
      }
    }
    pageToken = data?.nextPageToken || "";
  } while (pageToken);

  items.sort((a, b) => {
    if (a.primary !== b.primary) return a.primary ? -1 : 1;
    return a.summary.localeCompare(b.summary);
  });

  return items;
}

async function fetchSingleCalendarEvents(
  accessToken,
  calendarId,
  rule,
  timeMin,
  timeMax
) {
  const events = [];
  let pageToken = "";
  const keyword =
    typeof rule?.keywordFilter === "string"
      ? rule.keywordFilter.trim().toLowerCase()
      : "";
  const rawTravel = Number(rule?.travelMinutes);
  const travelMinutes = Number.isFinite(rawTravel)
    ? Math.max(0, Math.round(rawTravel))
    : 0;

  try {
    do {
      const url = new URL(
        `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`
      );
      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");
      url.searchParams.set("timeMin", timeMin);
      url.searchParams.set("timeMax", timeMax);
      url.searchParams.set("maxResults", "2500");
      if (pageToken) {
        url.searchParams.set("pageToken", pageToken);
      }

      const data = await calendarRequest(url.toString(), accessToken);
      if (Array.isArray(data?.items)) {
        for (const event of data.items) {
          if (!event) continue;
          if (event.status === "cancelled") continue;
          if (!event.start?.dateTime || !event.end?.dateTime) continue;
          if (event.transparency === "transparent") continue;

          const summary = typeof event.summary === "string" ? event.summary : "";
          if (keyword && !summary.toLowerCase().includes(keyword)) {
            continue;
          }

          events.push({
            id: event.id || `${calendarId}-${event.start.dateTime}`,
            calendarId,
            summary,
            location: typeof event.location === "string" ? event.location : "",
            startDateTime: event.start.dateTime,
            endDateTime: event.end.dateTime,
            travelMinutes,
            blockGaps: Boolean(rule?.blockGaps),
          });
        }
      }

      pageToken = data?.nextPageToken || "";
    } while (pageToken);
  } catch (err) {
    if (err instanceof CalendarAuthError) {
      throw err;
    }
    if (err?.status === 404 || err?.status === 410) {
      return [];
    }
    throw err;
  }

  return events;
}

export async function fetchUpcomingBusyEvents(
  accessToken,
  calendarRules = {},
  options = {}
) {
  const {
    days = 14,
    now = new Date(),
    timeZone,
    excludeCalendarIds = [],
  } = options;

  const excludedSet = new Set((excludeCalendarIds || []).filter(Boolean));
  const enabledEntries = Object.entries(calendarRules || {}).filter(
    ([calendarId, rule]) =>
      Boolean(calendarId && !excludedSet.has(calendarId) && rule?.enabled === true)
  );
  if (enabledEntries.length === 0) {
    return [];
  }

  const tz = resolveTimeZone(timeZone);
  const todayStr = getDateStringForTimestamp(now.getTime(), tz);
  const timeMin = toZonedRfc3339(todayStr, 0, tz);
  const timeMax = toZonedRfc3339(addDaysToDateString(todayStr, days), 0, tz);

  const perCalendarLists = await Promise.all(
    enabledEntries.map(([calendarId, rule]) =>
      fetchSingleCalendarEvents(accessToken, calendarId, rule, timeMin, timeMax)
    )
  );

  const merged = perCalendarLists.flat();
  merged.sort(
    (a, b) =>
      new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()
  );
  return merged;
}

export function formatCalendarDuration(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  return `${Math.round(minutes / 60)}h`;
}

export function formatDeadlineSummary(task, durationMinutesOverride = null) {
  const mins =
    typeof durationMinutesOverride === "number" &&
    Number.isFinite(durationMinutesOverride)
      ? durationMinutesOverride
      : (SIZE_DURATIONS[task?.size] ?? 60);
  const durationTag = formatCalendarDuration(mins);
  const title = typeof task?.title === "string" ? task.title.trim() : "";
  return durationTag ? `!${durationTag} ${title}` : `! ${title}`;
}

export function buildDeadlineEventPayload(task, durationMinutesOverride = null) {
  return {
    summary: formatDeadlineSummary(task, durationMinutesOverride),
    description: typeof task?.notes === "string" ? task.notes : "",
    start: {
      date: task.deadline,
    },
    end: {
      date: addDaysToDateString(task.deadline, 1),
    },
    colorId: "11",
    transparency: "transparent",
  };
}

export async function ensureEmberDeadlinesCalendar(
  accessToken,
  existingCalendarId = null,
  timeZone
) {
  if (existingCalendarId && existingCalendarId !== "primary") {
    try {
      const existing = await calendarRequest(
        `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(existingCalendarId)}`,
        accessToken
      );
      if (existing && !existing.deleted) {
        return existingCalendarId;
      }
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        throw err;
      }
      if (err?.status !== 404 && err?.status !== 410) {
        throw err;
      }
    }
  }

  const calendars = await fetchCalendarList(accessToken);
  const matching = calendars.find(
    (cal) =>
      !cal.primary &&
      cal.summary === EMBER_DEADLINES_CALENDAR_SUMMARY &&
      (cal.accessRole === "owner" || cal.accessRole === "writer")
  );
  if (matching?.id) {
    return matching.id;
  }

  const created = await calendarRequest(`${CALENDAR_API_BASE}/calendars`, accessToken, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      summary: EMBER_DEADLINES_CALENDAR_SUMMARY,
      description: "Task deadlines managed by Ember.",
      timeZone: resolveTimeZone(timeZone),
    }),
  });

  if (!created?.id || created.id === "primary") {
    throw new Error("Could not create Ember Deadlines sub-calendar.");
  }

  return created.id;
}

export async function upsertEvent(accessToken, calendarId, eventId, payload) {
  if (!calendarId || calendarId === "primary") {
    throw new Error("Refusing to write deadline events to primary calendar.");
  }

  const eventsBase = getCalendarEventsBase(calendarId);

  if (eventId) {
    try {
      const updated = await calendarRequest(
        `${eventsBase}/${encodeURIComponent(eventId)}`,
        accessToken,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );
      return updated?.id || eventId;
    } catch (err) {
      if (err?.status !== 404 && err?.status !== 410) {
        throw err;
      }
    }
  }

  const created = await calendarRequest(eventsBase, accessToken, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return created?.id || null;
}

export async function deleteEvent(accessToken, calendarId, eventId) {
  if (!calendarId || !eventId) return;
  const eventsBase = getCalendarEventsBase(calendarId);
  try {
    await calendarRequest(
      `${eventsBase}/${encodeURIComponent(eventId)}`,
      accessToken,
      {
        method: "DELETE",
      }
    );
  } catch (err) {
    if (err?.status !== 404 && err?.status !== 410) {
      throw err;
    }
  }
}

export async function syncTaskCalendarEvents(accessToken, task, options = {}) {
  const opts =
    typeof options === "number" || options === null
      ? { durationMinutesOverride: options }
      : options || {};
  const {
    durationMinutesOverride = null,
    syncDeadlinesToCalendar = false,
    emberDeadlinesCalendarId = null,
    timeZone,
  } = opts;

  if (!task) {
    return {
      calendarWorkEventId: null,
      calendarDeadlineEventId: null,
      emberDeadlinesCalendarId,
      changed: false,
    };
  }

  const prevWorkId = task.calendarWorkEventId || null;
  const prevDeadlineId = task.calendarDeadlineEventId || null;

  if (prevWorkId) {
    await deleteEvent(accessToken, "primary", prevWorkId);
  }

  if (!syncDeadlinesToCalendar || task.completed || !task.deadline) {
    if (prevDeadlineId) {
      await deleteEvent(
        accessToken,
        emberDeadlinesCalendarId || "primary",
        prevDeadlineId
      );
    }
    return {
      calendarWorkEventId: null,
      calendarDeadlineEventId: null,
      emberDeadlinesCalendarId,
      changed: Boolean(prevWorkId || prevDeadlineId),
    };
  }

  const targetCalendarId = await ensureEmberDeadlinesCalendar(
    accessToken,
    emberDeadlinesCalendarId,
    timeZone
  );

  if (!emberDeadlinesCalendarId && prevDeadlineId) {
    await deleteEvent(accessToken, "primary", prevDeadlineId);
  }

  const deadlinePayload = buildDeadlineEventPayload(
    task,
    durationMinutesOverride
  );
  const nextDeadlineId = await upsertEvent(
    accessToken,
    targetCalendarId,
    emberDeadlinesCalendarId ? prevDeadlineId : null,
    deadlinePayload
  );

  return {
    calendarWorkEventId: null,
    calendarDeadlineEventId: nextDeadlineId,
    emberDeadlinesCalendarId: targetCalendarId,
    changed: Boolean(prevWorkId) || nextDeadlineId !== prevDeadlineId,
  };
}

export async function deleteTaskCalendarEvents(
  accessToken,
  task,
  options = {}
) {
  if (!accessToken || !task) return;
  const { emberDeadlinesCalendarId = null } = options || {};
  if (task.calendarWorkEventId) {
    await deleteEvent(accessToken, "primary", task.calendarWorkEventId);
  }
  if (task.calendarDeadlineEventId) {
    await deleteEvent(
      accessToken,
      emberDeadlinesCalendarId || "primary",
      task.calendarDeadlineEventId
    );
  }
}

export async function clearAllSyncedDeadlineEvents(
  accessToken,
  tasks = [],
  emberDeadlinesCalendarId = null
) {
  if (!accessToken || !Array.isArray(tasks) || tasks.length === 0) {
    return [];
  }

  const updates = [];
  for (const task of tasks) {
    if (!task) continue;
    if (!task.calendarDeadlineEventId && !task.calendarWorkEventId) continue;
    await deleteTaskCalendarEvents(accessToken, task, {
      emberDeadlinesCalendarId,
    });
    updates.push({
      id: task.id,
      updates: {
        calendarWorkEventId: null,
        calendarDeadlineEventId: null,
      },
    });
  }
  return updates;
}
