import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { getBrowserTimeZone, isValidTimeZone } from "../utils/schedule.js";

export const DEFAULT_USER_SETTINGS = {
  timeZone: getBrowserTimeZone(),
  activeStart: "09:00",
  activeEnd: "22:00",
  maxFocusCapMinutes: 300,
  minFocusSlotMinutes: 30,
  restBlocks: [
    { id: "lunch", label: "Lunch", start: "12:00", end: "13:00" },
  ],
  onlineKeywords: ["online", "teams", "zoom", "remote"],
  categories: ["Study", "Projects", "Health", "Personal", "Home"],
  calendarRules: {},
  campfireHour: 21,
  syncDeadlinesToCalendar: false,
  emberDeadlinesCalendarId: null,
  devMode: false,
};

const TIME_PATTERN = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/;

export function createDefaultSettings() {
  return {
    timeZone: getBrowserTimeZone(),
    activeStart: DEFAULT_USER_SETTINGS.activeStart,
    activeEnd: DEFAULT_USER_SETTINGS.activeEnd,
    maxFocusCapMinutes: DEFAULT_USER_SETTINGS.maxFocusCapMinutes,
    minFocusSlotMinutes: DEFAULT_USER_SETTINGS.minFocusSlotMinutes,
    restBlocks: DEFAULT_USER_SETTINGS.restBlocks.map((b) => ({ ...b })),
    onlineKeywords: [...DEFAULT_USER_SETTINGS.onlineKeywords],
    categories: [...DEFAULT_USER_SETTINGS.categories],
    calendarRules: {},
    campfireHour: DEFAULT_USER_SETTINGS.campfireHour,
    syncDeadlinesToCalendar: DEFAULT_USER_SETTINGS.syncDeadlinesToCalendar,
    emberDeadlinesCalendarId: DEFAULT_USER_SETTINGS.emberDeadlinesCalendarId,
    devMode: DEFAULT_USER_SETTINGS.devMode,
  };
}

export function isValidTimeString(str, allowEndOfDay = false) {
  if (typeof str !== "string") return false;
  if (!TIME_PATTERN.test(str)) return false;
  if (!allowEndOfDay && str === "24:00") return false;
  return true;
}

export function timeToMinutes(str) {
  if (typeof str !== "string" || !TIME_PATTERN.test(str)) return null;
  if (str === "24:00") return 1440;
  const [h, m] = str.split(":").map(Number);
  return h * 60 + m;
}

function normalizeRestBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) {
    return DEFAULT_USER_SETTINGS.restBlocks.map((b) => ({ ...b }));
  }

  const seenIds = new Set();
  const normalized = [];

  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    if (!block || typeof block !== "object") continue;
    if (
      !isValidTimeString(block.start, false) ||
      !isValidTimeString(block.end, true)
    ) {
      continue;
    }
    const startMin = timeToMinutes(block.start);
    const endMin = timeToMinutes(block.end);
    if (startMin === null || endMin === null || endMin <= startMin) continue;

    let id =
      typeof block.id === "string" && block.id.trim()
        ? block.id.trim()
        : `rest-${i + 1}`;
    while (seenIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    seenIds.add(id);

    const label =
      typeof block.label === "string" && block.label.trim()
        ? block.label.trim()
        : "Rest";

    normalized.push({
      id,
      label,
      start: block.start,
      end: block.end,
    });
  }

  return normalized;
}

function normalizeOnlineKeywords(rawKeywords) {
  if (!Array.isArray(rawKeywords)) {
    return [...DEFAULT_USER_SETTINGS.onlineKeywords];
  }

  const seen = new Set();
  const normalized = [];
  for (const kw of rawKeywords) {
    if (typeof kw !== "string") continue;
    const trimmed = kw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    normalized.push(trimmed);
  }
  return normalized;
}

function normalizeCategories(rawCategories) {
  if (!Array.isArray(rawCategories)) {
    return [...DEFAULT_USER_SETTINGS.categories];
  }

  const seen = new Set();
  const normalized = [];
  for (const cat of rawCategories) {
    if (typeof cat !== "string") continue;
    const trimmed = cat.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    normalized.push(trimmed);
  }

  return normalized.length > 0
    ? normalized
    : [...DEFAULT_USER_SETTINGS.categories];
}

