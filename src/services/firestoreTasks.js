import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase.js";
import { normalizePriority } from "../utils/schedule.js";

export { serverTimestamp };

function getTasksCollection(uid) {
  return collection(db, "users", uid, "tasks");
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

export function normalizeTrackedMinutes(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100000, Math.round(num));
}

export function normalizeTaskDoc(docSnap) {
  const data = docSnap.data({ serverTimestamps: "estimate" }) || {};
  const createdAtMs = resolveTimestampMs(data.createdAt) ?? 0;
  const completedAtMs = resolveTimestampMs(data.completedAt);

  return {
    id: docSnap.id,
    title: data.title || "",
    notes: typeof data.notes === "string" ? data.notes : "",
    category: typeof data.category === "string" ? data.category.trim() : "",
    size: data.size || "M",
    priority: normalizePriority(data.priority),
    deadline: data.deadline || null,
    parentId: data.parentId || null,
    completed: Boolean(data.completed),
    completedAt: data.completedAt || null,
    completedAtMs,
    usedIgnition: Boolean(data.usedIgnition),
    trackedMinutes: normalizeTrackedMinutes(data.trackedMinutes),
    calendarWorkEventId: data.calendarWorkEventId || null,
    calendarDeadlineEventId: data.calendarDeadlineEventId || null,
    createdAt: data.createdAt || null,
    createdAtMs,
  };
}

export function subscribeToActiveTasks(uid, onTasks, onError) {
  if (!uid) return () => {};
  const q = query(getTasksCollection(uid), where("completed", "==", false));

  return onSnapshot(
    q,
    (snapshot) => {
      const tasks = snapshot.docs.map(normalizeTaskDoc);
      onTasks(tasks);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

export async function fetchRecentCompletedTasks(
  uid,
  days = 30,
  options = {}
) {
  if (!uid) return [];
  const { maxResults = 200, nowMs = Date.now() } = options;
  const safeDays = Math.max(1, Math.round(Number(days) || 30));
  const safeLimit = Math.max(1, Math.min(500, Math.round(Number(maxResults) || 200)));
  const cutoffTs = Timestamp.fromMillis(nowMs - safeDays * 86400000);

  const q = query(
    getTasksCollection(uid),
    where("completedAt", ">=", cutoffTs),
    orderBy("completedAt", "desc"),
    limit(safeLimit)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(normalizeTaskDoc).filter((task) => task.completed);
}

export async function createTaskDoc(uid, data) {
  const payload = {
    title: data.title.trim(),
    notes: typeof data.notes === "string" ? data.notes.trim() : "",
    category: typeof data.category === "string" ? data.category.trim() : "",
    size: data.size || "M",
    priority: normalizePriority(data.priority),
    deadline: data.deadline || null,
    parentId: data.parentId || null,
    completed: false,
    completedAt: null,
    usedIgnition: Boolean(data.usedIgnition),
    trackedMinutes: normalizeTrackedMinutes(data.trackedMinutes),
    calendarDeadlineEventId: null,
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(getTasksCollection(uid), payload);

  return {
    ...payload,
    id: docRef.id,
    calendarWorkEventId: null,
    completedAtMs: null,
    createdAtMs: Date.now(),
  };
}

export async function createProjectWithSubtasks(
  uid,
  projectData,
  steps = []
) {
  const colRef = getTasksCollection(uid);
  const parentRef = doc(colRef);
  const nowMs = Date.now();
  const cleanCategory =
    typeof projectData.category === "string"
      ? projectData.category.trim().slice(0, 60)
      : "";
  const cleanPriority = normalizePriority(projectData.priority);

  const parentPayload = {
    title: projectData.title.trim().slice(0, 300),
    notes:
      typeof projectData.notes === "string" ? projectData.notes.trim() : "",
    category: cleanCategory,
    size: projectData.size || "M",
    priority: cleanPriority,
    deadline: projectData.deadline || null,
    parentId: null,
    completed: false,
    completedAt: null,
    usedIgnition: false,
    trackedMinutes: 0,
    calendarDeadlineEventId: null,
    createdAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(parentRef, parentPayload);

  const subtaskDocs = [];
  for (const step of steps) {
    const stepRef = doc(colRef);
    const stepPayload = {
      title: step.title.trim().slice(0, 300),
      notes: "",
      category: cleanCategory,
      size: step.size || parentPayload.size,
      priority: cleanPriority,
      deadline: null,
      parentId: parentRef.id,
      completed: false,
      completedAt: null,
      usedIgnition: false,
      trackedMinutes: 0,
      calendarDeadlineEventId: null,
      createdAt: serverTimestamp(),
    };
    batch.set(stepRef, stepPayload);
    subtaskDocs.push({
      ...stepPayload,
      id: stepRef.id,
      calendarWorkEventId: null,
      completedAtMs: null,
      createdAtMs: nowMs,
    });
  }

  await batch.commit();

  const parentTask = {
    ...parentPayload,
    id: parentRef.id,
    calendarWorkEventId: null,
    completedAtMs: null,
    createdAtMs: nowMs,
  };

  return {
    parentTask,
    subtaskDocs,
    allCreated: [parentTask, ...subtaskDocs],
  };
}

export async function updateTaskDoc(uid, taskId, updates) {
  const taskRef = doc(db, "users", uid, "tasks", taskId);
  await updateDoc(taskRef, updates);
}

export async function batchUpdateTasks(uid, entries) {
  if (!entries || entries.length === 0) return;
  const chunkSize = 450;
  for (let i = 0; i < entries.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const entry of entries.slice(i, i + chunkSize)) {
      const taskRef = doc(db, "users", uid, "tasks", entry.id);
      batch.update(taskRef, entry.updates);
    }
    await batch.commit();
  }
}

export async function batchDeleteTasks(uid, taskIds) {
  if (!taskIds || taskIds.length === 0) return;
  const chunkSize = 450;
  for (let i = 0; i < taskIds.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const id of taskIds.slice(i, i + chunkSize)) {
      const taskRef = doc(db, "users", uid, "tasks", id);
      batch.delete(taskRef);
    }
    await batch.commit();
  }
}

export async function batchRestoreTasks(uid, taskSnapshots) {
  if (!taskSnapshots || taskSnapshots.length === 0) return;
  const chunkSize = 450;
  for (let i = 0; i < taskSnapshots.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const snap of taskSnapshots.slice(i, i + chunkSize)) {
      const taskRef = doc(db, "users", uid, "tasks", snap.id);
      const payload = {
        title: snap.title || "",
        notes: typeof snap.notes === "string" ? snap.notes : "",
        category: typeof snap.category === "string" ? snap.category : "",
        size: snap.size || "M",
        priority: normalizePriority(snap.priority),
        deadline: snap.deadline || null,
        parentId: snap.parentId || null,
        completed: Boolean(snap.completed),
        completedAt: snap.completed
          ? snap.completedAt || serverTimestamp()
          : null,
        usedIgnition: Boolean(snap.usedIgnition),
        trackedMinutes: normalizeTrackedMinutes(snap.trackedMinutes),
        calendarDeadlineEventId: null,
        createdAt: snap.createdAt || serverTimestamp(),
      };
      batch.set(taskRef, payload);
    }
    await batch.commit();
  }
}
