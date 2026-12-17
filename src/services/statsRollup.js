import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase.js";
import { normalizeTaskDoc, normalizeTrackedMinutes } from "./firestoreTasks.js";
import { getDateStringForTimestamp, resolveTimeZone } from "../utils/schedule.js";

export const ROLLUP_AGE_DAYS = 90;

const VALID_STAT_SIZES = new Set(["XS", "S", "M", "L", "XL"]);
const MAX_CATEGORY_KEYS = 50;

function getTasksCollection(uid) {
  return collection(db, "users", uid, "tasks");
}

function getMonthlyStatsDocRef(uid, monthKey) {
  return doc(db, "users", uid, "monthlyStats", monthKey);
}

function createEmptyMonthStats() {
  return {
    totalDone: 0,
    byCategory: {},
    bySize: {},
    onTimeCount: 0,
    lateCount: 0,
    ignitionCount: 0,
    trackedMinutes: 0,
  };
}

function addCategoryCount(targetMap, categoryName, count = 1) {
  const key =
    typeof categoryName === "string" && categoryName.trim()
      ? categoryName.trim().slice(0, 60)
      : "Uncategorized";

  if (targetMap[key] !== undefined || Object.keys(targetMap).length < MAX_CATEGORY_KEYS) {
    targetMap[key] = (targetMap[key] || 0) + count;
  } else {
    targetMap.Other = (targetMap.Other || 0) + count;
  }
}

export function selectTasksEligibleForRollup(
  oldCompletedTasks = [],
  options = {}
) {
  const {
    openParentIds = new Set(),
    openChildParentIds = new Set(),
    recentCompletedParentIds = new Set(),
    nowMs = Date.now(),
    maxAgeDays = ROLLUP_AGE_DAYS,
  } = options;

  const cutoffMs = nowMs - maxAgeDays * 86400000;

  const eligiblePool = [];
  const eligibleParentIdsWithEligibleChildren = new Set();

  for (const task of oldCompletedTasks) {
    if (!task || !task.completed) continue;
    if (
      typeof task.completedAtMs !== "number" ||
      !Number.isFinite(task.completedAtMs) ||
      task.completedAtMs <= 0 ||
      task.completedAtMs >= cutoffMs
    ) {
      continue;
    }

    if (!task.parentId) {
      if (
        openChildParentIds.has(task.id) ||
        recentCompletedParentIds.has(task.id)
      ) {
        continue;
      }
      eligiblePool.push(task);
    } else {
      if (
        openParentIds.has(task.parentId) ||
        openChildParentIds.has(task.parentId) ||
        recentCompletedParentIds.has(task.parentId)
      ) {
        continue;
      }
      eligiblePool.push(task);
      eligibleParentIdsWithEligibleChildren.add(task.parentId);
    }
  }

  const toDelete = [];
  const toCount = [];

  for (const task of eligiblePool) {
    toDelete.push(task);
    // Avoid double-counting a parent project container when its subtasks are rolled up
    if (!task.parentId && eligibleParentIdsWithEligibleChildren.has(task.id)) {
      continue;
    }
    toCount.push(task);
  }

  return { toDelete, toCount };
}

export function aggregateTasksByMonth(countableTasks = [], timeZone) {
  const tz = resolveTimeZone(timeZone);
  const byMonth = {};

  for (const task of countableTasks) {
    if (!task || !task.completedAtMs) continue;
    const completedDateStr = getDateStringForTimestamp(task.completedAtMs, tz);
    if (!completedDateStr || completedDateStr.length < 7) continue;
    const monthKey = completedDateStr.slice(0, 7);

    if (!byMonth[monthKey]) {
      byMonth[monthKey] = createEmptyMonthStats();
    }
    const bucket = byMonth[monthKey];

    bucket.totalDone += 1;
    addCategoryCount(bucket.byCategory, task.category, 1);

    const sizeKey = VALID_STAT_SIZES.has(task.size) ? task.size : "M";
    bucket.bySize[sizeKey] = (bucket.bySize[sizeKey] || 0) + 1;

    if (typeof task.deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.deadline)) {
      if (completedDateStr <= task.deadline) {
        bucket.onTimeCount += 1;
      } else {
        bucket.lateCount += 1;
      }
    }

    if (task.usedIgnition) {
      bucket.ignitionCount += 1;
    }

    bucket.trackedMinutes += normalizeTrackedMinutes(task.trackedMinutes);
  }

  return byMonth;
}

