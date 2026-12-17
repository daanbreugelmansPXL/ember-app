import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  Loader2,
  Plus,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  auth,
  db,
  ensureUserProfile,
  loginWithGoogle,
  logoutUser,
} from "./firebase";
import {
  clearCalendarTokenCache,
  connectGoogleCalendar,
  consumeCalendarAuthCallback,
  disconnectGoogleCalendar,
  getCalendarAccessToken,
} from "./services/calendarAuth";
import {
  normalizeUserSettings,
  saveUserSettings,
} from "./services/userSettings";
import {
  batchDeleteTasks,
  batchRestoreTasks,
  batchUpdateTasks,
  createProjectWithSubtasks,
  createTaskDoc,
  fetchRecentCompletedTasks,
  serverTimestamp,
  subscribeToActiveTasks,
  updateTaskDoc,
} from "./services/firestoreTasks";
import { runNinetyDayRollup } from "./services/statsRollup";
import {
  CalendarAuthError,
  clearAllSyncedDeadlineEvents,
  deleteTaskCalendarEvents,
  fetchCalendarList,
  fetchUpcomingBusyEvents,
  syncTaskCalendarEvents,
} from "./services/googleCalendar";
import { computeRadar } from "./utils/radarEngine";
import {
  buildSubtaskMetrics,
  compareTasksForDisplay,
  formatDurationLabel,
  getParentIdsWithSubtasks,
  getTaskDuration,
  isActionableTask,
} from "./utils/schedule";
import { isCampfireEveningHour } from "./utils/timeContext";
import {
  loadLastSelectedCategory,
  saveLastSelectedCategory,
} from "./utils/quickDrop";
import { LoginScreen } from "./components/LoginScreen";
import {
  DesktopSidebar,
  MobileDock,
  MobileHeader,
} from "./components/Navigation";
import { TimeContextBar } from "./components/TimeContextBar";
import { QuickDropModal } from "./components/QuickDropModal";
import { PlanView } from "./components/PlanView";
import { TaskEditModal } from "./components/TaskEditModal";
import { SettingsModal } from "./components/SettingsModal";
import { StatusToast } from "./components/StatusToast";
import { UndoToast } from "./components/UndoToast";