function normalizeCalendarRules(rawRules) {
  if (!rawRules || typeof rawRules !== "object" || Array.isArray(rawRules)) {
    return {};
  }

  const normalized = {};
  for (const [calendarId, rule] of Object.entries(rawRules)) {
    if (!calendarId || !rule || typeof rule !== "object") continue;
    const rawTravel = Number(rule.travelMinutes);
    const travelMinutes = Number.isFinite(rawTravel)
      ? Math.max(0, Math.min(240, Math.round(rawTravel)))
      : 0;

    normalized[calendarId] = {
      enabled: Boolean(rule.enabled),
      keywordFilter:
        typeof rule.keywordFilter === "string" ? rule.keywordFilter : "",
      travelMinutes,
      blockGaps: Boolean(rule.blockGaps),
    };
  }
  return normalized;
}

export function normalizeUserSettings(rawSettings) {
  const isMissingObject =
    !rawSettings || typeof rawSettings !== "object" || Array.isArray(rawSettings);
  const src = isMissingObject ? {} : rawSettings;

  let activeStart = isValidTimeString(src.activeStart, false)
    ? src.activeStart
    : DEFAULT_USER_SETTINGS.activeStart;
  let activeEnd = isValidTimeString(src.activeEnd, true)
    ? src.activeEnd
    : DEFAULT_USER_SETTINGS.activeEnd;

  const startMin = timeToMinutes(activeStart);
  const endMin = timeToMinutes(activeEnd);
  if (startMin === null || endMin === null || endMin <= startMin) {
    activeStart = DEFAULT_USER_SETTINGS.activeStart;
    activeEnd = DEFAULT_USER_SETTINGS.activeEnd;
  }

  const rawCap = Number(src.maxFocusCapMinutes);
  const maxFocusCapMinutes = Number.isFinite(rawCap)
    ? Math.max(30, Math.min(960, Math.round(rawCap)))
    : DEFAULT_USER_SETTINGS.maxFocusCapMinutes;

  const rawMinSlot = Number(src.minFocusSlotMinutes);
  const minFocusSlotMinutes = Number.isFinite(rawMinSlot)
    ? Math.max(5, Math.min(120, Math.round(rawMinSlot)))
    : DEFAULT_USER_SETTINGS.minFocusSlotMinutes;

  const hasValidTimeZone = isValidTimeZone(src.timeZone);
  const timeZone = hasValidTimeZone
    ? src.timeZone.trim()
    : getBrowserTimeZone();

  const rawCampfireHour = Number(src.campfireHour);
  const campfireHour = Number.isFinite(rawCampfireHour)
    ? Math.max(0, Math.min(23, Math.round(rawCampfireHour)))
    : DEFAULT_USER_SETTINGS.campfireHour;

  const syncDeadlinesToCalendar = Boolean(src.syncDeadlinesToCalendar);
  const emberDeadlinesCalendarId =
    typeof src.emberDeadlinesCalendarId === "string" &&
    src.emberDeadlinesCalendarId.trim()
      ? src.emberDeadlinesCalendarId.trim()
      : null;
  const devMode = Boolean(src.devMode);

  const restBlocks = normalizeRestBlocks(src.restBlocks);
  const onlineKeywords = normalizeOnlineKeywords(src.onlineKeywords);
  const categories = normalizeCategories(src.categories);
  const calendarRules = normalizeCalendarRules(src.calendarRules);

  const requiredKeys = [
    "timeZone",
    "activeStart",
    "activeEnd",
    "maxFocusCapMinutes",
    "minFocusSlotMinutes",
    "restBlocks",
    "onlineKeywords",
    "categories",
    "calendarRules",
    "campfireHour",
    "syncDeadlinesToCalendar",
    "emberDeadlinesCalendarId",
    "devMode",
  ];
  const missingKey = requiredKeys.some((key) => src[key] === undefined);

  return {
    settings: {
      timeZone,
      activeStart,
      activeEnd,
      maxFocusCapMinutes,
      minFocusSlotMinutes,
      restBlocks,
      onlineKeywords,
      categories,
      calendarRules,
      campfireHour,
      syncDeadlinesToCalendar,
      emberDeadlinesCalendarId,
      devMode,
    },
    needsPersist: isMissingObject || missingKey || !hasValidTimeZone,
  };
}

export async function saveUserSettings(uid, nextSettings) {
  const { settings } = normalizeUserSettings(nextSettings);
  await setDoc(doc(db, "users", uid), { settings }, { merge: true });
  return settings;
}
