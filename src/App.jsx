import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { AlertTriangle, Loader2, Unplug, X } from "lucide-react";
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
import { selectTopQuests } from "./utils/questScorer";
import {
  buildSubtaskMetrics,
  getParentIdsWithSubtasks,
  isActionableTask,
  isTimestampToday,
} from "./utils/schedule";
import { LoginScreen } from "./components/LoginScreen";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { HorizonStrip } from "./components/HorizonStrip";
import { QuestBoard } from "./components/QuestBoard";
import { TaskSections } from "./components/TaskSections";
import { CommandDock } from "./components/CommandDock";
import { TaskModal } from "./components/TaskModal";
import { RadarDrawer } from "./components/RadarDrawer";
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

  const [activeMode, setActiveMode] = useState("cockpit");
  const [questLogTab, setQuestLogTab] = useState("active");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [energyFilter, setEnergyFilter] = useState("all");
  const [collapsedParentIds, setCollapsedParentIds] = useState(() => new Set());

  const [isCompletedPulsing, setIsCompletedPulsing] = useState(false);
  const pulseTimerRef = useRef(null);

  const [calendarConnected, setCalendarConnected] = useState(false);
  const [isCheckingCalendar, setIsCheckingCalendar] = useState(false);
  const [isLoadingCalendarEvents, setIsLoadingCalendarEvents] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [calendarError, setCalendarError] = useState("");
  const [statusToast, setStatusToast] = useState(null);
  const didJustConnectRef = useRef(false);
  const callbackHandledRef = useRef(false);
  const persistedSettingsKeyRef = useRef(null);

  const [radarDrawerDate, setRadarDrawerDate] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [taskModalState, setTaskModalState] = useState(null);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const savingRef = useRef(false);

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

  const actionableActiveTasks = useMemo(
    () =>
      activeTasks.filter((t) => isActionableTask(t, parentIdsWithSubtasks)),
    [activeTasks, parentIdsWithSubtasks]
  );

  const { settings: userSettings, needsPersist: settingsNeedPersist } =
    useMemo(
      () => normalizeUserSettings(profile?.settings),
      [profile?.settings]
    );

  const completedTodayTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.completed && isTimestampToday(t.completedAtMs, userSettings.timeZone)
      ),
    [tasks, userSettings.timeZone]
  );

  const actionableCompletedTodayTasks = useMemo(
    () =>
      completedTodayTasks.filter((t) =>
        isActionableTask(t, parentIdsWithSubtasks)
      ),
    [completedTodayTasks, parentIdsWithSubtasks]
  );

  const radarData = useMemo(
    () =>
      computeRadar({
        events: calendarEvents,
        tasks,
        settings: userSettings,
        timeZone: userSettings.timeZone,
      }),
    [calendarEvents, tasks, userSettings]
  );

  const questBoardData = useMemo(
    () =>
      selectTopQuests({
        tasks,
        radarData,
        selectedCategory: "ALL",
        energyFilter,
      }),
    [energyFilter, radarData, tasks]
  );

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

  const triggerCompletedPulse = useCallback(() => {
    if (pulseTimerRef.current) {
      clearTimeout(pulseTimerRef.current);
    }
    setIsCompletedPulsing(false);
    requestAnimationFrame(() => {
      setIsCompletedPulsing(true);
      pulseTimerRef.current = setTimeout(() => {
        setIsCompletedPulsing(false);
        pulseTimerRef.current = null;
      }, 950);
    });
  }, []);

  useEffect(() => {
    return () => {
      clearUndoTimer();
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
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
        setTaskModalState(null);
        setRadarDrawerDate(null);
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

        if (selectedCategory !== "ALL" && renameMap.has(selectedCategory)) {
          setSelectedCategory(renameMap.get(selectedCategory));
        }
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

      if (
        selectedCategory !== "ALL" &&
        !saved.categories.includes(selectedCategory) &&
        !categoryRenames[selectedCategory]
      ) {
        setSelectedCategory("ALL");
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
    setTaskModalState(null);
    setRadarDrawerDate(null);
    setIsSettingsOpen(false);
  };

  const handleToggleSubtasksCollapse = useCallback((parentId) => {
    setCollapsedParentIds((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) {
        next.delete(parentId);
      } else {
        next.add(parentId);
      }
      return next;
    });
  }, []);

  const handleSaveTaskFromModal = async (formData) => {
    if (!user || savingRef.current) return;
    const editingTask = taskModalState?.editingTask || null;

    savingRef.current = true;
    setIsSavingModal(true);
    setTasksError("");

    try {
      let savedTask;
      if (editingTask) {
        const updates = {
          title: formData.title,
          notes: formData.notes,
          category: formData.category,
          size: formData.size,
          priority: formData.priority,
          deadline: formData.deadline,
        };
        await updateTaskDoc(user.uid, editingTask.id, updates);
        savedTask = { ...editingTask, ...updates };
      } else {
        savedTask = await createTaskDoc(user.uid, formData);
      }

      setTaskModalState(null);
      setIsSavingModal(false);
      savingRef.current = false;

      const nextTasksList = editingTask
        ? tasks.map((t) => (t.id === savedTask.id ? savedTask : t))
        : [...tasks, savedTask];

      const targetIds = [savedTask.id];
      if (savedTask.parentId) {
        targetIds.push(savedTask.parentId);
      }

      await syncCalendarForTargets(user.uid, nextTasksList, targetIds);
    } catch (err) {
      setTasksError(err?.message || "Could not save task.");
      setIsSavingModal(false);
      savingRef.current = false;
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

      triggerCompletedPulse();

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
      triggerCompletedPulse,
      user,
      userSettings.emberDeadlinesCalendarId,
    ]
  );

  const handleToggleComplete = async (task) => {
    if (!user) return;

    if (!task.completed) {
      let promptParent = null;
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
          promptParent = parentTask;
        }
      }

      setTasksBusy([task.id], true);
      setTasksError("");

      try {
        await completeSingleTaskAndClearCalendar(task);

        clearUndoTimer();
        if (promptParent) {
          setUndoToast({
            type: "parentPrompt",
            message: "All subtasks done. Complete parent task?",
            parentId: promptParent.id,
            taskIds: [task.id],
          });
          undoTimerRef.current = setTimeout(() => {
            setUndoToast(null);
            undoTimerRef.current = null;
          }, 8000);
        } else {
          setUndoToast({
            type: "complete",
            message: "Task completed",
            taskIds: [task.id],
          });
          undoTimerRef.current = setTimeout(() => {
            setUndoToast(null);
            undoTimerRef.current = null;
          }, 6000);
        }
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

  const handleConfirmCompleteParent = useCallback(async () => {
    if (!user || !undoToast || undoToast.type !== "parentPrompt") return;
    const parentTask = tasks.find((t) => t.id === undoToast.parentId);
    clearUndoTimer();
    setUndoToast(null);

    if (!parentTask || parentTask.completed) return;

    setTasksBusy([parentTask.id], true);
    setTasksError("");

    try {
      await completeSingleTaskAndClearCalendar(parentTask);

      setUndoToast({
        type: "complete",
        message: "Parent task completed",
        taskIds: [parentTask.id],
      });
      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
        undoTimerRef.current = null;
      }, 6000);
    } catch (err) {
      setTasksError(err?.message || "Could not complete parent task.");
    } finally {
      setTasksBusy([parentTask.id], false);
    }
  }, [
    clearUndoTimer,
    completeSingleTaskAndClearCalendar,
    setTasksBusy,
    tasks,
    undoToast,
    user,
  ]);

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

  const handleDeleteTask = async (task) => {
    if (!user || !task) return;

    const childSubtasks = tasks.filter((t) => t.parentId === task.id);
    const tasksToDelete = [task, ...childSubtasks];
    const deleteIds = tasksToDelete.map((t) => t.id);
    const deleteIdSet = new Set(deleteIds);

    setTasksBusy(deleteIds, true);
    setIsSavingModal(true);
    setTasksError("");

    try {
      await batchDeleteTasks(user.uid, deleteIds);
      setRecentCompletedTasks((prev) =>
        prev.filter((t) => !deleteIdSet.has(t.id))
      );

      if (taskModalState?.editingTask?.id === task.id) {
        setTaskModalState(null);
      }

      clearUndoTimer();
      setUndoToast({
        type: "delete",
        message:
          tasksToDelete.length > 1
            ? "Task & subtasks deleted"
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
      setIsSavingModal(false);
    }
  };

  // Global keyboard shortcuts (PC): Ctrl/Cmd+Z, N, Escape
  useEffect(() => {
    if (!user) return;

    const handleGlobalKeyDown = (event) => {
      if (event.key === "Escape") {
        if (radarDrawerDate !== null) {
          event.preventDefault();
          setRadarDrawerDate(null);
        } else if (isSettingsOpen && !isSavingSettings) {
          event.preventDefault();
          setIsSettingsOpen(false);
        } else if (taskModalState && !isSavingModal) {
          event.preventDefault();
          setTaskModalState(null);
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
        if (!taskModalState && !isSettingsOpen && radarDrawerDate === null) {
          event.preventDefault();
          setTaskModalState({ editingTask: null, parentTask: null });
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [
    handleUndoToast,
    isSavingModal,
    isSavingSettings,
    isSettingsOpen,
    radarDrawerDate,
    taskModalState,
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
      <Header
        user={user}
        profile={profile}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <div className="lg:flex lg:min-h-dvh">
        <Sidebar
          user={user}
          profile={profile}
          radarData={radarData}
          calendarConnected={calendarConnected}
          isLoadingCalendar={isLoadingCalendarEvents}
          activeMode={activeMode}
          onSelectMode={setActiveMode}
          openActionableCount={actionableActiveTasks.length}
          onOpenCreate={() =>
            setTaskModalState({ editingTask: null, parentTask: null })
          }
          onOpenRadar={(date = "") => setRadarDrawerDate(date)}
          onRefreshCalendar={refreshCalendarEvents}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onLogout={handleLogout}
        />

        <main className="min-w-0 flex-1 px-4 py-4 pb-28 sm:px-6 lg:px-10 lg:py-7 lg:pb-12">
          <div className="mx-auto max-w-5xl space-y-5">
            {/* Non-blocking Google Calendar connect banner */}
            {calendarNeedsReconnect && (
              <div
                role="status"
                className="rounded-lg border border-orange-500/35 bg-[#121622] p-3.5 shadow-lg shadow-black/40"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-orange-500/30 bg-orange-500/10">
                      <Unplug className="h-3.5 w-3.5 text-orange-400" />
                    </div>
                    <div>
                      <h2 className="text-xs font-semibold text-slate-100">
                        Google Calendar not connected
                      </h2>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                        Connect Google Calendar to calculate live focus slots and sync hard deadlines.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConnectCalendar}
                    className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-orange-400/40 bg-orange-600 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
                  >
                    Connect Google Calendar
                  </button>
                </div>
              </div>
            )}

            {/* Non-auth Calendar notice */}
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

            {/* Firestore error */}
            {tasksError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-500/30 bg-red-950/30 px-4 py-3 text-xs text-red-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{tasksError}</span>
              </div>
            )}

            {/* COCKPIT MODE (Noise-free Execution HUD) */}
            {activeMode === "cockpit" && (
              <>
                <HorizonStrip
                  radarData={radarData}
                  maxFocusCapMinutes={userSettings.maxFocusCapMinutes}
                  calendarConnected={calendarConnected}
                  isLoadingCalendar={isLoadingCalendarEvents}
                  onSelectDay={(dateStr) => setRadarDrawerDate(dateStr)}
                  onOpenShiftCheck={() => setRadarDrawerDate("")}
                  onRefreshCalendar={refreshCalendarEvents}
                />

                <QuestBoard
                  quests={questBoardData.quests}
                  totalCandidates={questBoardData.totalCandidates}
                  nextFreeSlot={questBoardData.nextFreeSlot}
                  energyFilter={energyFilter}
                  onChangeEnergyFilter={setEnergyFilter}
                  busyTaskIds={busyTaskIds}
                  onToggleComplete={handleToggleComplete}
                  onOpenEdit={(editingTask) =>
                    setTaskModalState({
                      editingTask,
                      parentTask: editingTask.parentId
                        ? tasks.find((t) => t.id === editingTask.parentId) ||
                          null
                        : null,
                    })
                  }
                  onOpenCreate={() =>
                    setTaskModalState({ editingTask: null, parentTask: null })
                  }
                />
              </>
            )}

            {/* QUEST LOG MODE (Management & Full Task Hierarchy) */}
            {activeMode === "questLog" && (
              <TaskSections
                allTasks={tasks}
                activeTasks={activeTasks}
                completedTodayTasks={completedTodayTasks}
                actionableActiveTasks={actionableActiveTasks}
                actionableCompletedTodayTasks={actionableCompletedTodayTasks}
                subtaskMetrics={subtaskMetrics}
                categories={userSettings.categories}
                questLogTab={questLogTab}
                onSelectQuestLogTab={setQuestLogTab}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                isLoading={isLoadingTasks}
                busyTaskIds={busyTaskIds}
                collapsedParentIds={collapsedParentIds}
                onToggleSubtasksCollapse={handleToggleSubtasksCollapse}
                isCompletedPulsing={isCompletedPulsing}
                onOpenAddSubtask={(parentTask) =>
                  setTaskModalState({ editingTask: null, parentTask })
                }
                onOpenEdit={(editingTask) =>
                  setTaskModalState({
                    editingTask,
                    parentTask: editingTask.parentId
                      ? tasks.find((t) => t.id === editingTask.parentId) || null
                      : null,
                  })
                }
                onToggleComplete={handleToggleComplete}
                onDeleteTask={handleDeleteTask}
              />
            )}
          </div>
        </main>
      </div>

      <CommandDock
        activeMode={activeMode}
        onSelectMode={setActiveMode}
        openActionableCount={actionableActiveTasks.length}
        onOpenCreate={() =>
          setTaskModalState({ editingTask: null, parentTask: null })
        }
      />

      {taskModalState && (
        <TaskModal
          key={
            taskModalState.editingTask?.id ||
            `new-${taskModalState.parentTask?.id || "root"}`
          }
          editingTask={taskModalState.editingTask}
          parentTask={taskModalState.parentTask}
          hasSubtasks={Boolean(
            taskModalState.editingTask &&
              !taskModalState.editingTask.parentId &&
              (subtaskMetrics.get(taskModalState.editingTask.id)?.total ?? 0) > 0
          )}
          remainingSubtaskMinutes={
            taskModalState.editingTask && !taskModalState.editingTask.parentId
              ? (subtaskMetrics.get(taskModalState.editingTask.id)
                  ?.remainingMinutes ?? null)
              : null
          }
          categories={userSettings.categories}
          isSaving={isSavingModal}
          onClose={() => {
            if (!isSavingModal) {
              setTaskModalState(null);
            }
          }}
          onSave={handleSaveTaskFromModal}
          onDelete={handleDeleteTask}
        />
      )}

      {radarDrawerDate !== null && (
        <RadarDrawer
          key={`radar-${radarDrawerDate}`}
          radarData={radarData}
          events={calendarEvents}
          tasks={tasks}
          settings={userSettings}
          calendarConnected={calendarConnected}
          isLoadingCalendar={isLoadingCalendarEvents}
          initialDate={radarDrawerDate}
          onRefreshCalendar={refreshCalendarEvents}
          onConnectCalendar={handleConnectCalendar}
          onClose={() => setRadarDrawerDate(null)}
        />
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
        onConfirmParent={handleConfirmCompleteParent}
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
