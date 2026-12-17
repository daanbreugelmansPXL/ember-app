import { formatDurationLabel, resolveTimeZone } from "./schedule.js";
import { getZonedDateParts } from "./radarEngine.js";

export const TIME_OVERRIDE_OPTIONS = [
  { minutes: 15, label: "15m" },
  { minutes: 30, label: "30m" },
  { minutes: 60, label: "1h" },
  { minutes: 120, label: "2h" },
];

const VALID_HORIZON_STATUSES = new Set(["Safe", "Tight", "Critical"]);

export function isCampfireEveningHour(
  campfireHour = 21,
  timeZone,
  now = new Date()
) {
  const numericHour = Number(campfireHour);
  const safeHour = Number.isFinite(numericHour)
    ? Math.max(0, Math.min(23, Math.round(numericHour)))
    : 21;

  const tz = resolveTimeZone(timeZone);
  const { hours } = getZonedDateParts(now, tz);
  return hours >= safeHour;
}

export function resolveTimeContext({
  calendarConnected = false,
  nextFreeSlot = null,
  horizonStatus = "Safe",
  timeOverrideMinutes = null,
} = {}) {
  const status = VALID_HORIZON_STATUSES.has(horizonStatus)
    ? horizonStatus
    : "Safe";

  if (
    typeof timeOverrideMinutes === "number" &&
    Number.isFinite(timeOverrideMinutes) &&
    timeOverrideMinutes > 0
  ) {
    const rounded = Math.round(timeOverrideMinutes);
    const durationBadge = formatDurationLabel(rounded);
    return {
      mode: "override",
      label: `Manual · ${durationBadge}`,
      availableMinutes: rounded,
      durationBadge,
      status,
      hasOverride: true,
    };
  }

  if (!calendarConnected) {
    return {
      mode: "manual",
      label: "Manual mode",
      availableMinutes: null,
      durationBadge: null,
      status,
      hasOverride: false,
    };
  }

  if (nextFreeSlot) {
    const durationMinutes = Math.max(
      0,
      Math.round(Number(nextFreeSlot.durationMinutes) || 0)
    );
    const durationBadge =
      durationMinutes > 0 ? formatDurationLabel(durationMinutes) : null;
    const prefix = nextFreeSlot.isNow ? "Free now" : "Next free";

    return {
      mode: "calendar",
      label: `${prefix} · ${nextFreeSlot.startLabel}–${nextFreeSlot.endLabel}`,
      availableMinutes: durationMinutes,
      durationBadge,
      status,
      hasOverride: false,
    };
  }

  return {
    mode: "calendar",
    label: "No free slots left today",
    availableMinutes: 0,
    durationBadge: null,
    status,
    hasOverride: false,
  };
}
