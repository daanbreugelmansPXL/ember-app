import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { getMonthKeyFromDate, isValidMonthKey } from "./firestoreQuests.js";

export const DEFAULT_CONTEXT_TAGS = [
  "Good sleep",
  "Low sleep",
  "Active",
  "Busy",
  "Social",
  "School",
  "Work",
];

export const DEFAULT_BLOCKER_TAGS = [
  "Phone/Scroll",
  "Low energy",
  "Overwhelmed",
  "No clear start",
  "Unexpected plans",
];

function getCampfireMonthDocRef(uid, monthKey) {
  return doc(db, "users", uid, "campfireMonths", monthKey);
}

function normalizeTagList(rawTags, maxItems = 15) {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set();
  const normalized = [];
  for (const raw of rawTags) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim().slice(0, 40);
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    normalized.push(trimmed);
    if (normalized.length >= maxItems) break;
  }
  return normalized;
}

function clampScore(value, fieldName) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Campfire ${fieldName} score must be a number between 1 and 5.`);
  }
  return Math.max(1, Math.min(5, Math.round(num)));
}

function normalizeNonNegativeInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(1000, Math.round(num));
}

export function normalizeCampfireEntry(rawEntry = {}) {
  const mood = clampScore(rawEntry.mood, "mood");
  const productivity = clampScore(rawEntry.productivity, "productivity");
  const contextTags = normalizeTagList(rawEntry.contextTags);
  const needsBlocker = mood <= 3 || productivity <= 3;
  const blockerTags = needsBlocker
    ? normalizeTagList(rawEntry.blockerTags)
    : [];

  // Strictly structured fields only — never store free-text journal/notes/reflections.
  return {
    mood,
    productivity,
    contextTags,
    blockerTags,
    tasksDoneCount: normalizeNonNegativeInt(rawEntry.tasksDoneCount),
    questsDoneCount: normalizeNonNegativeInt(rawEntry.questsDoneCount),
    updatedAt:
      typeof rawEntry.updatedAt === "number" &&
      Number.isFinite(rawEntry.updatedAt)
        ? rawEntry.updatedAt
        : Date.now(),
  };
}

export async function fetchCampfireMonth(uid, monthKey) {
  if (!uid || !isValidMonthKey(monthKey)) {
    return { monthKey, days: {} };
  }
  const snap = await getDoc(getCampfireMonthDocRef(uid, monthKey));
  if (!snap.exists()) {
    return { monthKey, days: {} };
  }
  const data = snap.data() || {};
  const days =
    data.days && typeof data.days === "object" && !Array.isArray(data.days)
      ? data.days
      : {};
  return { monthKey, days };
}

export async function fetchCampfireMonths(uid, monthKeys = []) {
  const uniqueKeys = Array.from(
    new Set((monthKeys || []).filter(isValidMonthKey))
  );
  if (!uid || uniqueKeys.length === 0) {
    return { byMonth: {}, entriesByDate: {} };
  }

  const results = await Promise.all(
    uniqueKeys.map((key) => fetchCampfireMonth(uid, key))
  );
  const byMonth = {};
  const entriesByDate = {};
  for (const res of results) {
    byMonth[res.monthKey] = res.days;
    for (const [dateStr, entry] of Object.entries(res.days)) {
      entriesByDate[dateStr] = entry;
    }
  }
  return { byMonth, entriesByDate };
}

export async function saveCampfireCheckIn(uid, dateStr, rawEntry) {
  const monthKey = getMonthKeyFromDate(dateStr);
  if (!uid || !monthKey) {
    throw new Error("Invalid Campfire check-in date.");
  }

  const entry = normalizeCampfireEntry(rawEntry);
  const monthRef = getCampfireMonthDocRef(uid, monthKey);
  await setDoc(
    monthRef,
    {
      days: {
        [dateStr]: entry,
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return entry;
}