function isTypingElement(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);

  const [activeTasksList, setActiveTasksList] = useState([]);
  const [recentCompletedTasks, setRecentCompletedTasks] = useState([]);
  const [activeTasksLoaded, setActiveTasksLoaded] = useState(false);
  const [recentCompletedLoaded, setRecentCompletedLoaded] = useState(false);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState("");
  const [busyTaskIds, setBusyTaskIds] = useState(() => new Set());

  const [activeView, setActiveView] = useState("now");
  const [timeOverrideMinutes, setTimeOverrideMinutes] = useState(null);
  const [isQuickDropOpen, setIsQuickDropOpen] = useState(false);
  const [isCampfireOpen, setIsCampfireOpen] = useState(false);
  const [clockTick, setClockTick] = useState(() => Date.now());

  const [calendarConnected, setCalendarConnected] = useState(false);
  const [isCheckingCalendar, setIsCheckingCalendar] = useState(false);
  const [isLoadingCalendarEvents, setIsLoadingCalendarEvents] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [calendarError, setCalendarError] = useState("");
  const [statusToast, setStatusToast] = useState(null);
  const didJustConnectRef = useRef(false);
  const callbackHandledRef = useRef(false);
  const persistedSettingsKeyRef = useRef(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [editingTaskState, setEditingTaskState] = useState(null);
  const [isSavingTask, setIsSavingTask] = useState(false);
  const [lastSelectedCategory, setLastSelectedCategory] = useState("");
  const savingTaskRef = useRef(false);

  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [undoToast, setUndoToast] = useState(null);
  const undoTimerRef = useRef(null);
  const rolledUpUidRef = useRef(null);

  const tasks = useMemo(() => {
    const byId = new Map();
    for (const task of recentCompletedTasks) {
      if (task?.id) byId.set(task.id, task);
    }
    for (const task of activeTasksList) {
      if (task?.id) byId.set(task.id, task);
    }
    return Array.from(byId.values());
  }, [activeTasksList, recentCompletedTasks]);

  const parentIdsWithSubtasks = useMemo(
    () => getParentIdsWithSubtasks(tasks),
    [tasks]
  );

  const subtaskMetrics = useMemo(() => buildSubtaskMetrics(tasks), [tasks]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.completed),
    [tasks]
  );

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.completed),
    [tasks]
  );

  const actionableActiveTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => isActionableTask(t, parentIdsWithSubtasks))
        .sort(compareTasksForDisplay),
    [activeTasks, parentIdsWithSubtasks]
  );

  const { settings: userSettings, needsPersist: settingsNeedPersist } =
    useMemo(
      () => normalizeUserSettings(profile?.settings),
      [profile?.settings]
    );

  const defaultQuickDropCategory = useMemo(() => {
    if (
      lastSelectedCategory &&
      userSettings.categories.includes(lastSelectedCategory)
    ) {
      return lastSelectedCategory;
    }
    return loadLastSelectedCategory(user?.uid, userSettings.categories);
  }, [lastSelectedCategory, user?.uid, userSettings.categories]);

  const radarData = useMemo(
    () =>
      computeRadar({
        events: calendarEvents,
        tasks,
        settings: userSettings,
        timeZone: userSettings.timeZone,
        now: new Date(clockTick),
      }),
    [calendarEvents, clockTick, tasks, userSettings]
  );

  const isCampfireEvening = useMemo(
    () =>
      isCampfireEveningHour(
        userSettings.campfireHour,
        userSettings.timeZone,
        new Date(clockTick)
      ),
    [clockTick, userSettings.campfireHour, userSettings.timeZone]
  );

  const effectiveAvailableMinutes = useMemo(() => {
    if (
      typeof timeOverrideMinutes === "number" &&
      Number.isFinite(timeOverrideMinutes) &&
      timeOverrideMinutes > 0
    ) {
      return timeOverrideMinutes;
    }
    if (calendarConnected && radarData.nextFreeSlot) {
      return radarData.nextFreeSlot.durationMinutes;
    }
    if (calendarConnected && !radarData.nextFreeSlot) {
      return 0;
    }
    return null;
  }, [calendarConnected, radarData.nextFreeSlot, timeOverrideMinutes]);

  const fittingNowTasks = useMemo(() => {
    if (effectiveAvailableMinutes === null) {
      return actionableActiveTasks;
    }
    if (effectiveAvailableMinutes <= 0) {
      return [];
    }
    return actionableActiveTasks.filter(
      (task) => getTaskDuration(task) <= effectiveAvailableMinutes
    );
  }, [actionableActiveTasks, effectiveAvailableMinutes]);

  const setTasksBusy = useCallback((ids, busy) => {
    setBusyTaskIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (busy) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let alignTimeoutId = null;
    let minuteIntervalId = null;

    const tickNow = () => {
      setClockTick(Date.now());
    };

    const msIntoCurrentMinute = Date.now() % 60000;
    const msUntilNextMinute = Math.max(50, 60000 - msIntoCurrentMinute);

    alignTimeoutId = setTimeout(() => {
      tickNow();
      minuteIntervalId = setInterval(tickNow, 60000);
    }, msUntilNextMinute);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tickNow();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (alignTimeoutId) clearTimeout(alignTimeoutId);
      if (minuteIntervalId) clearInterval(minuteIntervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearUndoTimer();
    };
  }, [clearUndoTimer]);

  useEffect(() => {
    if (callbackHandledRef.current) return;
    callbackHandledRef.current = true;
    const result = consumeCalendarAuthCallback();
    if (!result) return;
    setStatusToast({ type: result.type, message: result.message });
    if (result.type === "success") {
      didJustConnectRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!statusToast) return undefined;
    const timer = setTimeout(() => {
      setStatusToast(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [statusToast]);

  useEffect(() => {
    if (!user || !profile || !settingsNeedPersist) return;
    const persistKey = `${user.uid}:${JSON.stringify(userSettings)}`;
    if (persistedSettingsKeyRef.current === persistKey) return;
    persistedSettingsKeyRef.current = persistKey;
    saveUserSettings(user.uid, userSettings).catch((err) => {
      console.error("Failed to persist normalized settings:", err);
    });
  }, [profile, settingsNeedPersist, user, userSettings]);

  const runWithCalendarToken = useCallback(async (operation) => {
    const token = await getCalendarAccessToken(false);
    if (!token) {
      setCalendarConnected(false);
      return { skipped: true, value: null };
    }

    try {
      const value = await operation(token);
      setCalendarConnected(true);
      return { skipped: false, value };
    } catch (err) {
      if (
        err instanceof CalendarAuthError ||
        err?.status === 401 ||
        err?.status === 403
      ) {
        clearCalendarTokenCache();
        const freshToken = await getCalendarAccessToken(true);
        if (!freshToken) {
          setCalendarConnected(false);
          return { skipped: true, value: null };
        }
        try {
          const retryValue = await operation(freshToken);
          setCalendarConnected(true);
          return { skipped: false, value: retryValue };
        } catch (retryErr) {
          if (
            retryErr instanceof CalendarAuthError ||
            retryErr?.status === 401 ||
            retryErr?.status === 403
          ) {
            clearCalendarTokenCache();
            setCalendarConnected(false);
            return { skipped: true, value: null };
          }
          throw retryErr;
        }
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    let unsubscribeProfile = null;
    let unsubscribeTasks = null;
    let cancelled = false;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }
      if (unsubscribeTasks) {
        unsubscribeTasks();
        unsubscribeTasks = null;
      }

      if (!firebaseUser) {
        rolledUpUidRef.current = null;
        persistedSettingsKeyRef.current = null;
        clearCalendarTokenCache();
        setUser(null);
        setProfile(null);
        setActiveTasksList([]);
        setRecentCompletedTasks([]);
        setActiveTasksLoaded(false);
        setRecentCompletedLoaded(false);
        setCalendarEvents([]);
        setCalendarConnected(false);
        setIsCheckingCalendar(false);
        setIsLoadingCalendarEvents(false);
        setIsLoadingTasks(false);
        setCalendarError("");
        setTasksError("");
        setIsQuickDropOpen(false);
        setIsCampfireOpen(false);
        setEditingTaskState(null);
        setLastSelectedCategory("");
        setIsSettingsOpen(false);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      setAuthReady(true);
      setActiveTasksLoaded(false);
      setRecentCompletedLoaded(false);
      setIsLoadingTasks(true);
      setTasksError("");

      setIsCheckingCalendar(true);
      const shouldForceRefresh = didJustConnectRef.current;
      didJustConnectRef.current = false;
      getCalendarAccessToken(shouldForceRefresh)
        .then((token) => {
          if (!cancelled) {
            setCalendarConnected(Boolean(token));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCalendarConnected(false);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsCheckingCalendar(false);
          }
        });

      try {
        const initialProfile = await ensureUserProfile(firebaseUser);
        if (!cancelled) {
          setProfile(initialProfile);
        }
      } catch (err) {
        console.error("Failed to load or create user profile:", err);
      }

      unsubscribeProfile = onSnapshot(
        doc(db, "users", firebaseUser.uid),
        (snapshot) => {
          if (snapshot.exists()) {
            setProfile(snapshot.data());
          }
        },
        (err) => {
          console.error("Firestore profile listener error:", err);
        }
      );

      unsubscribeTasks = subscribeToActiveTasks(
        firebaseUser.uid,
        (nextActiveTasks) => {
          setActiveTasksList(nextActiveTasks);
          setActiveTasksLoaded(true);
          setIsLoadingTasks(false);
        },
        (err) => {
          setTasksError(err?.message || "Failed to load tasks from Firestore.");
          setActiveTasksLoaded(true);
          setIsLoadingTasks(false);
        }
      );

      fetchRecentCompletedTasks(firebaseUser.uid, 30)
        .then((recent) => {
          if (!cancelled) {
            setRecentCompletedTasks(recent);
            setRecentCompletedLoaded(true);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            console.error("Failed to fetch recent completed tasks:", err);
            setRecentCompletedLoaded(true);
          }
        });
    });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
      if (unsubscribeTasks) unsubscribeTasks();
    };
  }, []);

  useEffect(() => {
    if (!user || !activeTasksLoaded || !recentCompletedLoaded) return;
    if (rolledUpUidRef.current === user.uid) return;
    rolledUpUidRef.current = user.uid;

    runNinetyDayRollup(user.uid, {
      activeTasks: activeTasksList,
      recentCompletedTasks,
      timeZone: userSettings.timeZone,
    }).catch((err) => {
      console.error("90-day task roll-up failed:", err);
    });
  }, [
    activeTasksList,
    activeTasksLoaded,
    recentCompletedLoaded,
    recentCompletedTasks,
    user,
    userSettings.timeZone,
  ]);

  const refreshCalendarEvents = useCallback(async () => {
    if (!user || !calendarConnected) {
      setCalendarEvents([]);
      return;
    }

    setIsLoadingCalendarEvents(true);
    try {
      const res = await runWithCalendarToken((token) =>
        fetchUpcomingBusyEvents(token, userSettings.calendarRules, {
          timeZone: userSettings.timeZone,
          excludeCalendarIds: userSettings.emberDeadlinesCalendarId
            ? [userSettings.emberDeadlinesCalendarId]
            : [],
        })
      );
      if (res.skipped) {
        setCalendarEvents([]);
      } else {
        setCalendarEvents(Array.isArray(res.value) ? res.value : []);
        setCalendarError("");
      }
    } catch (err) {
      setCalendarError(
        err?.message || "Could not load upcoming Google Calendar events."
      );
    } finally {
      setIsLoadingCalendarEvents(false);
    }
  }, [
    calendarConnected,
    runWithCalendarToken,
    user,
    userSettings.calendarRules,
    userSettings.emberDeadlinesCalendarId,
    userSettings.timeZone,
  ]);

  useEffect(() => {
    if (!user || !calendarConnected) {
      setCalendarEvents([]);
      setIsLoadingCalendarEvents(false);
      return undefined;
    }

    let cancelled = false;
    setIsLoadingCalendarEvents(true);
    runWithCalendarToken((token) =>
      fetchUpcomingBusyEvents(token, userSettings.calendarRules, {
        timeZone: userSettings.timeZone,
        excludeCalendarIds: userSettings.emberDeadlinesCalendarId
          ? [userSettings.emberDeadlinesCalendarId]
          : [],
      })
    )
      .then((res) => {
        if (cancelled) return;
        if (res.skipped) {
          setCalendarEvents([]);
        } else {
          setCalendarEvents(Array.isArray(res.value) ? res.value : []);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setCalendarError(
          err?.message || "Could not load upcoming Google Calendar events."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingCalendarEvents(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    calendarConnected,
    runWithCalendarToken,
    user,
    userSettings.calendarRules,
    userSettings.emberDeadlinesCalendarId,
    userSettings.timeZone,
  ]);

  const syncCalendarForTargets = useCallback(
    async (uid, nextTasksList, targetTaskIds = []) => {
      const targetIdSet = new Set(targetTaskIds.filter(Boolean));
      const tasksToSync = nextTasksList.filter((task) => {
        if (!targetIdSet.has(task.id)) return false;
        const hasExistingEvent = Boolean(
          task.calendarDeadlineEventId || task.calendarWorkEventId
        );
        if (!userSettings.syncDeadlinesToCalendar) {
          return hasExistingEvent;
        }
        return Boolean((!task.completed && task.deadline) || hasExistingEvent);
      });

      if (tasksToSync.length === 0) return;

      const nextMetrics = buildSubtaskMetrics(nextTasksList);

      try {
        const res = await runWithCalendarToken(async (token) => {
          const idUpdates = [];
          let resolvedCalendarId =
            userSettings.emberDeadlinesCalendarId || null;

          for (const task of tasksToSync) {
            const parentMetrics = !task.parentId
              ? nextMetrics.get(task.id)
              : null;
            const durationOverride =
              parentMetrics && parentMetrics.total > 0
                ? parentMetrics.remainingMinutes
                : null;
            const result = await syncTaskCalendarEvents(token, task, {
              durationMinutesOverride: durationOverride,
              syncDeadlinesToCalendar: userSettings.syncDeadlinesToCalendar,
              emberDeadlinesCalendarId: resolvedCalendarId,
              timeZone: userSettings.timeZone,
            });
            if (
              result.emberDeadlinesCalendarId &&
              result.emberDeadlinesCalendarId !== resolvedCalendarId
            ) {
              resolvedCalendarId = result.emberDeadlinesCalendarId;
            }
            if (result.changed) {
              idUpdates.push({
                id: task.id,
                updates: {
                  calendarWorkEventId: result.calendarWorkEventId,
                  calendarDeadlineEventId: result.calendarDeadlineEventId,
                },
              });
            }
          }
          return { idUpdates, resolvedCalendarId };
        });

        if (res.skipped) return;

        if (res.value?.idUpdates?.length > 0) {
          await batchUpdateTasks(uid, res.value.idUpdates);
        }
        if (
          res.value?.resolvedCalendarId &&
          res.value.resolvedCalendarId !== userSettings.emberDeadlinesCalendarId
        ) {
          await saveUserSettings(uid, {
            ...userSettings,
            emberDeadlinesCalendarId: res.value.resolvedCalendarId,
          });
        }
        setCalendarError("");
      } catch (err) {
        setCalendarError(
          err?.message || "Google Calendar deadline sync failed."
        );
      }
    },
    [runWithCalendarToken, userSettings]
  );

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError("");
    try {
      const { profile: freshProfile } = await loginWithGoogle();
      if (freshProfile) {
        setProfile(freshProfile);
      }
    } catch (err) {
      if (err?.code !== "auth/popup-closed-by-user") {
        setLoginError(err?.message || "Sign in failed. Please try again.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleConnectCalendar = async () => {
    setCalendarError("");
    await connectGoogleCalendar();
  };

  const handleDisconnectCalendar = async () => {
    setCalendarError("");
    await disconnectGoogleCalendar();
    setCalendarConnected(false);
    setCalendarEvents([]);
    setStatusToast({
      type: "info",
      message: "Google Calendar disconnected.",
    });
  };

  const handleFetchCalendars = useCallback(async () => {
    const res = await runWithCalendarToken((token) => fetchCalendarList(token));
    if (res.skipped) {
      throw new Error("Google Calendar is not connected.");
    }
    return res.value || [];
  }, [runWithCalendarToken]);

  const handleSaveSettings = async (nextSettings, categoryRenames = {}) => {
    if (!user || isSavingSettings) return;
    setIsSavingSettings(true);
    setTasksError("");

    try {
      const saved = await saveUserSettings(user.uid, nextSettings);

      const renameEntries = Object.entries(categoryRenames).filter(
        ([oldName, newName]) => oldName && newName && oldName !== newName
      );
      if (renameEntries.length > 0) {
        const renameMap = new Map(renameEntries);
        const taskUpdates = tasks
          .filter((t) => renameMap.has(t.category))
          .map((t) => ({
            id: t.id,
            updates: { category: renameMap.get(t.category) },
          }));
        if (taskUpdates.length > 0) {
          await batchUpdateTasks(user.uid, taskUpdates);
        }

        setRecentCompletedTasks((prev) =>
          prev.map((t) =>
            renameMap.has(t.category)
              ? { ...t, category: renameMap.get(t.category) }
              : t
          )
        );
      }

      if (
        userSettings.syncDeadlinesToCalendar &&
        !saved.syncDeadlinesToCalendar &&
        calendarConnected
      ) {
        try {
          const clearedRes = await runWithCalendarToken((token) =>
            clearAllSyncedDeadlineEvents(
              token,
              tasks,
              userSettings.emberDeadlinesCalendarId
            )
          );
          if (!clearedRes.skipped && clearedRes.value?.length > 0) {
            await batchUpdateTasks(user.uid, clearedRes.value);
          }
        } catch (err) {
          setCalendarError(
            err?.message || "Could not clear synced Ember Deadlines events."
          );
        }
      }

      setIsSettingsOpen(false);
      setStatusToast({
        type: "success",
        message: "Settings saved.",
      });
    } catch (err) {
      setTasksError(err?.message || "Could not save settings.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleLogout = async () => {
    clearUndoTimer();
    setUndoToast(null);
    rolledUpUidRef.current = null;
    persistedSettingsKeyRef.current = null;
    clearCalendarTokenCache();
    await logoutUser();
    setCalendarConnected(false);
    setCalendarEvents([]);
    setActiveTasksList([]);
    setRecentCompletedTasks([]);
    setActiveTasksLoaded(false);
    setRecentCompletedLoaded(false);
    setCalendarError("");
    setTasksError("");
    setIsQuickDropOpen(false);
    setIsCampfireOpen(false);
    setEditingTaskState(null);
    setLastSelectedCategory("");
    setIsSettingsOpen(false);
  };

  const handleCreateFromQuickDrop = async (submission) => {
    if (!user || savingTaskRef.current) return;
    savingTaskRef.current = true;
    setIsSavingTask(true);
    setTasksError("");

    try {
      let nextTasksList = tasks;
      let syncIds = [];

      if (submission.isProject) {
        const { parentTask, allCreated } = await createProjectWithSubtasks(
          user.uid,
          {
            title: submission.title,
            category: submission.category,
            size: submission.parentSize,
            priority: submission.priority,
            deadline: submission.deadline,
          },
          submission.steps
        );
        nextTasksList = [...tasks, ...allCreated];
        syncIds = [parentTask.id];
      } else {
        const created = await createTaskDoc(user.uid, {
          title: submission.title,
          category: submission.category,
          size: submission.size,
          priority: submission.priority,
          deadline: submission.deadline,
          parentId: null,
        });
        nextTasksList = [...tasks, created];
        syncIds = [created.id];
      }

      if (submission.category) {
        saveLastSelectedCategory(user.uid, submission.category);
        setLastSelectedCategory(submission.category);
      }

      setIsQuickDropOpen(false);
      setIsSavingTask(false);
      savingTaskRef.current = false;

      setStatusToast({
        type: "success",
        message: submission.isProject ? "Project added." : "Task added.",
      });

      await syncCalendarForTargets(user.uid, nextTasksList, syncIds);
    } catch (err) {
      setTasksError(err?.message || "Could not create task.");
      setIsSavingTask(false);
      savingTaskRef.current = false;
    }
  };

  const handleAddSubtaskInline = async (parentTask, { title, size }) => {
    if (!user || !parentTask) return;
    setTasksBusy([parentTask.id], true);
    setTasksError("");

    try {
      const created = await createTaskDoc(user.uid, {
        title,
        size,
        category: parentTask.category,
        priority: parentTask.priority,
        deadline: null,
        parentId: parentTask.id,
      });
      const nextTasksList = [...tasks, created];
      await syncCalendarForTargets(user.uid, nextTasksList, [parentTask.id]);
    } catch (err) {
      setTasksError(err?.message || "Could not add step.");
    } finally {
      setTasksBusy([parentTask.id], false);
    }
  };

  const handleSaveEditedTask = async (task, updates) => {
    if (!user || !task || savingTaskRef.current) return;
    savingTaskRef.current = true;
    setIsSavingTask(true);
    setTasksError("");

    try {
      await updateTaskDoc(user.uid, task.id, updates);

      const updatedTask = { ...task, ...updates };
      if (task.completed) {
        setRecentCompletedTasks((prev) =>
          prev.map((t) => (t.id === task.id ? updatedTask : t))
        );
      }

      setEditingTaskState(null);
      setIsSavingTask(false);
      savingTaskRef.current = false;

      const nextTasksList = tasks.map((t) =>
        t.id === task.id ? updatedTask : t
      );
      const targetIds = [task.id];
      if (task.parentId) {
        targetIds.push(task.parentId);
      }
      await syncCalendarForTargets(user.uid, nextTasksList, targetIds);
    } catch (err) {
      setTasksError(err?.message || "Could not update task.");
      setIsSavingTask(false);
      savingTaskRef.current = false;
    }
  };

  const handleDeleteTask = async (task) => {
    if (!user || !task) return;

    const childSubtasks = tasks.filter((t) => t.parentId === task.id);
    const tasksToDelete = [task, ...childSubtasks];
    const deleteIds = tasksToDelete.map((t) => t.id);
    const deleteIdSet = new Set(deleteIds);

    setTasksBusy(deleteIds, true);
    setIsSavingTask(true);
    setTasksError("");

    try {
      await batchDeleteTasks(user.uid, deleteIds);
      setRecentCompletedTasks((prev) =>
        prev.filter((t) => !deleteIdSet.has(t.id))
      );

      if (editingTaskState?.task?.id === task.id) {
        setEditingTaskState(null);
      }

      clearUndoTimer();
      setUndoToast({
        type: "delete",
        message:
          tasksToDelete.length > 1
            ? "Project & steps deleted"
            : "Task deleted",
        snapshotTasks: tasksToDelete,
      });
      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
        undoTimerRef.current = null;
      }, 6000);

      const hadAnyCalendarEvents = tasksToDelete.some((deletedTask) =>
        Boolean(
          deletedTask.calendarWorkEventId ||
            deletedTask.calendarDeadlineEventId
        )
      );

      const remainingTasks = tasks.filter((t) => !deleteIdSet.has(t.id));

      if (hadAnyCalendarEvents) {
        try {
          await runWithCalendarToken(async (token) => {
            for (const deletedTask of tasksToDelete) {
              await deleteTaskCalendarEvents(token, deletedTask, {
                emberDeadlinesCalendarId: userSettings.emberDeadlinesCalendarId,
              });
            }
          });
        } catch (err) {
          setCalendarError(
            err?.message || "Could not delete linked Google Calendar events."
          );
        }
      }

      if (task.parentId && !deleteIdSet.has(task.parentId)) {
        await syncCalendarForTargets(user.uid, remainingTasks, [
          task.parentId,
        ]);
      }
    } catch (err) {
      setTasksError(err?.message || "Could not delete task.");
    } finally {
      setTasksBusy(deleteIds, false);
      setIsSavingTask(false);
    }
  };

  const completeSingleTaskAndClearCalendar = useCallback(
    async (taskToComplete) => {
      if (!user || !taskToComplete) return;

      await updateTaskDoc(user.uid, taskToComplete.id, {
        completed: true,
        completedAt: serverTimestamp(),
      });

      const completedTaskSnapshot = {
        ...taskToComplete,
        completed: true,
        completedAtMs: Date.now(),
        calendarWorkEventId: null,
        calendarDeadlineEventId: null,
      };
      setRecentCompletedTasks((prev) => [
        completedTaskSnapshot,
        ...prev.filter((t) => t.id !== taskToComplete.id),
      ]);

      const hadCalendarEvents = Boolean(
        taskToComplete.calendarWorkEventId ||
          taskToComplete.calendarDeadlineEventId
      );

      const nextTasksList = tasks.map((t) =>
        t.id === taskToComplete.id ? completedTaskSnapshot : t
      );

      if (hadCalendarEvents) {
        try {
          const res = await runWithCalendarToken((token) =>
            deleteTaskCalendarEvents(token, taskToComplete, {
              emberDeadlinesCalendarId: userSettings.emberDeadlinesCalendarId,
            })
          );
          if (!res.skipped) {
            await updateTaskDoc(user.uid, taskToComplete.id, {
              calendarWorkEventId: null,
              calendarDeadlineEventId: null,
            });
          }
        } catch (err) {
          setCalendarError(
            err?.message ||
              "Could not remove Google Calendar event for completed task."
          );
        }
      }

      if (taskToComplete.parentId) {
        await syncCalendarForTargets(user.uid, nextTasksList, [
          taskToComplete.parentId,
        ]);
      }
    },
    [
      runWithCalendarToken,
      syncCalendarForTargets,
      tasks,
      user,
      userSettings.emberDeadlinesCalendarId,
    ]
  );

  const handleToggleComplete = async (task) => {
    if (!user) return;

    if (!task.completed) {
      const childSubtasks = !task.parentId
        ? tasks.filter((t) => t.parentId === task.id)
        : [];

      if (!task.parentId && childSubtasks.length > 0) {
        const openChildren = childSubtasks.filter((t) => !t.completed);
        const toComplete = [task, ...openChildren];
        const toCompleteIds = toComplete.map((t) => t.id);

        setTasksBusy(toCompleteIds, true);
        setTasksError("");

        try {
          if (openChildren.length > 0) {
            await batchUpdateTasks(
              user.uid,
              toCompleteIds.map((id) => ({
                id,
                updates: {
                  completed: true,
                  completedAt: serverTimestamp(),
                },
              }))
            );
          } else {
            await updateTaskDoc(user.uid, task.id, {
              completed: true,
              completedAt: serverTimestamp(),
            });
          }

          const nowMs = Date.now();
          const completedSnapshots = toComplete.map((item) => ({
            ...item,
            completed: true,
            completedAtMs: nowMs,
            calendarWorkEventId: null,
            calendarDeadlineEventId: null,
          }));
          const completedIdSet = new Set(toCompleteIds);
          setRecentCompletedTasks((prev) => [
            ...completedSnapshots,
            ...prev.filter((t) => !completedIdSet.has(t.id)),
          ]);

          const tasksWithCalendar = toComplete.filter((item) =>
            Boolean(item.calendarWorkEventId || item.calendarDeadlineEventId)
          );
          if (tasksWithCalendar.length > 0) {
            try {
              const res = await runWithCalendarToken(async (token) => {
                for (const item of tasksWithCalendar) {
                  await deleteTaskCalendarEvents(token, item, {
                    emberDeadlinesCalendarId:
                      userSettings.emberDeadlinesCalendarId,
                  });
                }
              });
              if (!res.skipped) {
                await batchUpdateTasks(
                  user.uid,
                  tasksWithCalendar.map((item) => ({
                    id: item.id,
                    updates: {
                      calendarWorkEventId: null,
                      calendarDeadlineEventId: null,
                    },
                  }))
                );
              }
            } catch (err) {
              setCalendarError(
                err?.message ||
                  "Could not remove Google Calendar event for completed project."
              );
            }
          }

          clearUndoTimer();
          setUndoToast({
            type: "complete",
            message: "Project completed",
            taskIds: toCompleteIds,
          });
          undoTimerRef.current = setTimeout(() => {
            setUndoToast(null);
            undoTimerRef.current = null;
          }, 6000);
        } catch (err) {
          setTasksError(err?.message || "Could not complete project.");
        } finally {
          setTasksBusy(toCompleteIds, false);
        }
        return;
      }

      let isLastOpenStep = false;
      if (task.parentId) {
        const parentTask = tasks.find((t) => t.id === task.parentId);
        const otherOpenSubtasks = tasks.filter(
          (t) => t.parentId === task.parentId && t.id !== task.id && !t.completed
        );
        if (
          parentTask &&
          !parentTask.completed &&
          otherOpenSubtasks.length === 0
        ) {
          isLastOpenStep = true;
        }
      }

      setTasksBusy([task.id], true);
      setTasksError("");

      try {
        await completeSingleTaskAndClearCalendar(task);

        clearUndoTimer();
        setUndoToast({
          type: "complete",
          message: isLastOpenStep
            ? "Step completed · Project ready to finish"
            : "Task completed",
          taskIds: [task.id],
        });
        undoTimerRef.current = setTimeout(() => {
          setUndoToast(null);
          undoTimerRef.current = null;
        }, 6000);
      } catch (err) {
        setTasksError(err?.message || "Could not complete task.");
      } finally {
        setTasksBusy([task.id], false);
      }
      return;
    }

    // Reopen completed task
    const nextTasksList = tasks.map((t) =>
      t.id === task.id
        ? { ...t, completed: false, completedAt: null, completedAtMs: null }
        : t
    );

    setTasksBusy([task.id], true);
    setTasksError("");

    try {
      await updateTaskDoc(user.uid, task.id, {
        completed: false,
        completedAt: null,
      });
      setRecentCompletedTasks((prev) => prev.filter((t) => t.id !== task.id));
      const targetIds = [task.id];
      if (task.parentId) {
        targetIds.push(task.parentId);
      }
      await syncCalendarForTargets(user.uid, nextTasksList, targetIds);
    } catch (err) {
      setTasksError(err?.message || "Could not reopen task.");
    } finally {
      setTasksBusy([task.id], false);
    }
  };

  const handleUndoToast = useCallback(async () => {
    if (!user || !undoToast) return;
    const currentToast = undoToast;
    clearUndoTimer();
    setUndoToast(null);

    if (currentToast.type === "delete") {
      const snapshots = currentToast.snapshotTasks || [];
      if (snapshots.length === 0) return;

      const restoredIds = snapshots.map((s) => s.id);
      const restoredWithoutEvents = snapshots.map((s) => ({
        ...s,
        calendarWorkEventId: null,
        calendarDeadlineEventId: null,
      }));
      const existingIds = new Set(tasks.map((t) => t.id));
      const mergedTasks = [
        ...tasks.filter((t) => !restoredIds.includes(t.id)),
        ...restoredWithoutEvents,
      ].filter((t) => existingIds.has(t.id) || restoredIds.includes(t.id));

      const activeRestored = restoredWithoutEvents.filter((t) => !t.completed);

      setTasksBusy(restoredIds, true);
      setTasksError("");

      try {
        await batchRestoreTasks(user.uid, snapshots);
        const completedRestored = restoredWithoutEvents.filter(
          (t) => t.completed
        );
        if (completedRestored.length > 0) {
          const restoredCompletedIds = new Set(
            completedRestored.map((t) => t.id)
          );
          setRecentCompletedTasks((prev) => [
            ...completedRestored,
            ...prev.filter((t) => !restoredCompletedIds.has(t.id)),
          ]);
        }
        const targetIds = new Set(activeRestored.map((t) => t.id));
        for (const restored of activeRestored) {
          if (restored.parentId) {
            targetIds.add(restored.parentId);
          }
        }
        await syncCalendarForTargets(
          user.uid,
          mergedTasks,
          Array.from(targetIds)
        );
      } catch (err) {
        setTasksError(err?.message || "Could not restore deleted task.");
      } finally {
        setTasksBusy(restoredIds, false);
      }
      return;
    }

    // Undo task completion
    const idsToRestore = currentToast.taskIds || [];
    if (idsToRestore.length === 0) return;

    const idSet = new Set(idsToRestore);
    const nextTasksList = tasks.map((t) =>
      idSet.has(t.id)
        ? {
            ...t,
            completed: false,
            completedAt: null,
            completedAtMs: null,
            calendarWorkEventId: null,
            calendarDeadlineEventId: null,
          }
        : t
    );

    setTasksBusy(idsToRestore, true);
    setTasksError("");

    try {
      await batchUpdateTasks(
        user.uid,
        idsToRestore.map((id) => ({
          id,
          updates: {
            completed: false,
            completedAt: null,
            calendarWorkEventId: null,
            calendarDeadlineEventId: null,
          },
        }))
      );
      setRecentCompletedTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
      const targetIds = new Set(idsToRestore);
      for (const t of tasks) {
        if (idSet.has(t.id) && t.parentId) {
          targetIds.add(t.parentId);
        }
      }
      await syncCalendarForTargets(
        user.uid,
        nextTasksList,
        Array.from(targetIds)
      );
    } catch (err) {
      setTasksError(err?.message || "Could not undo task completion.");
    } finally {
      setTasksBusy(idsToRestore, false);
    }
  }, [clearUndoTimer, setTasksBusy, syncCalendarForTargets, tasks, undoToast, user]);

  // Global keyboard shortcuts (PC): Ctrl/Cmd+Z, N, Escape
  useEffect(() => {
    if (!user) return;

    const handleGlobalKeyDown = (event) => {
      if (event.key === "Escape") {
        if (isQuickDropOpen && !isSavingTask) {
          event.preventDefault();
          setIsQuickDropOpen(false);
        } else if (editingTaskState && !isSavingTask) {
          event.preventDefault();
          setEditingTaskState(null);
        } else if (isCampfireOpen) {
          event.preventDefault();
          setIsCampfireOpen(false);
        } else if (isSettingsOpen && !isSavingSettings) {
          event.preventDefault();
          setIsSettingsOpen(false);
        }
        return;
      }

      if (isTypingElement(event.target)) {
        return;
      }

      const keyLower = event.key.toLowerCase();

      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        keyLower === "z"
      ) {
        if (undoToast) {
          event.preventDefault();
          handleUndoToast();
        }
        return;
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey &&
        keyLower === "n"
      ) {
        if (
          !isQuickDropOpen &&
          !editingTaskState &&
          !isCampfireOpen &&
          !isSettingsOpen
        ) {
          event.preventDefault();
          setIsQuickDropOpen(true);
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [
    editingTaskState,
    handleUndoToast,
    isCampfireOpen,
    isQuickDropOpen,
    isSavingSettings,
    isSavingTask,
    isSettingsOpen,
    undoToast,
    user,
  ]);

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#07090e] text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-orange-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        isLoggingIn={isLoggingIn}
        error={loginError}
      />
    );
  }

  const calendarNeedsReconnect = !isCheckingCalendar && !calendarConnected;

  return (
    <div className="min-h-dvh bg-[#07090e] text-slate-100">
      <MobileHeader
        user={user}
        profile={profile}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <div className="lg:flex lg:min-h-dvh">
        <DesktopSidebar
          user={user}
          profile={profile}
          activeView={activeView}
          onSelectView={setActiveView}
          openActionableCount={actionableActiveTasks.length}
          isCampfireEvening={isCampfireEvening}
          onOpenQuickDrop={() => setIsQuickDropOpen(true)}
          onOpenCampfire={() => setIsCampfireOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onLogout={handleLogout}
        />

        <main className="min-w-0 flex-1 overflow-x-clip px-4 py-4 pb-28 sm:px-6 lg:px-10 lg:py-7 lg:pb-12">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Subtle inline Calendar / Firestore alerts */}
            {calendarError && !calendarNeedsReconnect && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2.5 rounded-md border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{calendarError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCalendarError("")}
                  aria-label="Dismiss error"
                  className="cursor-pointer text-amber-300/80 hover:text-amber-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {tasksError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-500/30 bg-red-950/30 px-4 py-3 text-xs text-red-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{tasksError}</span>
              </div>
            )}

            {/* VIEW 1: NOW (Frictionless Execution Surface) */}
            {activeView === "now" && (
              <div className="space-y-4">
                <TimeContextBar
                  calendarConnected={calendarConnected}
                  isLoadingCalendar={isLoadingCalendarEvents}
                  nextFreeSlot={radarData.nextFreeSlot}
                  horizonStatus={radarData.horizonStatus}
                  timeOverrideMinutes={timeOverrideMinutes}
                  onSelectOverride={setTimeOverrideMinutes}
                  onRefreshCalendar={refreshCalendarEvents}
                  onConnectCalendar={handleConnectCalendar}
                />

                {/* Calm Now Workspace Card */}
                <section
                  aria-label="Now focus options"
                  className="rounded-lg border border-slate-800/90 bg-[#0b1019]/90 p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-orange-400" />
                      <h1 className="text-sm font-semibold text-slate-100">
                        Now
                      </h1>
                    </div>
                    <span className="text-xs tabular-nums text-slate-400">
                      {effectiveAvailableMinutes === null
                        ? `${actionableActiveTasks.length} open`
                        : `${fittingNowTasks.length} fitting · ${formatDurationLabel(effectiveAvailableMinutes)}`}
                    </span>
                  </div>

                  {isLoadingTasks ? (
                    <div className="flex items-center justify-center py-10 text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
                    </div>
                  ) : fittingNowTasks.length === 0 ? (
                    <div className="mt-4 rounded-md border border-dashed border-slate-800 bg-[#080b12] px-4 py-6 text-center">
                      <p className="text-xs font-medium text-slate-300">
                        {actionableActiveTasks.length === 0
                          ? "No open tasks yet."
                          : "No open tasks fit this time block."}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {actionableActiveTasks.length === 0
                          ? "Capture one in seconds with Quick-Drop."
                          : "Pick a larger time override above or review your list in Plan."}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsQuickDropOpen(true)}
                        className="mt-3 inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-orange-400/40 bg-orange-600 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Quick-Drop</span>
                      </button>
                    </div>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {fittingNowTasks.slice(0, 2).map((task) => {
                        const isBusy = busyTaskIds.has(task.id);
                        return (
                          <li
                            key={task.id}
                            className="flex items-center justify-between gap-3 rounded-md border border-slate-800/90 bg-[#090d15] px-3.5 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <input
                                type="checkbox"
                                checked={Boolean(task.completed)}
                                disabled={isBusy}
                                onChange={() => handleToggleComplete(task)}
                                aria-label={`Complete ${task.title}`}
                                className="ember-checkbox"
                              />
                              <span className="truncate text-sm font-medium text-slate-100">
                                {task.title}
                              </span>
                            </div>
                            <span className="shrink-0 rounded border border-slate-700/80 bg-[#101622] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
                              {formatDurationLabel(getTaskDuration(task))}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <p className="mt-3 text-[11px] text-slate-500">
                    Draw Two, Sprint Packs &amp; 2-Minute Ignition arrive in Phase 1.6.
                  </p>
                </section>

                {/* Warm Campfire Trigger */}
                <button
                  type="button"
                  onClick={() => setIsCampfireOpen(true)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    isCampfireEvening
                      ? "border-amber-500/45 bg-amber-950/25 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.12)] hover:bg-amber-950/35"
                      : "border-slate-800/90 bg-[#0b1019]/80 text-slate-300 hover:border-amber-500/35 hover:text-amber-100"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                        isCampfireEvening
                          ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                          : "border-slate-700/80 bg-[#101622] text-amber-400/80"
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold">
                        Campfire Check-in
                      </span>
                      <span className="block truncate text-[11px] text-slate-400">
                        {isCampfireEvening
                          ? "Evening window is open — wind down in 30–45s"
                          : "Open anytime to wrap up the day"}
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 text-xs font-medium text-amber-300/90">
                    Open
                  </span>
                </button>
              </div>
            )}

            {/* VIEW 2: PLAN (Projects & Tasks Management) */}
            {activeView === "plan" && (
              <PlanView
                allTasks={tasks}
                activeTasks={activeTasks}
                completedTasks={completedTasks}
                subtaskMetrics={subtaskMetrics}
                categories={userSettings.categories}
                timeZone={userSettings.timeZone}
                isLoading={isLoadingTasks}
                busyTaskIds={busyTaskIds}
                onOpenQuickDrop={() => setIsQuickDropOpen(true)}
                onToggleComplete={handleToggleComplete}
                onAddSubtask={handleAddSubtaskInline}
                onOpenEdit={(task, parentTask = null) =>
                  setEditingTaskState({
                    task,
                    parentTask:
                      parentTask ||
                      (task.parentId
                        ? tasks.find((t) => t.id === task.parentId) || null
                        : null),
                  })
                }
                onDeleteTask={handleDeleteTask}
              />
            )}
          </div>
        </main>
      </div>

      <MobileDock
        activeView={activeView}
        onSelectView={setActiveView}
        openActionableCount={actionableActiveTasks.length}
        isCampfireEvening={isCampfireEvening}
        onOpenQuickDrop={() => setIsQuickDropOpen(true)}
        onOpenCampfire={() => setIsCampfireOpen(true)}
      />

      {isQuickDropOpen && (
        <QuickDropModal
          categories={userSettings.categories}
          defaultCategory={defaultQuickDropCategory}
          timeZone={userSettings.timeZone}
          isSaving={isSavingTask}
          onClose={() => {
            if (!isSavingTask) {
              setIsQuickDropOpen(false);
            }
          }}
          onSubmit={handleCreateFromQuickDrop}
        />
      )}

      {editingTaskState?.task && (
        <TaskEditModal
          key={editingTaskState.task.id}
          task={editingTaskState.task}
          parentTask={editingTaskState.parentTask}
          hasSubtasks={Boolean(
            !editingTaskState.task.parentId &&
              (subtaskMetrics.get(editingTaskState.task.id)?.total ?? 0) > 0
          )}
          remainingSubtaskMinutes={
            !editingTaskState.task.parentId
              ? (subtaskMetrics.get(editingTaskState.task.id)
                  ?.remainingMinutes ?? null)
              : null
          }
          categories={userSettings.categories}
          timeZone={userSettings.timeZone}
          isSaving={isSavingTask}
          onClose={() => {
            if (!isSavingTask) {
              setEditingTaskState(null);
            }
          }}
          onSave={handleSaveEditedTask}
          onDelete={handleDeleteTask}
        />
      )}

      {isCampfireOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setIsCampfireOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="campfire-shell-title"
            className="w-full max-w-md rounded-lg border border-amber-500/35 bg-[#0c1018] p-5 shadow-2xl shadow-black/80"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h2
                  id="campfire-shell-title"
                  className="text-sm font-semibold text-amber-100"
                >
                  Campfire Check-in
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCampfireOpen(false)}
                aria-label="Close Campfire Check-in"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-800 bg-[#101622] text-slate-400 hover:border-slate-600 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              The 3-step evening check-in &amp; Campfire Insights arrive in Phase 1.8.
            </p>
          </div>
        </div>
      )}

      {isSettingsOpen && (
        <SettingsModal
          settings={userSettings}
          calendarConnected={calendarConnected}
          isCheckingCalendar={isCheckingCalendar}
          onConnectCalendar={handleConnectCalendar}
          onDisconnectCalendar={handleDisconnectCalendar}
          onFetchCalendars={handleFetchCalendars}
          onSave={handleSaveSettings}
          onClose={() => {
            if (!isSavingSettings) {
              setIsSettingsOpen(false);
            }
          }}
          isSaving={isSavingSettings}
        />
      )}

      <UndoToast
        toast={undoToast}
        onUndo={handleUndoToast}
        onDismiss={() => {
          clearUndoTimer();
          setUndoToast(null);
        }}
      />

      {!undoToast && (
        <StatusToast
          toast={statusToast}
          onDismiss={() => setStatusToast(null)}
        />
      )}
    </div>
  );
}