export function mergeMonthlyStats(existing = null, delta = {}) {
  const base = existing && typeof existing === "object" ? existing : {};
  const merged = createEmptyMonthStats();

  merged.totalDone =
    (Number(base.totalDone) || 0) + (Number(delta.totalDone) || 0);
  merged.onTimeCount =
    (Number(base.onTimeCount) || 0) + (Number(delta.onTimeCount) || 0);
  merged.lateCount =
    (Number(base.lateCount) || 0) + (Number(delta.lateCount) || 0);
  merged.ignitionCount =
    (Number(base.ignitionCount) || 0) + (Number(delta.ignitionCount) || 0);
  merged.trackedMinutes =
    (Number(base.trackedMinutes) || 0) + (Number(delta.trackedMinutes) || 0);

  if (base.byCategory && typeof base.byCategory === "object") {
    for (const [cat, count] of Object.entries(base.byCategory)) {
      addCategoryCount(merged.byCategory, cat, Number(count) || 0);
    }
  }
  if (delta.byCategory && typeof delta.byCategory === "object") {
    for (const [cat, count] of Object.entries(delta.byCategory)) {
      addCategoryCount(merged.byCategory, cat, Number(count) || 0);
    }
  }

  for (const source of [base.bySize, delta.bySize]) {
    if (!source || typeof source !== "object") continue;
    for (const [sz, count] of Object.entries(source)) {
      const sizeKey = VALID_STAT_SIZES.has(sz) ? sz : "M";
      merged.bySize[sizeKey] =
        (merged.bySize[sizeKey] || 0) + (Number(count) || 0);
    }
  }

  return merged;
}

export async function runNinetyDayRollup(
  uid,
  {
    activeTasks = [],
    recentCompletedTasks = [],
    timeZone,
    nowMs = Date.now(),
  } = {}
) {
  if (!uid) {
    return { rolledUpCount: 0, deletedCount: 0, monthsUpdated: [] };
  }

  const cutoffTs = Timestamp.fromMillis(nowMs - ROLLUP_AGE_DAYS * 86400000);
  const oldQuery = query(
    getTasksCollection(uid),
    where("completedAt", "<", cutoffTs),
    orderBy("completedAt", "asc"),
    limit(200)
  );

  const snapshot = await getDocs(oldQuery);
  if (snapshot.empty) {
    return { rolledUpCount: 0, deletedCount: 0, monthsUpdated: [] };
  }

  const oldCompletedTasks = snapshot.docs
    .map(normalizeTaskDoc)
    .filter((t) => t.completed);

  const openParentIds = new Set();
  const openChildParentIds = new Set();
  for (const t of activeTasks) {
    if (!t || t.completed) continue;
    if (!t.parentId) openParentIds.add(t.id);
    else openChildParentIds.add(t.parentId);
  }

  const recentCompletedParentIds = new Set();
  for (const t of recentCompletedTasks) {
    if (!t) continue;
    if (t.parentId) recentCompletedParentIds.add(t.parentId);
  }

  const { toDelete, toCount } = selectTasksEligibleForRollup(oldCompletedTasks, {
    openParentIds,
    openChildParentIds,
    recentCompletedParentIds,
    nowMs,
  });

  if (toDelete.length === 0) {
    return { rolledUpCount: 0, deletedCount: 0, monthsUpdated: [] };
  }

  const aggregatedByMonth = aggregateTasksByMonth(toCount, timeZone);
  const monthKeys = Object.keys(aggregatedByMonth);

  const existingSnaps = await Promise.all(
    monthKeys.map((monthKey) => getDoc(getMonthlyStatsDocRef(uid, monthKey)))
  );

  const batch = writeBatch(db);
  for (let i = 0; i < monthKeys.length; i++) {
    const monthKey = monthKeys[i];
    const existingData = existingSnaps[i].exists()
      ? existingSnaps[i].data()
      : null;
    const nextStats = mergeMonthlyStats(
      existingData,
      aggregatedByMonth[monthKey]
    );
    batch.set(getMonthlyStatsDocRef(uid, monthKey), {
      ...nextStats,
      updatedAt: serverTimestamp(),
    });
  }

  for (const task of toDelete) {
    batch.delete(doc(db, "users", uid, "tasks", task.id));
  }

  await batch.commit();

  return {
    rolledUpCount: toCount.length,
    deletedCount: toDelete.length,
    monthsUpdated: monthKeys,
  };
}
