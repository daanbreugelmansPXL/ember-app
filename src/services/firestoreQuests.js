import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase.js";

export const QUEST_KINDS = ["build", "avoid", "challenge"];

export const DEFAULT_QUEST_TARGETS = {
  build: 3,
  avoid: 5,
  challenge: 1,
};

export const QUEST_LOG_STATUSES = ["done", "clean", "slipped"];

const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function getQuestsCollection(uid) {
  return collection(db, "users", uid, "quests");
}

function getQuestMonthDocRef(uid, monthKey) {
  return doc(db, "users", uid, "questMonths", monthKey);
}

function resolveTimestampMs(value) {
  if (typeof value?.toMillis === "function") {
    return value.toMillis();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return null;
}

export function isValidMonthKey(monthKey) {
  return typeof monthKey === "string" && MONTH_KEY_PATTERN.test(monthKey);
}

export function isValidDateKey(dateStr) {
  return typeof dateStr === "string" && DATE_KEY_PATTERN.test(dateStr);
}

export function getMonthKeyFromDate(dateStr) {
  if (!isValidDateKey(dateStr)) return null;
  return dateStr.slice(0, 7);
}

export function normalizeQuestKind(kind) {
  if (typeof kind === "string") {
    const lower = kind.trim().toLowerCase();
    if (QUEST_KINDS.includes(lower)) return lower;
  }
  return "build";
}

export function getDefaultTargetForKind(kind) {
  const normalizedKind = normalizeQuestKind(kind);
  return DEFAULT_QUEST_TARGETS[normalizedKind];
}

export function normalizeTargetPerWeek(value, kind = "build") {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return getDefaultTargetForKind(kind);
  }
  return Math.max(1, Math.min(7, Math.round(num)));
}

export function normalizeQuestPayload(data = {}) {
  const title = typeof data.title === "string" ? data.title.trim().slice(0, 200) : "";
  if (!title) {
    throw new Error("Quest title is required.");
  }

  const kind = normalizeQuestKind(data.kind);
  const targetPerWeek = normalizeTargetPerWeek(data.targetPerWeek, kind);
  const cue =
    typeof data.cue === "string" ? data.cue.trim().slice(0, 200) : "";
  const category =
    typeof data.category === "string" ? data.category.trim().slice(0, 60) : "";
  const active = data.active === undefined ? true : Boolean(data.active);

  return {
    title,
    kind,
    targetPerWeek,
    cue,
    category,
    active,
  };
}

export function normalizeQuestDoc(docSnap) {
  const data = docSnap.data({ serverTimestamps: "estimate" }) || {};
  const kind = normalizeQuestKind(data.kind);
  const createdAtMs = resolveTimestampMs(data.createdAt) ?? 0;
  const archivedAtMs = resolveTimestampMs(data.archivedAt);

  return {
    id: docSnap.id,
    title: typeof data.title === "string" ? data.title : "",
    kind,
    targetPerWeek: normalizeTargetPerWeek(data.targetPerWeek, kind),
    cue: typeof data.cue === "string" ? data.cue : "",
    category: typeof data.category === "string" ? data.category.trim() : "",
    active: data.active === undefined ? true : Boolean(data.active),
    archivedAt: data.archivedAt || null,
    archivedAtMs,
    createdAt: data.createdAt || null,
    createdAtMs,
  };
}

export function subscribeToQuests(uid, onQuests, onError) {
  if (!uid) return () => {};
  return onSnapshot(
    getQuestsCollection(uid),
    (snapshot) => {
      const quests = snapshot.docs.map(normalizeQuestDoc);
      quests.sort((a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0));
      onQuests(quests);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function createQuestDoc(uid, data) {
  const normalized = normalizeQuestPayload(data);
  const payload = {
    ...normalized,
    archivedAt: normalized.active ? null : serverTimestamp(),
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(getQuestsCollection(uid), payload);
  return {
    ...payload,
    id: docRef.id,
    archivedAtMs: null,
    createdAtMs: Date.now(),
  };
}

export async function updateQuestDoc(uid, questId, updates = {}) {
  const cleanUpdates = {};
  if (updates.title !== undefined) {
    const trimmed = String(updates.title).trim().slice(0, 200);
    if (!trimmed) throw new Error("Quest title is required.");
    cleanUpdates.title = trimmed;
  }
  if (updates.kind !== undefined) {
    cleanUpdates.kind = normalizeQuestKind(updates.kind);
  }
  if (updates.targetPerWeek !== undefined) {
    cleanUpdates.targetPerWeek = normalizeTargetPerWeek(
      updates.targetPerWeek,
      cleanUpdates.kind || updates.kind || "build"
    );
  }
  if (updates.cue !== undefined) {
    cleanUpdates.cue =
      typeof updates.cue === "string" ? updates.cue.trim().slice(0, 200) : "";
  }
  if (updates.category !== undefined) {
    cleanUpdates.category =
      typeof updates.category === "string"
        ? updates.category.trim().slice(0, 60)
        : "";
  }
  if (updates.active !== undefined) {
    cleanUpdates.active = Boolean(updates.active);
    cleanUpdates.archivedAt = cleanUpdates.active ? null : serverTimestamp();
  }

  const questRef = doc(db, "users", uid, "quests", questId);
  await updateDoc(questRef, cleanUpdates);
}

export async function archiveQuestDoc(uid, questId) {
  const questRef = doc(db, "users", uid, "quests", questId);
  await updateDoc(questRef, {
    active: false,
    archivedAt: serverTimestamp(),
  });
}

export async function deleteQuestDoc(uid, questId) {
  const questRef = doc(db, "users", uid, "quests", questId);
  await deleteDoc(questRef);
}

export async function fetchQuestMonth(uid, monthKey) {
  if (!uid || !isValidMonthKey(monthKey)) {
    return { monthKey, days: {} };
  }
  const snap = await getDoc(getQuestMonthDocRef(uid, monthKey));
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

export async function fetchQuestMonths(uid, monthKeys = []) {
  const uniqueKeys = Array.from(
    new Set((monthKeys || []).filter(isValidMonthKey))
  );
  if (!uid || uniqueKeys.length === 0) return {};

  const results = await Promise.all(
    uniqueKeys.map((key) => fetchQuestMonth(uid, key))
  );
  const byMonth = {};
  for (const res of results) {
    byMonth[res.monthKey] = res.days;
  }
  return byMonth;
}

export async function setQuestDayLog(uid, dateStr, questId, status) {
  const monthKey = getMonthKeyFromDate(dateStr);
  if (!uid || !monthKey || !questId) {
    throw new Error("Invalid quest log target.");
  }

  if (status !== null && !QUEST_LOG_STATUSES.includes(status)) {
    throw new Error(`Invalid quest log status: ${status}`);
  }

  const monthRef = getQuestMonthDocRef(uid, monthKey);
  const value = status === null ? deleteField() : status;
  await setDoc(
    monthRef,
    {
      days: {
        [dateStr]: {
          [questId]: value,
        },
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
