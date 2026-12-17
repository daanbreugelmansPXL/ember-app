import {
  TASK_SIZES,
  addDaysToDateString,
  normalizePriority,
} from "./schedule.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseQuickDropLines(rawText = "") {
  if (typeof rawText !== "string") {
    return { isEmpty: true, isProject: false, title: "", steps: [] };
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { isEmpty: true, isProject: false, title: "", steps: [] };
  }

  return {
    isEmpty: false,
    isProject: lines.length > 1,
    title: lines[0],
    steps: lines.slice(1),
  };
}

export function resolveStepSizes(
  steps = [],
  defaultSize = null,
  overrides = {}
) {
  const validDefault = TASK_SIZES.includes(defaultSize) ? defaultSize : null;
  return steps.map((_, idx) => {
    const override = overrides?.[idx];
    if (TASK_SIZES.includes(override)) return override;
    return validDefault;
  });
}

export function validateQuickDropSubmission({
  rawText = "",
  size = null,
  stepSizeOverrides = {},
  priority = "normal",
  category = "",
  deadline = null,
} = {}) {
  const parsed = parseQuickDropLines(rawText);
  if (parsed.isEmpty) {
    return {
      valid: false,
      error: "Please enter a task or project title.",
      missingSize: false,
    };
  }

  const cleanCategory =
    typeof category === "string" ? category.trim().slice(0, 60) : "";
  const cleanPriority = normalizePriority(priority);
  const cleanDeadline =
    typeof deadline === "string" && DATE_PATTERN.test(deadline)
      ? deadline
      : null;

  if (!parsed.isProject) {
    if (!TASK_SIZES.includes(size)) {
      return {
        valid: false,
        error: "Pick a size (XS, S, M, or L) to continue.",
        missingSize: true,
      };
    }

    return {
      valid: true,
      isProject: false,
      title: parsed.title.slice(0, 300),
      size,
      priority: cleanPriority,
      category: cleanCategory,
      deadline: cleanDeadline,
      steps: [],
    };
  }

  const stepSizes = resolveStepSizes(parsed.steps, size, stepSizeOverrides);
  if (stepSizes.some((sz) => !sz)) {
    return {
      valid: false,
      error: "Pick a size for your project steps to continue.",
      missingSize: true,
    };
  }

  const parentSize = TASK_SIZES.includes(size) ? size : stepSizes[0];
  return {
    valid: true,
    isProject: true,
    title: parsed.title.slice(0, 300),
    parentSize,
    priority: cleanPriority,
    category: cleanCategory,
    deadline: cleanDeadline,
    steps: parsed.steps.map((stepTitle, idx) => ({
      title: stepTitle.slice(0, 300),
      size: stepSizes[idx],
    })),
  };
}

export function resolveDeadlinePreset(preset, todayStr) {
  if (preset === "today") return todayStr || null;
  if (preset === "tomorrow") {
    return todayStr ? addDaysToDateString(todayStr, 1) : null;
  }
  return null;
}

export function pickInitialCategory(lastCategory, categories = []) {
  if (!Array.isArray(categories) || categories.length === 0) {
    return "";
  }
  if (
    typeof lastCategory === "string" &&
    lastCategory.trim() &&
    categories.includes(lastCategory.trim())
  ) {
    return lastCategory.trim();
  }
  return categories[0] || "";
}

export function loadLastSelectedCategory(uid, categories = []) {
  if (!uid || typeof window === "undefined") {
    return pickInitialCategory("", categories);
  }
  try {
    const saved = window.localStorage.getItem(`ember:lastCategory:${uid}`);
    return pickInitialCategory(saved, categories);
  } catch {
    return pickInitialCategory("", categories);
  }
}

export function saveLastSelectedCategory(uid, category) {
  if (!uid || typeof category !== "string" || typeof window === "undefined") {
    return;
  }
  const trimmed = category.trim();
  if (!trimmed) return;
  try {
    window.localStorage.setItem(`ember:lastCategory:${uid}`, trimmed);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}
