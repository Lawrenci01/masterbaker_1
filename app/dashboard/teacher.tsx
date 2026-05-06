// @ts-nocheck
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  gamificationApi,
  progressApi,
} from "../../components/src/api/progress";
import {
  checkpointsApi,
  leaderboardApi,
  questionsApi,
  activitiesApi as teacherActivitiesApi,
  teacherStudentsApi,
  uploadsApi,
  videosApi,
} from "../../components/src/api/teacher";
import { usersApi } from "../../components/src/api/users";
import { useAuth } from "../../components/src/context/AuthContext";
import {
  saveStudents,
  getStudents as getCachedStudents,
  saveStudentProgress,
  getStudentProgress as getCachedStudentProgress,
} from "../../components/src/database/db";
import { colors, radius, spacing } from "../../components/src/theme";

// ─── Constants ────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "#F4A261",
  "#A8DADC",
  "#8BC34A",
  "#E8A0BF",
  "#B0C4DE",
  "#DDA0DD",
  "#90EE90",
  "#FFD700",
  "#FFA07A",
  "#C8824A",
];

const GAME_TYPE_META = {
  PICK_INGREDIENT: { icon: "nutrition", color: "#F4A261" },
  PICK_RIGHT_INGREDIENT: { icon: "nutrition", color: "#F4A261" },
  TAG_SEQUENCE: { icon: "flame", color: "#E05252" },
  SEQUENTIAL_BAKING: { icon: "flame", color: "#E05252" },
  SPOT_DIFFERENCE: { icon: "eye", color: "#4CAADC" },
};

const GAME_PROGRESS_META = [
  {
    code: "PICK_INGREDIENT",
    name: "Pick the Right Ingredient",
    keys: ["pick_right_ingredient", "pick-right-ingredient", "PICK_INGREDIENT"],
    nextUnlock: "sequential_baking",
    levels: [
      { id: "strawberry", name: "Pumpkin Pie" },
      { id: "chocolate", name: "Buko Pie" },
      { id: "blueberry", name: "Apple Pie" },
    ],
  },
  {
    code: "TAG_SEQUENCE",
    name: "Sequential Baking",
    keys: ["sequential_baking", "sequential-baking", "TAG_SEQUENCE"],
    nextUnlock: "spot_difference",
    levels: [
      { id: "strawberry", name: "Vanilla Strawberry Cake" },
      { id: "chocolate", name: "Chocolate Cake" },
      { id: "blueberry", name: "Blueberry Cake" },
    ],
  },
  {
    code: "SPOT_DIFFERENCE",
    name: "Spot the Difference",
    keys: ["spot_difference", "spot-difference", "SPOT_DIFFERENCE"],
    levels: [
      { id: "vanilla", name: "Vanilla Strawberry Cake" },
      { id: "chocolate", name: "Chocolate Cake" },
      { id: "blueberry", name: "Blueberry Cake" },
    ],
  },
];

const COURSE_OPTIONS = [
  { id: 1, label: "Cake" },
  { id: 2, label: "Pie" },
];

const QUESTION_TYPES = [
  { value: "multiple_choice", label: "Multiple Choice", icon: "list-outline" },
  { value: "true_or_false", label: "True/False", icon: "toggle-outline" },
  { value: "identification", label: "Identification", icon: "text-outline" },
];

const DEFAULT_OPTIONS = ["", "", "", ""];

// Future development: re-enable after lesson upload backend and review flow are finalized.
const LESSON_UPLOAD_LOCKED = true;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const clean = (v) => (v && v !== "null" && v !== "undefined" ? v : null);

const resolveName = (e) =>
  clean(e?.name) ??
  (clean(e?.firstname) || clean(e?.firstName)
    ? `${clean(e?.firstname) ?? clean(e?.firstName)} ${clean(e?.lastname) ?? clean(e?.lastName) ?? ""}`.trim()
    : null) ??
  clean(e?.username) ??
  clean(e?.email?.split("@")[0]) ??
  "Student";

const resolveId = (e) =>
  e?.id ??
  e?.user_id ??
  e?.userId ??
  e?.student_id ??
  e?.studentId ??
  e?.uid ??
  null;

const resolveRole = (e) =>
  clean(e?.role) ??
  clean(e?.user_role) ??
  clean(e?.userRole) ??
  clean(e?.account_type) ??
  clean(e?.accountType) ??
  clean(e?.type) ??
  clean(e?.user?.role) ??
  clean(e?.profile?.role) ??
  null;

const TEACHER_ROLES = new Set(["teacher", "admin", "instructor", "professor"]);

const isStudentEntry = (e) => {
  const role = String(resolveRole(e) ?? "").trim().toLowerCase();
  if (TEACHER_ROLES.has(role)) return false;
  return true; // no role or "student" — treat as student
};

const isSameAccount = (entry, account) => {
  if (!entry || !account) return false;

  // Match by ID
  const entryId = resolveId(entry);
  const accountId = resolveId(account);
  if (entryId !== null && accountId !== null && String(entryId) === String(accountId)) {
    return true;
  }

  // Match by email
  const entryEmail = clean(entry?.email)?.toLowerCase();
  const accountEmail = clean(account?.email)?.toLowerCase();
  if (entryEmail && accountEmail && entryEmail === accountEmail) return true;

  // Match by role — if entry is clearly a teacher/admin, exclude it
  const entryRole = String(resolveRole(entry) ?? "").trim().toLowerCase();
  if (TEACHER_ROLES.has(entryRole)) return true;

  return false;
};

const makeCheckpointDraft = (order = 1) => ({
  localId: `${Date.now()}-${Math.random()}`,
  title: `Checkpoint ${order}`,
  trigger: String(order * 30),
  question: {
    type: "multiple_choice",
    text: "",
    options: [...DEFAULT_OPTIONS],
    correctOption: 0,
    answer: "true",
  },
});

const asArray = (value) => (Array.isArray(value) ? value : []);

const getNested = (res) => res?.data ?? res;

const pickId = (res, keys) => {
  const raw = getNested(res);
  for (const key of keys) {
    const direct = raw?.[key];
    if (direct !== undefined && direct !== null) return direct;
    const nested =
      raw?.data?.[key] ??
      raw?.activity?.[key] ??
      raw?.video?.[key] ??
      raw?.checkpoint?.[key];
    if (nested !== undefined && nested !== null) return nested;
  }
  return raw?.id ?? raw?.insertId ?? null;
};

const parseSeconds = (value, fallback = 0) => {
  const text = String(value ?? "").trim();
  if (!text) return fallback;
  if (text.includes(":")) {
    const parts = text.split(":").map((part) => Number(part));
    if (parts.some((part) => Number.isNaN(part))) return fallback;
    return parts.reduce((total, part) => total * 60 + part, 0);
  }
  const secs = Number(text);
  return Number.isFinite(secs) && secs >= 0 ? Math.floor(secs) : fallback;
};

const formatTimestamp = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const resolveUploadUrl = (res) => {
  const raw = getNested(res);
  return (
    raw?.url ??
    raw?.secure_url ??
    raw?.image_url ??
    raw?.thumbnail_url ??
    raw?.image?.url ??
    raw?.file?.url ??
    raw?.data?.url ??
    null
  );
};

const getImageType = (asset) => {
  if (asset?.mimeType) return asset.mimeType;
  const ext = asset?.uri?.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
};

const getImageName = (asset) => {
  const fromAsset = asset?.fileName ?? asset?.uri?.split("/").pop();
  return fromAsset || "lesson-image.jpg";
};

// ── Parse leaderboard — handles every known API shape ─────────────────────────
const parseLeaderboard = (res) => {
  console.log(
    "[Teacher] Raw leaderboard response:",
    JSON.stringify(res, null, 2),
  );

  let list;
  if (Array.isArray(res)) list = res;
  else if (Array.isArray(res?.leaderboard)) list = res.leaderboard;
  else if (Array.isArray(res?.data?.leaderboard)) list = res.data.leaderboard;
  else if (Array.isArray(res?.data)) list = res.data;
  else if (Array.isArray(res?.students)) list = res.students;
  else if (Array.isArray(res?.users)) list = res.users;
  else list = [];

  console.log("[Teacher] Parsed list length:", list.length);
  if (list.length > 0)
    console.log("[Teacher] First entry keys:", Object.keys(list[0]));

  return list.filter(isStudentEntry).map((e, i) => ({
    ...e,
    // Normalise name fields so resolveName works regardless of API shape
    firstname: e.firstname ?? e.firstName ?? e.first_name ?? e.firstname,
    lastname: e.lastname ?? e.lastName ?? e.last_name ?? e.lastname,
    rank: e.rank ?? i + 1,
    points:
      e.points ??
      e.total_points ??
      e.total_points_earned ??
      e.overall_total_points_earned ??
      e.coin_balance ??
      e.coins ??
      e.score ??
      0,
    _color: AVATAR_COLORS[i % AVATAR_COLORS.length],
  }));
};

// ── Parse game progress — handles every known API shape ───────────────────────
const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const hasValue = (value) =>
  value !== undefined && value !== null && value !== "";

const pickValue = (...values) => values.find(hasValue);

const asNumber = (value, fallback = 0) => {
  if (!hasValue(value)) return fallback;
  const cleaned =
    typeof value === "string" ? value.replace(/[% ,]/g, "") : value;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
};

const asPercent = (value) => {
  const n = asNumber(value, 0);
  const scaled = n > 0 && n <= 1 ? n * 100 : n;
  return Math.round(Math.max(0, Math.min(100, scaled)));
};

const percentFromCounts = (completed, total) => {
  const completedNum = asNumber(completed, 0);
  const totalNum = asNumber(total, 0);
  if (totalNum <= 0) return 0;
  return asPercent(completedNum / totalNum);
};

const getProgressObjectPercent = (progress) => {
  if (!progress || typeof progress !== "object") return null;
  const explicit = pickValue(
    progress.percent,
    progress.percentage,
    progress.completion_percent,
    progress.progress_percent,
    progress.progressPercentage,
    progress.value,
  );
  if (hasValue(explicit)) return asPercent(explicit);

  const completed = pickValue(
    progress.completed,
    progress.completed_items,
    progress.completedItems,
    progress.passed,
    progress.levels_passed,
  );
  const total = pickValue(
    progress.total,
    progress.total_items,
    progress.totalItems,
    progress.total_levels,
  );
  if (hasValue(completed) && hasValue(total)) {
    return percentFromCounts(completed, total);
  }
  return null;
};

const completionPercent = (
  source,
  explicitKeys = [],
  completedKeys = [],
  totalKeys = [],
) => {
  const progressValue = source?.progress ?? source?.completion;
  const progressPct = getProgressObjectPercent(progressValue);
  if (progressPct !== null) return progressPct;

  const explicit = pickValue(
    ...explicitKeys.map((key) => source?.[key]),
    source?.progress_percent,
    source?.progressPercentage,
    source?.completion_percent,
    source?.completionPercentage,
    source?.percentage,
    typeof progressValue === "object" ? undefined : progressValue,
  );
  if (hasValue(explicit)) return asPercent(explicit);

  const completed = pickValue(...completedKeys.map((key) => source?.[key]));
  const total = pickValue(...totalKeys.map((key) => source?.[key]));
  if (hasValue(completed) && hasValue(total)) {
    return percentFromCounts(completed, total);
  }
  return 0;
};

const getProgressMap = (source) => {
  const raw = source?.data ?? source ?? {};
  const progress = raw?.progress ?? {};
  const looksLikeMap =
    raw &&
    typeof raw === "object" &&
    (raw.games_list ||
      raw.gamesList ||
      GAME_PROGRESS_META.some((meta) =>
        meta.keys.some(
          (key) =>
            Array.isArray(raw[key]) ||
            Boolean(raw[key] && typeof raw[key] === "object"),
        ),
      ));
  return (
    raw?.game_progress ??
    raw?.gameProgress ??
    progress?.game_progress ??
    progress?.gameProgress ??
    (looksLikeMap ? raw : null) ??
    null
  );
};

const getProgressLevels = (progressMap, keys) => {
  if (!progressMap || typeof progressMap !== "object") return [];
  for (const key of keys) {
    const value = progressMap[key];
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") {
      const nested = pickValue(
        value.completed_levels,
        value.completedLevels,
        value.levels_passed,
        value.levelsPassed,
        value.levels,
        value.unlocked,
      );
      if (Array.isArray(nested)) return nested;
    }
  }
  return [];
};

const gameListUnlocks = (progressMap) => {
  const list = progressMap?.games_list ?? progressMap?.gamesList ?? [];
  return Array.isArray(list) ? list : [];
};

const makeGameTypesFromProgress = (progressMap) => {
  if (!progressMap || typeof progressMap !== "object") return [];
  const listUnlocks = gameListUnlocks(progressMap);

  return GAME_PROGRESS_META.map((meta) => {
    const recordedLevels = getProgressLevels(progressMap, meta.keys);
    const unlockCompleted =
      meta.nextUnlock && listUnlocks.some((key) => meta.nextUnlock === key);
    const levelsPassed = unlockCompleted
      ? meta.levels.length
      : Math.min(recordedLevels.length, meta.levels.length);
    const recordedSet = new Set(recordedLevels.map((level) => String(level)));

    return {
      game_type_code: meta.code,
      game_type_name: meta.name,
      levels_passed: levelsPassed,
      total_levels: meta.levels.length,
      type_completion_percent: percentFromCounts(
        levelsPassed,
        meta.levels.length,
      ),
      metric_label: "levels recorded",
      levels: meta.levels.map((level, idx) => ({
        level_id: level.id,
        level_name: level.name,
        completed:
          idx < levelsPassed ||
          recordedSet.has(level.id) ||
          recordedSet.has(level.name),
      })),
    };
  }).filter((gameType) => gameType.levels_passed > 0);
};

const extractStudentOverview = (res) => {
  const raw = res?.data ?? res ?? {};
  const overview = raw?.overview ?? raw?.student_overview ?? raw?.progress;
  return overview && typeof overview === "object"
    ? { ...raw, ...overview }
    : raw;
};

const getOverviewStudent = (overview, fallbackStudent) =>
  overview?.student ?? fallbackStudent ?? {};

const getOverviewName = (overview, fallbackStudent) => {
  const student = getOverviewStudent(overview, fallbackStudent);
  const fullName =
    `${clean(student?.firstname) ?? clean(student?.firstName) ?? ""} ${
      clean(student?.lastname) ?? clean(student?.lastName) ?? ""
    }`.trim();
  return (
    clean(student?.name) ?? (fullName || null) ?? resolveName(fallbackStudent)
  );
};

const getOverviewEmail = (overview, fallbackStudent) =>
  clean(getOverviewStudent(overview, fallbackStudent)?.email) ??
  clean(fallbackStudent?.email) ??
  "";

const getOverviewPaths = (overview) => {
  if (Array.isArray(overview?.paths)) return overview.paths;
  if (Array.isArray(overview?.path_progress)) return overview.path_progress;
  if (Array.isArray(overview?.pathProgress)) return overview.pathProgress;
  if (Array.isArray(overview?.course_progress)) return overview.course_progress;
  if (Array.isArray(overview?.courseProgress)) return overview.courseProgress;
  return [];
};

const getOverviewBadges = (overview) =>
  Array.isArray(overview?.badges) ? overview.badges : [];

const getOverviewCount = (overview, keys, fallback = 0) =>
  asNumber(pickValue(...keys.map((key) => overview?.[key])), fallback);

const getPathCompleted = (path) =>
  asNumber(
    pickValue(
      path?.completed_activities,
      path?.completedActivities,
      path?.activities_completed,
      path?.completed,
      path?.passed,
    ),
    0,
  );

const getPathTotal = (path) =>
  asNumber(
    pickValue(
      path?.total_activities,
      path?.totalActivities,
      path?.activity_count,
      path?.activityCount,
      path?.total,
    ),
    0,
  );

const getPathPercent = (path) =>
  completionPercent(
    path,
    [
      "completion_percent",
      "completionPercentage",
      "path_completion_percent",
      "progress_percent",
      "progressPercentage",
      "progress",
    ],
    [
      "completed_activities",
      "completedActivities",
      "activities_completed",
      "completed",
      "passed",
    ],
    [
      "total_activities",
      "totalActivities",
      "activity_count",
      "activityCount",
      "total",
    ],
  );

const hasOverviewProgressData = (overview) => {
  if (!overview) return false;
  if (
    getOverviewPaths(overview).length > 0 ||
    getOverviewBadges(overview).length > 0
  ) {
    return true;
  }
  return hasValue(
    pickValue(
      overview?.overall_completion_percent,
      overview?.overallCompletionPercent,
      overview?.completion_percent,
      overview?.completionPercentage,
      overview?.progress_percent,
      overview?.progressPercentage,
      overview?.progress,
      overview?.games_played,
      overview?.gamesPlayed,
      overview?.lessons_completed,
      overview?.lessonsCompleted,
      overview?.checkpoints_passed,
      overview?.checkpointsPassed,
      overview?.questions_answered,
      overview?.questionsAnswered,
    ),
  );
};

const extractStudentGames = (res) => {
  const raw = res?.data ?? res ?? {};
  return (
    raw?.games ??
    raw?.game_breakdown ??
    raw?.gameBreakdown ??
    raw?.game_progress ??
    raw?.gameProgress ??
    raw?.progress ??
    raw
  );
};

const getGameTypes = (gameBreakdown) => {
  if (Array.isArray(gameBreakdown)) return gameBreakdown;
  if (Array.isArray(gameBreakdown?.game_types)) return gameBreakdown.game_types;
  if (Array.isArray(gameBreakdown?.gameTypes)) return gameBreakdown.gameTypes;
  if (Array.isArray(gameBreakdown?.breakdown)) return gameBreakdown.breakdown;
  if (Array.isArray(gameBreakdown?.games_breakdown))
    return gameBreakdown.games_breakdown;
  if (Array.isArray(gameBreakdown?.game_breakdown))
    return gameBreakdown.game_breakdown;

  const progressMap = getProgressMap(gameBreakdown);
  return makeGameTypesFromProgress(progressMap);
};

const getGameTypeLevelsPassed = (gameType) => {
  const levels = asArray(gameType?.levels);
  const completedFromLevels = levels.filter(
    (level) =>
      typeof level === "object" &&
      (level.completed ||
        level.passed ||
        level.is_completed ||
        level.isCompleted ||
        String(level.status ?? "").toLowerCase() === "completed" ||
        String(level.status ?? "").toLowerCase() === "passed"),
  ).length;

  return asNumber(
    pickValue(
      gameType?.levels_passed,
      gameType?.levelsPassed,
      gameType?.completed_levels,
      gameType?.completedLevels,
      gameType?.passed_levels,
      gameType?.completed,
      completedFromLevels || undefined,
    ),
    0,
  );
};

const getGameTypeTotalLevels = (gameType) => {
  const levels = asArray(gameType?.levels);
  return asNumber(
    pickValue(
      gameType?.total_levels,
      gameType?.totalLevels,
      gameType?.level_count,
      gameType?.levelCount,
      gameType?.total,
      levels.length || undefined,
    ),
    0,
  );
};

const getGameTypePercent = (gameType) =>
  completionPercent(
    gameType,
    [
      "type_completion_percent",
      "typeCompletionPercent",
      "completion_percent",
      "completionPercentage",
      "progress_percent",
      "progressPercentage",
      "progress",
    ],
    [
      "levels_passed",
      "levelsPassed",
      "completed_levels",
      "completedLevels",
      "passed_levels",
      "completed",
    ],
    ["total_levels", "totalLevels", "level_count", "levelCount", "total"],
  );

const getGameSummary = (gameBreakdown) => {
  const source =
    (Array.isArray(gameBreakdown) ? null : gameBreakdown?.summary) ??
    gameBreakdown?.game_summary ??
    gameBreakdown?.gameSummary ??
    gameBreakdown?.totals ??
    (!Array.isArray(gameBreakdown) ? gameBreakdown : {});
  const gameTypes = getGameTypes(gameBreakdown);
  const derivedTotal = gameTypes.reduce(
    (total, gameType) => total + getGameTypeTotalLevels(gameType),
    0,
  );
  const derivedPassed = gameTypes.reduce(
    (total, gameType) => total + getGameTypeLevelsPassed(gameType),
    0,
  );

  return {
    ...source,
    overall_total_levels: pickValue(
      source?.overall_total_levels,
      source?.overallTotalLevels,
      source?.total_levels,
      source?.totalLevels,
      derivedTotal || undefined,
    ),
    overall_levels_passed: pickValue(
      source?.overall_levels_passed,
      source?.overallLevelsPassed,
      source?.levels_passed,
      source?.levelsPassed,
      source?.completed_levels,
      source?.completedLevels,
      derivedPassed || undefined,
    ),
    overall_completion_percent: pickValue(
      source?.overall_completion_percent,
      source?.overallCompletionPercent,
      source?.completion_percent,
      source?.completionPercentage,
      source?.progress_percent,
      source?.progressPercentage,
      source?.progress,
      derivedTotal ? percentFromCounts(derivedPassed, derivedTotal) : undefined,
    ),
    overall_total_points_earned: pickValue(
      source?.overall_total_points_earned,
      source?.overallTotalPointsEarned,
      source?.total_points_earned,
      source?.totalPointsEarned,
      source?.total_points,
      source?.points,
      source?.score,
    ),
  };
};

const hasGameProgressData = (gameBreakdown) => {
  if (!gameBreakdown) return false;
  if (getGameTypes(gameBreakdown).length > 0) return true;
  const summary =
    (Array.isArray(gameBreakdown) ? null : gameBreakdown?.summary) ??
    gameBreakdown?.game_summary ??
    gameBreakdown?.gameSummary ??
    gameBreakdown?.totals ??
    (!Array.isArray(gameBreakdown) ? gameBreakdown : {});

  return hasValue(
    pickValue(
      summary?.overall_completion_percent,
      summary?.overallCompletionPercent,
      summary?.completion_percent,
      summary?.completionPercentage,
      summary?.progress_percent,
      summary?.progressPercentage,
      summary?.progress,
      summary?.overall_total_levels,
      summary?.overallTotalLevels,
      summary?.overall_levels_passed,
      summary?.overallLevelsPassed,
    ),
  );
};

const getGameTypeMeta = (gameType) => {
  const code = String(
    gameType?.game_type_code ?? gameType?.code ?? "",
  ).toUpperCase();
  return (
    GAME_TYPE_META[code] ?? { icon: "game-controller", color: colors.brand }
  );
};

const formatGameLevels = (levels) =>
  asArray(levels)
    .map((level) => {
      if (typeof level === "string" || typeof level === "number") {
        return `Level ${level}`;
      }
      return (
        level?.level_name ??
        level?.name ??
        (level?.level_number !== undefined
          ? `Level ${level.level_number}`
          : null) ??
        (level?.level_id !== undefined ? `Level ${level.level_id}` : null)
      );
    })
    .filter(Boolean)
    .join(" | ");

const formatBadges = (badges) =>
  badges
    .map((badge) =>
      typeof badge === "string"
        ? badge
        : (badge?.name ??
          badge?.badge_name ??
          badge?.title ??
          badge?.badge_id ??
          ""),
    )
    .filter(Boolean)
    .join(" | ");

const fetchStudentBreakdownForExport = async (studentId) => {
  const [overviewResult, gamesResult, progressResult] =
    await Promise.allSettled([
      teacherStudentsApi.getOverview(studentId),
      teacherStudentsApi.getGames(studentId),
      progressApi.getStudentProgress(studentId),
    ]);
  const notes = [];
  const fallbackOverview =
    progressResult.status === "fulfilled"
      ? extractStudentOverview(progressResult.value)
      : null;
  const fallbackGameBreakdown =
    progressResult.status === "fulfilled"
      ? extractStudentGames(progressResult.value)
      : null;
  const primaryOverview =
    overviewResult.status === "fulfilled"
      ? extractStudentOverview(overviewResult.value)
      : null;
  const overview =
    primaryOverview && hasOverviewProgressData(primaryOverview)
      ? primaryOverview
      : (fallbackOverview ?? primaryOverview);
  const primaryGameBreakdown =
    gamesResult.status === "fulfilled"
      ? extractStudentGames(gamesResult.value)
      : null;
  const gameBreakdown =
    primaryGameBreakdown && hasGameProgressData(primaryGameBreakdown)
      ? primaryGameBreakdown
      : (fallbackGameBreakdown ?? primaryGameBreakdown);

  if (overviewResult.status === "rejected" && !fallbackOverview) {
    notes.push(
      `Overview: ${overviewResult.reason?.message ?? "Could not load"}`,
    );
  }
  if (gamesResult.status === "rejected" && !fallbackGameBreakdown) {
    notes.push(`Games: ${gamesResult.reason?.message ?? "Could not load"}`);
  }
  if (
    progressResult.status === "rejected" &&
    overviewResult.status === "rejected" &&
    gamesResult.status === "rejected"
  ) {
    notes.push(
      `Progress: ${progressResult.reason?.message ?? "Could not load"}`,
    );
  }

  return {
    overview,
    gameBreakdown,
    note: notes.join(" | "),
  };
};

const buildStudentBreakdownRows = (
  student,
  idx,
  overview,
  gameBreakdown,
  note = "",
) => {
  const overviewStudent = getOverviewStudent(overview, student);
  const gameStudent = gameBreakdown?.student ?? {};
  const gameSummary = getGameSummary(gameBreakdown);
  const gameName =
    `${clean(gameStudent?.firstname) ?? clean(gameStudent?.firstName) ?? ""} ${
      clean(gameStudent?.lastname) ?? clean(gameStudent?.lastName) ?? ""
    }`.trim();
  const id =
    overviewStudent?.user_id ??
    gameStudent?.user_id ??
    resolveId(student) ??
    "";
  const name =
    getOverviewName(overview, student) ?? gameName ?? resolveName(student);
  const email = getOverviewEmail(overview, student);
  const points =
    overview?.total_points ??
    overview?.totalPoints ??
    overview?.points ??
    overview?.score ??
    gameSummary?.overall_total_points_earned ??
    student.points ??
    student.total_points ??
    student.score ??
    0;
  const rank = overview?.rank_position ?? student.rank ?? idx + 1;
  const overallPct =
    completionPercent(
      overview,
      [
        "overall_completion_percent",
        "overallCompletionPercent",
        "completion_percent",
        "progress_percent",
        "progressPercentage",
        "progress",
      ],
      [
        "completed_activities",
        "completedActivities",
        "lessons_completed",
        "games_played",
      ],
      ["total_activities", "totalActivities"],
    ) || asPercent(gameSummary?.overall_completion_percent);
  const gamesPlayed = getOverviewCount(
    overview,
    ["games_played", "gamesPlayed", "games_completed", "gamesCompleted"],
    "",
  );
  const badgesEarned = getOverviewCount(
    overview,
    ["badges_earned", "badgesEarned"],
    "",
  );
  const badges = formatBadges(getOverviewBadges(overview));
  const paths = getOverviewPaths(overview);
  const gameTypes = getGameTypes(gameBreakdown);

  const base = [
    rank,
    id,
    name,
    email,
    points,
    `${overallPct}%`,
    gamesPlayed,
    badgesEarned,
    badges,
  ];
  const rows = [];

  if (paths.length) {
    rows.push(
      ...paths.map((path) => [
        ...base,
        "Path",
        path.path_name ?? `Path ${path.path_id ?? ""}`,
        getPathTotal(path),
        getPathCompleted(path),
        `${getPathPercent(path)}%`,
        "",
        note,
      ]),
    );
  } else {
    rows.push([
      ...base,
      "Path",
      "No paths",
      0,
      0,
      "0%",
      "",
      overview ? note : note || "No overview data",
    ]);
  }

  if (gameTypes.length) {
    rows.push(
      ...gameTypes.map((gameType) => [
        ...base,
        "Game Type",
        gameType.game_type_name ??
          gameType.name ??
          gameType.game_type_code ??
          "Game",
        getGameTypeTotalLevels(gameType),
        getGameTypeLevelsPassed(gameType),
        `${getGameTypePercent(gameType)}%`,
        formatGameLevels(gameType.levels),
        note,
      ]),
    );
  } else {
    rows.push([
      ...base,
      "Game Type",
      "No game types",
      asNumber(gameSummary?.overall_total_levels, 0),
      asNumber(gameSummary?.overall_levels_passed, 0),
      `${asPercent(gameSummary?.overall_completion_percent)}%`,
      "",
      gameBreakdown ? note : note || "No game breakdown data",
    ]);
  }

  return rows;
};

const buildProgressCsv = (rows) => {
  const header = [
    "Rank",
    "Student ID",
    "Name",
    "Email",
    "Total Points",
    "Overall Completion",
    "Games Played",
    "Badges Earned",
    "Badges",
    "Breakdown Type",
    "Breakdown Name",
    "Total Items",
    "Completed Items",
    "Completion",
    "Levels",
    "Notes",
  ];

  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
};

const buildExportFileName = () => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  return `MasterBaker-student-progress-${stamp}.csv`;
};

const saveCsvFile = async (csv) => {
  const fileName = buildExportFileName();
  const cacheUri = `${FileSystem.cacheDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(cacheUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const saf = FileSystem.StorageAccessFramework;
  if (saf?.requestDirectoryPermissionsAsync) {
    const permission = await saf.requestDirectoryPermissionsAsync();
    if (permission.granted) {
      const fileUri = await saf.createFileAsync(
        permission.directoryUri,
        fileName,
        "text/csv",
      );
      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      Alert.alert("CSV saved", `${fileName} was saved.`);
      return fileUri;
    }
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(cacheUri, {
      mimeType: "text/csv",
      dialogTitle: "Save MasterBaker progress CSV",
      UTI: "public.comma-separated-values-text",
    });
    return cacheUri;
  }

  Alert.alert("CSV created", `Saved in app storage as ${fileName}.`);
  return cacheUri;
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function Avatar({ entry, idx, size = 44 }) {
  const name = resolveName(entry);
  const initials =
    name
      .split(" ")
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?";
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.36 }]}>
        {initials}
      </Text>
    </View>
  );
}

function ProgressBar({ pct, color = colors.brand, height = 6 }) {
  return (
    <View style={[styles.track, { height }]}>
      <View
        style={[
          styles.fill,
          {
            width: `${Math.min(100, Math.max(0, pct))}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

function StatCard({ icon, label, value, accent }) {
  return (
    <View style={[styles.statCard, { borderTopColor: accent }]}>
      <Ionicons name={icon} size={18} color={accent} />
      <Text style={styles.statVal}>{value}</Text>
      <Text style={styles.statLbl}>{label}</Text>
    </View>
  );
}

// ─── Student Detail Modal ─────────────────────────────────────────────────────

function DetailModal({ student, idx, visible, onClose }) {
  const [overview, setOverview] = useState(null);
  const [gameBreakdown, setGameBreakdown] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [gamesError, setGamesError] = useState(null);

  useEffect(() => {
    if (!visible || !student) return;
    setOverview(null);
    setGameBreakdown(null);
    setError(null);
    setGamesError(null);
    setLoading(true);

    const id = resolveId(student);
    console.log('[Teacher] Opening overview for student id:', id, '| name:', resolveName(student));

    // Load cached progress instantly while API fetches
    if (id) {
      getCachedStudentProgress(id).then(cached => {
        if (cached && !overview) {
          if (cached.overview) setOverview(cached.overview);
          if (cached.games)    setGameBreakdown(cached.games);
        }
      }).catch(() => {});
    }

    if (!id) {
      setLoading(false);
      setError(
        `No student ID found.\nAvailable fields: ${Object.keys(student).join(", ")}`,
      );
      return;
    }

    Promise.allSettled([
      teacherStudentsApi.getOverview(id),
      teacherStudentsApi.getGames(id),
      progressApi.getStudentProgress(id),
    ])
      .then(([overviewResult, gamesResult, progressResult]) => {
        const fallbackProgress =
          progressResult.status === "fulfilled"
            ? extractStudentOverview(progressResult.value)
            : null;
        const fallbackGameBreakdown =
          progressResult.status === "fulfilled"
            ? extractStudentGames(progressResult.value)
            : null;

        if (overviewResult.status === "fulfilled") {
          const primaryOverview = extractStudentOverview(overviewResult.value);
          setOverview(
            hasOverviewProgressData(primaryOverview)
              ? primaryOverview
              : (fallbackProgress ?? primaryOverview),
          );
        } else if (fallbackProgress) {
          setOverview(fallbackProgress);
        } else {
          console.error(
            "[Teacher] getOverview error:",
            overviewResult.reason?.message ?? overviewResult.reason,
          );
          setError(
            `Could not load student overview.\n${overviewResult.reason?.message ?? "Unknown error"}`,
          );
        }

        if (gamesResult.status === "fulfilled") {
          const primaryGameBreakdown = extractStudentGames(gamesResult.value);
          setGameBreakdown(
            hasGameProgressData(primaryGameBreakdown)
              ? primaryGameBreakdown
              : (fallbackGameBreakdown ?? primaryGameBreakdown),
          );
        } else if (fallbackGameBreakdown) {
          setGameBreakdown(fallbackGameBreakdown);
        } else {
          // Server error or no data — show empty state silently
          setGameBreakdown(null);
        }
      })
      .then(() => {
        // Cache whatever we got for offline use
        if (id) {
          saveStudentProgress(id, overview, gameBreakdown).catch(() => {});
        }
      })
      .finally(() => setLoading(false));
  }, [visible, student]);

  if (!student) return null;

  const name = getOverviewName(overview, student);
  const email = getOverviewEmail(overview, student);
  const paths = getOverviewPaths(overview);
  const badges = getOverviewBadges(overview);
  const gameSummary = getGameSummary(gameBreakdown);
  const gameTypes = getGameTypes(gameBreakdown);
  const summaryLevelsPassed = asNumber(gameSummary?.overall_levels_passed, 0);
  const summaryTotalLevels = asNumber(gameSummary?.overall_total_levels, 0);
  const summaryPct = asPercent(gameSummary?.overall_completion_percent);
  const pct =
    completionPercent(
      overview,
      [
        "overall_completion_percent",
        "overallCompletionPercent",
        "completion_percent",
        "progress_percent",
        "progressPercentage",
        "progress",
      ],
      [
        "completed_activities",
        "completedActivities",
        "lessons_completed",
        "games_played",
      ],
      ["total_activities", "totalActivities"],
    ) || asPercent(gameSummary?.overall_completion_percent);
  // Always use the tapped student's own data for identity — never the overview response
  // (backend may return a different student's overview for any given ID)
  const displayName = resolveName(student);
  const displayEmail =
    clean(student?.email) ??
    clean(student?.email_address) ??
    clean(student?.emailAddress) ??
    null;
  const displayRank =
    student.rank ?? overview?.rank_position ?? overview?.rank ?? "-";
  const rank = displayRank;
  // Prefer the leaderboard points (already normalised) over the overview response
  const points =
    student.points ||
    student.total_points ||
    student.coin_balance ||
    (overview?.overall_total_points_earned ??
      overview?.total_points_earned ??
      overview?.total_points ??
      overview?.points ??
      overview?.coin_balance ??
      gameSummary?.overall_total_points_earned ??
      0);
  const gamesPlayed = getOverviewCount(
    overview,
    ["games_played", "gamesPlayed", "games_completed", "gamesCompleted"],
    0,
  );
  const lessonsCompleted = getOverviewCount(
    overview,
    ["lessons_completed", "lessonsCompleted", "completed_lessons"],
    0,
  );
  const checkpointsPassed = getOverviewCount(
    overview,
    ["checkpoints_passed", "checkpointsPassed", "checkpoints_completed"],
    0,
  );
  const questionsAnswered = getOverviewCount(
    overview,
    ["questions_answered", "questionsAnswered"],
    0,
  );
  const badgesEarned = getOverviewCount(
    overview,
    ["badges_earned", "badgesEarned"],
    badges.length,
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHdr}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Student Progress</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.modalBody}>
          {/* Identity card */}
          <View style={styles.idCard}>
            <Avatar entry={student} idx={idx} size={60} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.idName}>{displayName}</Text>
              {displayEmail ? (
                <Text style={styles.idEmail}>{displayEmail}</Text>
              ) : null}
              <View style={styles.rankChip}>
                <MaterialCommunityIcons
                  name="podium"
                  size={12}
                  color={colors.brand}
                />
                <Text style={styles.rankChipTxt}>Rank #{rank}</Text>
              </View>
            </View>
            <View style={styles.ptsBubble}>
              <MaterialCommunityIcons
                name="star-circle"
                size={20}
                color="#FFD700"
              />
              <Text style={styles.ptsBig}>{points}</Text>
              <Text style={styles.ptsLbl}>pts</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.secTitle}>Overall Completion</Text>
            {loading ? (
              <View style={styles.centeredBox}>
                <ActivityIndicator color={colors.brand} />
                <Text style={styles.loadTxt}>Loading progress...</Text>
              </View>
            ) : error ? (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={32}
                  color={colors.error}
                />
                <Text style={styles.errorTxt}>{error}</Text>
              </View>
            ) : (
              <>
                <View style={styles.pctRow}>
                  <Text style={styles.pctNum}>{pct}%</Text>
                  <Text style={styles.actLbl}>
                    {gamesPlayed} game{Number(gamesPlayed) === 1 ? "" : "s"}{" "}
                    played
                  </Text>
                </View>
                <ProgressBar pct={pct} height={10} />
                <View style={styles.overviewStatsRow}>
                  <View style={styles.overviewStat}>
                    <Ionicons
                      name="game-controller"
                      size={17}
                      color={colors.brand}
                    />
                    <Text style={styles.overviewStatVal}>{gamesPlayed}</Text>
                    <Text style={styles.overviewStatLbl}>Games</Text>
                  </View>
                  <View style={styles.overviewStat}>
                    <Ionicons name="play-circle" size={17} color="#4CAF82" />
                    <Text style={styles.overviewStatVal}>
                      {lessonsCompleted}
                    </Text>
                    <Text style={styles.overviewStatLbl}>Lessons</Text>
                  </View>
                  <View style={styles.overviewStat}>
                    <Ionicons name="flag" size={17} color="#F59E0B" />
                    <Text style={styles.overviewStatVal}>
                      {checkpointsPassed}
                    </Text>
                    <Text style={styles.overviewStatLbl}>Checkpoints</Text>
                  </View>
                  <View style={styles.overviewStat}>
                    <Ionicons name="help-circle" size={17} color="#8BC34A" />
                    <Text style={styles.overviewStatVal}>
                      {questionsAnswered}
                    </Text>
                    <Text style={styles.overviewStatLbl}>Questions</Text>
                  </View>
                  <View style={styles.overviewStat}>
                    <Ionicons name="ribbon" size={17} color="#E8A0BF" />
                    <Text style={styles.overviewStatVal}>{badgesEarned}</Text>
                    <Text style={styles.overviewStatLbl}>Badges</Text>
                  </View>
                  <View style={styles.overviewStat}>
                    <Ionicons name="map" size={17} color="#4CAADC" />
                    <Text style={styles.overviewStatVal}>{paths.length}</Text>
                    <Text style={styles.overviewStatLbl}>Paths</Text>
                  </View>
                </View>
              </>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.secTitle}>Path Breakdown</Text>

            {!loading && !error && overview === null && (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="map-outline"
                  size={36}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTxt}>
                  No overview data returned from server.
                </Text>
              </View>
            )}

            {!loading && !error && overview !== null && paths.length === 0 && (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="map-outline"
                  size={36}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTxt}>No path progress returned.</Text>
              </View>
            )}

            {!loading &&
              !error &&
              paths.map((path) => {
                const pathPct = getPathPercent(path);
                const completedActivities = getPathCompleted(path);
                const totalActivities = getPathTotal(path);
                const pathColor =
                  path.path_id === 1
                    ? "#F4A261"
                    : path.path_id === 2
                      ? "#4CAADC"
                      : colors.brand;
                return (
                  <View
                    key={path.path_id ?? path.path_name}
                    style={[styles.gameCard, { borderLeftColor: pathColor }]}
                  >
                    <View style={styles.gameCardTop}>
                      <View
                        style={[
                          styles.gameIcon,
                          { backgroundColor: pathColor + "22" },
                        ]}
                      >
                        <Ionicons
                          name="book-outline"
                          size={18}
                          color={pathColor}
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: spacing.sm }}>
                        <Text style={styles.gameLabel}>
                          {path.path_name ?? `Path ${path.path_id ?? ""}`}
                        </Text>
                        <Text style={styles.gameSub}>
                          {completedActivities} of {totalActivities} activities
                          completed
                        </Text>
                      </View>
                      <Text style={[styles.gamePct, { color: pathColor }]}>
                        {pathPct}%
                      </Text>
                    </View>
                    <ProgressBar pct={pathPct} color={pathColor} height={6} />
                  </View>
                );
              })}
          </View>

          <View style={styles.section}>
            <Text style={styles.secTitle}>Game Type Breakdown</Text>

            {loading && (
              <View style={styles.centeredBox}>
                <ActivityIndicator color={colors.brand} />
                <Text style={styles.loadTxt}>Loading game breakdown...</Text>
              </View>
            )}

            {!loading && gamesError && (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={32}
                  color={colors.error}
                />
                <Text style={styles.errorTxt}>{gamesError}</Text>
              </View>
            )}

            {!loading && !gamesError && gameBreakdown === null && (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="game-controller-outline"
                  size={36}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTxt}>
                  No game breakdown returned from server.
                </Text>
              </View>
            )}

            {!loading && !gamesError && gameBreakdown !== null && (
              <View style={styles.pctRow}>
                <Text style={styles.gameSub}>
                  {summaryTotalLevels > 0
                    ? `${summaryLevelsPassed} of ${summaryTotalLevels} total levels passed`
                    : `${summaryPct}% progress tracked`}
                </Text>
                <Text style={[styles.gamePct, { color: colors.brand }]}>
                  {summaryPct}%
                </Text>
              </View>
            )}

            {!loading &&
              !gamesError &&
              gameBreakdown !== null &&
              gameTypes.length === 0 && (
                <View style={styles.centeredBox}>
                  <Ionicons
                    name="game-controller-outline"
                    size={36}
                    color={colors.textMuted}
                  />
                  <Text style={styles.emptyTxt}>No game types returned.</Text>
                </View>
              )}

            {!loading &&
              !gamesError &&
              gameTypes.map((gameType, gameTypeIdx) => {
                const meta = getGameTypeMeta(gameType);
                const typePct = getGameTypePercent(gameType);
                const levelsPassed = getGameTypeLevelsPassed(gameType);
                const totalLevels = getGameTypeTotalLevels(gameType);
                const metricLabel = gameType.metric_label ?? "levels passed";
                const hasLevelCounts = totalLevels > 0;
                const levels = asArray(gameType.levels);
                return (
                  <View
                    key={
                      gameType.game_type_id ??
                      gameType.game_type_code ??
                      gameTypeIdx
                    }
                    style={[styles.gameCard, { borderLeftColor: meta.color }]}
                  >
                    <View style={styles.gameCardTop}>
                      <View
                        style={[
                          styles.gameIcon,
                          { backgroundColor: meta.color + "22" },
                        ]}
                      >
                        <Ionicons
                          name={meta.icon}
                          size={18}
                          color={meta.color}
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: spacing.sm }}>
                        <Text style={styles.gameLabel}>
                          {gameType.game_type_name ??
                            gameType.name ??
                            gameType.game_type_code ??
                            "Game"}
                        </Text>
                        <Text style={styles.gameSub}>
                          {hasLevelCounts
                            ? `${levelsPassed} of ${totalLevels} ${metricLabel}`
                            : `${typePct}% progress`}
                        </Text>
                      </View>
                      <Text style={[styles.gamePct, { color: meta.color }]}>
                        {typePct}%
                      </Text>
                    </View>
                    <ProgressBar pct={typePct} color={meta.color} height={6} />
                    {levels.length > 0 && (
                      <View style={styles.levelPills}>
                        {levels.map((level, levelIdx) => {
                          const levelDone =
                            typeof level !== "object" ||
                            level.completed ||
                            level.passed ||
                            level.is_completed ||
                            level.isCompleted ||
                            String(level.status ?? "").toLowerCase() ===
                              "completed" ||
                            String(level.status ?? "").toLowerCase() ===
                              "passed";
                          return (
                            <View
                              key={
                                level?.level_id ??
                                level?.level_number ??
                                level?.id ??
                                levelIdx
                              }
                              style={[
                                styles.levelPill,
                                {
                                  backgroundColor: levelDone
                                    ? meta.color + "22"
                                    : colors.card,
                                  borderColor: levelDone
                                    ? meta.color + "55"
                                    : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.levelPillTxt,
                                  {
                                    color: levelDone
                                      ? meta.color
                                      : colors.textMuted,
                                  },
                                ]}
                              >
                                {typeof level === "string" ||
                                typeof level === "number"
                                  ? `Level ${level}`
                                  : (level?.level_name ??
                                    level?.name ??
                                    `Level ${
                                      level?.level_number ??
                                      level?.level_id ??
                                      levelIdx + 1
                                    }`)}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
          </View>

          <View style={styles.section}>
            <Text style={styles.secTitle}>Badges</Text>
            {!loading && !error && badges.length === 0 ? (
              <View style={styles.centeredBox}>
                <Ionicons
                  name="ribbon-outline"
                  size={36}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTxt}>No badges earned yet.</Text>
              </View>
            ) : (
              <View style={styles.levelPills}>
                {badges.map((badge, badgeIdx) => (
                  <View
                    key={badge?.badge_id ?? badgeIdx}
                    style={styles.levelPill}
                  >
                    <Text style={styles.levelPillTxt}>
                      {typeof badge === "string"
                        ? badge
                        : (badge?.name ??
                          badge?.badge_name ??
                          badge?.title ??
                          `Badge ${badgeIdx + 1}`)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Student Row ──────────────────────────────────────────────────────────────

function StudentRow({ entry, idx, onPress }) {
  const name = resolveName(entry);
  const pts = entry.points ?? 0;
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress(entry, idx)}
      activeOpacity={0.75}
    >
      <Text style={styles.rowRank}>#{entry.rank}</Text>
      <Avatar entry={entry} idx={idx} size={42} />
      <View style={styles.rowInfo}>
        <Text style={styles.rowName} numberOfLines={1}>
          {name}
        </Text>
        <ProgressBar pct={Math.min(100, (pts / 500) * 100)} />
        <Text style={styles.rowSub}>{pts.toLocaleString()} points</Text>
      </View>
      <View style={styles.rowRight}>
        <Text style={styles.tapHint}>View progress</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </TouchableOpacity>
  );
}

// Lesson Upload Modal
function LessonUploadModal({ visible, onClose }) {
  const [title, setTitle] = useState("");
  const [pathId, setPathId] = useState(1);
  const [orderIndex, setOrderIndex] = useState("1");
  const [videoUrl, setVideoUrl] = useState("");
  const [duration, setDuration] = useState("");
  const [imageAsset, setImageAsset] = useState(null);
  const [checkpoints, setCheckpoints] = useState([makeCheckpointDraft(1)]);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setTitle("");
    setPathId(1);
    setOrderIndex("1");
    setVideoUrl("");
    setDuration("");
    setImageAsset(null);
    setCheckpoints([makeCheckpointDraft(1)]);
  };

  const pickLessonImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== "granted") {
      Alert.alert(
        "Permission needed",
        "Please allow photo library access to attach a lesson image.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.[0]) {
      setImageAsset(result.assets[0]);
    }
  };

  const updateCheckpoint = (index, patch) => {
    setCheckpoints((prev) =>
      prev.map((checkpoint, idx) =>
        idx === index ? { ...checkpoint, ...patch } : checkpoint,
      ),
    );
  };

  const updateQuestion = (index, patch) => {
    setCheckpoints((prev) =>
      prev.map((checkpoint, idx) =>
        idx === index
          ? { ...checkpoint, question: { ...checkpoint.question, ...patch } }
          : checkpoint,
      ),
    );
  };

  const updateOption = (checkpointIndex, optionIndex, value) => {
    setCheckpoints((prev) =>
      prev.map((checkpoint, idx) => {
        if (idx !== checkpointIndex) return checkpoint;
        const options = [...checkpoint.question.options];
        options[optionIndex] = value;
        return { ...checkpoint, question: { ...checkpoint.question, options } };
      }),
    );
  };

  const changeQuestionType = (index, type) => {
    updateQuestion(index, {
      type,
      answer: type === "true_or_false" ? "true" : "",
      correctOption: 0,
      options:
        type === "multiple_choice" ? [...DEFAULT_OPTIONS] : DEFAULT_OPTIONS,
    });
  };

  const addCheckpoint = () => {
    setCheckpoints((prev) => [...prev, makeCheckpointDraft(prev.length + 1)]);
  };

  const removeCheckpoint = (index) => {
    setCheckpoints((prev) => {
      if (prev.length === 1) return [makeCheckpointDraft(1)];
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const validate = () => {
    if (!title.trim()) return "Add a lesson title.";
    if (!imageAsset) return "Choose a lesson image.";
    if (!videoUrl.trim()) return "Add a video link for the lesson.";

    for (let idx = 0; idx < checkpoints.length; idx += 1) {
      const checkpoint = checkpoints[idx];
      const label = `Checkpoint ${idx + 1}`;
      if (!checkpoint.title.trim()) return `${label} needs a title.`;
      if (!checkpoint.question.text.trim()) return `${label} needs a question.`;

      if (checkpoint.question.type === "multiple_choice") {
        const filledOptions = asArray(checkpoint.question.options)
          .map((option) => option.trim())
          .filter(Boolean);
        const correctText =
          checkpoint.question.options?.[
            checkpoint.question.correctOption
          ]?.trim();
        if (filledOptions.length < 2)
          return `${label} needs at least two answer choices.`;
        if (!correctText) return `${label} needs a selected correct answer.`;
      } else if (!String(checkpoint.question.answer ?? "").trim()) {
        return `${label} needs a correct answer.`;
      }
    }

    return null;
  };

  const uploadImage = async () => {
    if (!imageAsset) return null;

    const formData = new FormData();
    formData.append("image", {
      uri: imageAsset.uri,
      type: getImageType(imageAsset),
      name: getImageName(imageAsset),
    });
    formData.append("folder", "masterbaker/lessons");

    const uploadRes = await uploadsApi.uploadImage(formData);
    const imageUrl = resolveUploadUrl(uploadRes);
    if (!imageUrl)
      throw new Error(
        "The image uploaded, but the backend did not return an image URL.",
      );
    return imageUrl;
  };

  const buildQuestionPayload = (question, order) => {
    const base = {
      question_type: question.type,
      question_text: question.text.trim(),
      order_index: order,
    };

    if (question.type === "multiple_choice") {
      return {
        ...base,
        options: question.options
          .map((option, idx) => ({
            option_text: option.trim(),
            is_correct: idx === question.correctOption ? 1 : 0,
          }))
          .filter((option) => option.option_text),
      };
    }

    if (question.type === "true_or_false") {
      return {
        ...base,
        tf_answer: String(question.answer ?? "true").toLowerCase(),
      };
    }

    return {
      ...base,
      identification_answer: String(question.answer ?? "").trim(),
    };
  };

  const saveLesson = async () => {
    const validationError = validate();
    if (validationError) {
      Alert.alert("Missing details", validationError);
      return;
    }

    setSaving(true);
    try {
      const imageUrl = await uploadImage();
      const activityPayload = {
        path_id: Number(pathId),
        title: title.trim(),
        order_index: Math.max(1, parseInt(orderIndex, 10) || 1),
      };

      if (imageUrl) {
        activityPayload.image_url = imageUrl;
        activityPayload.thumbnail_url = imageUrl;
        activityPayload.lesson_image_url = imageUrl;
      }

      const activityRes = await teacherActivitiesApi.create(activityPayload);
      const activityId = pickId(activityRes, ["activity_id"]);
      if (!activityId)
        throw new Error(
          "The backend created the activity but did not return an activity_id.",
        );

      let videoId = null;
      if (videoUrl.trim()) {
        const videoPayload = {
          video_url: videoUrl.trim(),
          title: title.trim(),
          duration: duration.trim() || "0:00",
          order_index: 1,
        };
        if (imageUrl) videoPayload.thumbnail_url = imageUrl;

        const videoRes = await videosApi.addToActivity(
          activityId,
          videoPayload,
        );
        videoId = pickId(videoRes, ["video_id"]);
        if (!videoId)
          throw new Error(
            "The video was saved, but the backend did not return a video_id.",
          );
      }

      for (let idx = 0; idx < checkpoints.length; idx += 1) {
        const checkpoint = checkpoints[idx];
        const trigger = parseSeconds(checkpoint.trigger, (idx + 1) * 30);
        const checkpointPayload = {
          title: checkpoint.title.trim(),
          order_index: idx + 1,
          timestamp_start: formatTimestamp(trigger),
          timestamp_end: formatTimestamp(trigger + 15),
          trigger_at_seconds: trigger,
        };
        if (videoId) checkpointPayload.video_id = videoId;

        const checkpointRes = await checkpointsApi.create(
          activityId,
          checkpointPayload,
        );
        const checkpointId = pickId(checkpointRes, ["checkpoint_id"]);
        if (!checkpointId)
          throw new Error(
            `Checkpoint ${idx + 1} was saved but no checkpoint_id was returned.`,
          );

        await questionsApi.create(
          checkpointId,
          buildQuestionPayload(checkpoint.question, 1),
        );
      }

      Alert.alert(
        "Lesson created",
        "The lesson, image, checkpoints, and questions were uploaded.",
      );
      resetForm();
      onClose();
    } catch (err) {
      Alert.alert(
        "Could not create lesson",
        err?.message ?? "Something went wrong.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHdr}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            disabled={saving}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Create Lesson</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.lessonFormBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formBlock}>
            <Text style={styles.formBlockTitle}>Lesson Details</Text>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Example: Cake Mixing Basics"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.label}>Course</Text>
            <View style={styles.segmentRow}>
              {COURSE_OPTIONS.map((course) => (
                <TouchableOpacity
                  key={course.id}
                  style={[
                    styles.segmentBtn,
                    pathId === course.id && styles.segmentBtnActive,
                  ]}
                  onPress={() => setPathId(course.id)}
                >
                  <Text
                    style={[
                      styles.segmentTxt,
                      pathId === course.id && styles.segmentTxtActive,
                    ]}
                  >
                    {course.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Order</Text>
            <TextInput
              style={styles.input}
              value={orderIndex}
              onChangeText={setOrderIndex}
              keyboardType="number-pad"
              placeholder="1"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.label}>Lesson Image</Text>
            <TouchableOpacity
              style={styles.imagePicker}
              onPress={pickLessonImage}
              activeOpacity={0.8}
            >
              {imageAsset ? (
                <Image
                  source={{ uri: imageAsset.uri }}
                  style={styles.lessonPreviewImage}
                />
              ) : (
                <View style={styles.imagePickerEmpty}>
                  <Ionicons
                    name="image-outline"
                    size={28}
                    color={colors.brand}
                  />
                  <Text style={styles.imagePickerText}>Choose an image</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.formBlock}>
            <Text style={styles.formBlockTitle}>Video Link</Text>
            <TextInput
              style={styles.input}
              value={videoUrl}
              onChangeText={setVideoUrl}
              autoCapitalize="none"
              placeholder="https://youtube.com/watch?v=..."
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              style={[styles.input, { marginTop: spacing.sm }]}
              value={duration}
              onChangeText={setDuration}
              placeholder="Duration, example 5:24"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={styles.formBlock}>
            <View style={styles.blockHeaderRow}>
              <Text style={styles.formBlockTitle}>Checkpoints</Text>
              <TouchableOpacity
                style={styles.smallIconBtn}
                onPress={addCheckpoint}
              >
                <Ionicons name="add" size={18} color={colors.white} />
              </TouchableOpacity>
            </View>

            {checkpoints.map((checkpoint, idx) => (
              <View key={checkpoint.localId} style={styles.checkpointCard}>
                <View style={styles.blockHeaderRow}>
                  <Text style={styles.checkpointTitle}>
                    Checkpoint {idx + 1}
                  </Text>
                  <TouchableOpacity
                    onPress={() => removeCheckpoint(idx)}
                    style={styles.deleteIconBtn}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={17}
                      color={colors.error}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Checkpoint Title</Text>
                <TextInput
                  style={styles.input}
                  value={checkpoint.title}
                  onChangeText={(value) =>
                    updateCheckpoint(idx, { title: value })
                  }
                  placeholder="Preparation Check"
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.label}>Trigger Time</Text>
                <TextInput
                  style={styles.input}
                  value={checkpoint.trigger}
                  onChangeText={(value) =>
                    updateCheckpoint(idx, { trigger: value })
                  }
                  keyboardType="numbers-and-punctuation"
                  placeholder="30 or 0:30"
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.label}>Question Type</Text>
                <View style={styles.typeGrid}>
                  {QUESTION_TYPES.map((type) => (
                    <TouchableOpacity
                      key={type.value}
                      style={[
                        styles.typeBtn,
                        checkpoint.question.type === type.value &&
                          styles.typeBtnActive,
                      ]}
                      onPress={() => changeQuestionType(idx, type.value)}
                    >
                      <Ionicons
                        name={type.icon}
                        size={16}
                        color={
                          checkpoint.question.type === type.value
                            ? colors.white
                            : colors.brand
                        }
                      />
                      <Text
                        style={[
                          styles.typeTxt,
                          checkpoint.question.type === type.value &&
                            styles.typeTxtActive,
                        ]}
                      >
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.label}>Question</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  multiline
                  value={checkpoint.question.text}
                  onChangeText={(value) => updateQuestion(idx, { text: value })}
                  placeholder="What should students know at this point?"
                  placeholderTextColor={colors.textMuted}
                />

                {checkpoint.question.type === "multiple_choice" && (
                  <View style={styles.optionsWrap}>
                    {checkpoint.question.options.map((option, optIdx) => (
                      <View key={optIdx} style={styles.optionRow}>
                        <TouchableOpacity
                          style={styles.radioBtn}
                          onPress={() =>
                            updateQuestion(idx, { correctOption: optIdx })
                          }
                        >
                          <Ionicons
                            name={
                              checkpoint.question.correctOption === optIdx
                                ? "radio-button-on"
                                : "radio-button-off"
                            }
                            size={20}
                            color={
                              checkpoint.question.correctOption === optIdx
                                ? colors.success
                                : colors.textMuted
                            }
                          />
                        </TouchableOpacity>
                        <TextInput
                          style={[styles.input, styles.optionInput]}
                          value={option}
                          onChangeText={(value) =>
                            updateOption(idx, optIdx, value)
                          }
                          placeholder={`Choice ${optIdx + 1}`}
                          placeholderTextColor={colors.textMuted}
                        />
                      </View>
                    ))}
                  </View>
                )}

                {checkpoint.question.type === "true_or_false" && (
                  <View style={styles.segmentRow}>
                    {["true", "false"].map((answer) => (
                      <TouchableOpacity
                        key={answer}
                        style={[
                          styles.segmentBtn,
                          checkpoint.question.answer === answer &&
                            styles.segmentBtnActive,
                        ]}
                        onPress={() => updateQuestion(idx, { answer })}
                      >
                        <Text
                          style={[
                            styles.segmentTxt,
                            checkpoint.question.answer === answer &&
                              styles.segmentTxtActive,
                          ]}
                        >
                          {answer === "true" ? "True" : "False"}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {checkpoint.question.type === "identification" && (
                  <>
                    <Text style={styles.label}>Correct Answer</Text>
                    <TextInput
                      style={styles.input}
                      value={checkpoint.question.answer}
                      onChangeText={(value) =>
                        updateQuestion(idx, { answer: value })
                      }
                      placeholder="Expected answer"
                      placeholderTextColor={colors.textMuted}
                    />
                  </>
                )}
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.saveLessonBtn, saving && styles.disabledBtn]}
            onPress={saveLesson}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Ionicons
                  name="cloud-upload-outline"
                  size={19}
                  color={colors.white}
                />
                <Text style={styles.saveLessonTxt}>Upload Lesson</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function TeacherDashboard() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [selIdx, setSelIdx] = useState(0);
  const [modal, setModal] = useState(false);
  const [lessonModal, setLessonModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (
      user &&
      user.role?.toLowerCase() !== "teacher" &&
      user.role?.toLowerCase() !== "admin"
    ) {
      router.replace("/dashboard");
    }
  }, [user]);

  const load = useCallback(async () => {
    setFetchError(null);
    try {
      // Show cached students immediately while network loads
      const cached = await getCachedStudents().catch(() => []);
      if (cached.length > 0) {
        setStudents(cached.filter(e => isStudentEntry(e) && !isSameAccount(e, user)));
        setLoading(false);
      }

      let list = [];

      // 1. Teacher leaderboard — the correct endpoint for teachers
      try {
        const res = await leaderboardApi.getAll();
        list = parseLeaderboard(res);
        console.log(
          "[Teacher] ✓ /api/teacher/leaderboard worked, students:",
          list.length,
        );
      } catch (e1) {
        console.warn("[Teacher] ✗ /api/teacher/leaderboard:", e1?.message);

        // 2. Gamification leaderboard fallback
        try {
          const res = await gamificationApi.getLeaderboard();
          list = parseLeaderboard(res);
          console.log(
            "[Teacher] ✓ /api/gamification/leaderboard worked, students:",
            list.length,
          );
        } catch (e2) {
          console.warn(
            "[Teacher] ✗ /api/gamification/leaderboard:",
            e2?.message,
          );

          // 3. Plain users list — no points data but at least shows students
          try {
            const res = await usersApi.getAll();
            const raw = Array.isArray(res)
              ? res
              : (res?.data ?? res?.users ?? res?.students ?? []);
            list = raw
              .filter(isStudentEntry)
              .sort((a, b) => {
                const pa =
                  a.points ?? a.total_points ?? a.coin_balance ?? a.score ?? 0;
                const pb =
                  b.points ?? b.total_points ?? b.coin_balance ?? b.score ?? 0;
                return pb - pa;
              })
              .map((u, i) => ({
                ...u,
                firstname: u.firstname ?? u.firstName ?? u.first_name,
                lastname: u.lastname ?? u.lastName ?? u.last_name,
                rank: i + 1,
                points:
                  u.points ??
                  u.total_points ??
                  u.total_points_earned ??
                  u.coin_balance ??
                  u.coins ??
                  u.score ??
                  0,
              }));
            console.log(
              "[Teacher] ✓ /api/users worked, students:",
              list.length,
            );
          } catch (e3) {
            console.error("[Teacher] ✗ All endpoints failed:", e3?.message);
            setFetchError(
              "Could not load student data. Check your connection and try again.",
            );
          }
        }
      }

      const filtered = list.filter(
        (entry) => isStudentEntry(entry) && !isSameAccount(entry, user),
      );
      setStudents(filtered);
      // Persist to local cache for instant load next time
      if (filtered.length > 0) {
        saveStudents(filtered).catch(() => {});
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };
  const openDetail = (entry, idx) => {
    const id = resolveId(entry);
    console.log(
      "[Teacher] Tapped student — id:",
      id,
      "| name:",
      resolveName(entry),
      "| keys:",
      Object.keys(entry).join(", "),
    );
    setSelected(entry);
    setSelIdx(idx);
    setModal(true);
  };
  const closeModal = () => {
    setModal(false);
    setSelected(null);
  };

  const exportProgress = async () => {
    if (!students.length) {
      Alert.alert("Nothing to export", "No students are loaded yet.");
      return;
    }

    setExporting(true);
    try {
      const rows = [];

      for (let idx = 0; idx < students.length; idx += 1) {
        const student = students[idx];
        const id = resolveId(student);

        if (!id) {
          rows.push(
            ...buildStudentBreakdownRows(
              student,
              idx,
              null,
              null,
              "No student ID found",
            ),
          );
          continue;
        }

        const progress = await fetchStudentBreakdownForExport(id);
        rows.push(
          ...buildStudentBreakdownRows(
            student,
            idx,
            progress.overview,
            progress.gameBreakdown,
            progress.note,
          ),
        );
      }

      const csv = buildProgressCsv(rows);
      await saveCsvFile(csv);
    } catch (err) {
      Alert.alert(
        "Export failed",
        err?.message ?? "Could not export progress.",
      );
    } finally {
      setExporting(false);
    }
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      resolveName(s).toLowerCase().includes(q) ||
      String(s.email ?? "")
        .toLowerCase()
        .includes(q)
    );
  });

  const total = students.length;
  const topPts = students[0]?.points ?? 0;
  const avgPts = total
    ? Math.round(students.reduce((s, e) => s + e.points, 0) / total)
    : 0;
  const active = students.filter((s) => s.points > 0).length;

  const teacherName =
    clean(user?.firstname) ??
    clean(user?.firstName) ??
    clean(user?.name?.split(" ")[0]) ??
    "Teacher";

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.brand} />
        <Text style={styles.loadTxt}>Loading students…</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.greeting}>Hello, {teacherName} 👋</Text>
          <Text style={styles.subtitle}>Teacher Dashboard</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={20} color={colors.brandDark} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
          />
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Error banner */}
        {fetchError && (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
            />
            <Text style={styles.errorBannerTxt}>{fetchError}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={styles.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stats */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.statsRow}
        >
          <StatCard
            icon="people"
            label="Total Students"
            value={total}
            accent={colors.brand}
          />
          <StatCard
            icon="flash"
            label="Active"
            value={active}
            accent="#4CAF82"
          />
          <StatCard
            icon="trophy"
            label="Top Score"
            value={topPts.toLocaleString()}
            accent="#FFD700"
          />
          <StatCard
            icon="stats-chart"
            label="Avg Points"
            value={avgPts.toLocaleString()}
            accent="#A8DADC"
          />
        </ScrollView>

        {/* Lesson upload */}
        <TouchableOpacity
          style={[
            styles.lessonAction,
            LESSON_UPLOAD_LOCKED && styles.lessonActionLocked,
          ]}
          onPress={() => {
            if (!LESSON_UPLOAD_LOCKED) setLessonModal(true);
          }}
          activeOpacity={0.82}
          disabled={LESSON_UPLOAD_LOCKED}
        >
          <View
            style={[
              styles.lessonActionIcon,
              LESSON_UPLOAD_LOCKED && styles.lessonActionIconLocked,
            ]}
          >
            <Ionicons
              name={
                LESSON_UPLOAD_LOCKED
                  ? "lock-closed-outline"
                  : "cloud-upload-outline"
              }
              size={22}
              color={colors.white}
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.lessonActionTitleRow}>
              <Text style={styles.lessonActionTitle}>
                {LESSON_UPLOAD_LOCKED
                  ? "Lesson Upload Locked"
                  : "Upload Lesson"}
              </Text>
              {LESSON_UPLOAD_LOCKED && (
                <View style={styles.futureBadge}>
                  <Text style={styles.futureBadgeText}>Future development</Text>
                </View>
              )}
            </View>
            <Text style={styles.lessonActionSub}>
              {LESSON_UPLOAD_LOCKED
                ? "This feature is temporarily disabled while the upload workflow is prepared."
                : "Add an image, checkpoints, and questions for students."}
            </Text>
          </View>
          <Ionicons
            name={LESSON_UPLOAD_LOCKED ? "time-outline" : "chevron-forward"}
            size={18}
            color={colors.textMuted}
          />
        </TouchableOpacity>

        {/* Progress export */}
        <TouchableOpacity
          style={[styles.lessonAction, exporting && styles.disabledBtn]}
          onPress={exportProgress}
          activeOpacity={0.82}
          disabled={exporting}
        >
          <View style={[styles.lessonActionIcon, styles.exportActionIcon]}>
            {exporting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons
                name="download-outline"
                size={22}
                color={colors.white}
              />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.lessonActionTitle}>
              {exporting ? "Exporting Progress" : "Export Progress"}
            </Text>
            <Text style={styles.lessonActionSub}>
              CSV with each student&apos;s points, status, and game breakdown.
            </Text>
          </View>
          <Ionicons name="share-outline" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search students by name…"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons
                name="close-circle"
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Student list */}
        <View style={styles.listWrap}>
          <Text style={styles.listHdr}>
            Students{" "}
            {search ? `(${filtered.length} of ${total})` : `(${total})`}
          </Text>
          <Text style={styles.listHint}>
            Tap a student to see their game progress
          </Text>

          {filtered.length === 0 ? (
            <View style={styles.centered}>
              <Ionicons
                name="people-outline"
                size={48}
                color={colors.textMuted}
              />
              <Text style={styles.emptyTxt}>
                {search
                  ? "No results found."
                  : fetchError
                    ? "Could not load students."
                    : "No students yet."}
              </Text>
            </View>
          ) : (
            filtered.map((entry, idx) => (
              <StudentRow
                key={resolveId(entry) ?? idx}
                entry={entry}
                idx={idx}
                onPress={openDetail}
              />
            ))
          )}
        </View>
      </ScrollView>

      <DetailModal
        student={selected}
        idx={selIdx}
        visible={modal}
        onClose={closeModal}
      />
      {!LESSON_UPLOAD_LOCKED && (
        <LessonUploadModal
          visible={lessonModal}
          onClose={() => setLessonModal(false)}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 40,
  },
  loadTxt: { color: colors.textMuted, fontSize: 14 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  greeting: { fontSize: 18, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  backTxt: { fontSize: 13, fontWeight: "600", color: colors.brandDark },
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brandLight,
    justifyContent: "center",
    alignItems: "center",
  },

  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "#FEF2F2",
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorBannerTxt: { flex: 1, fontSize: 13, color: colors.error },
  retryTxt: { fontSize: 13, fontWeight: "700", color: colors.brand },

  statsRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  statCard: {
    width: 100,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    gap: 4,
    borderTopWidth: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statVal: { fontSize: 20, fontWeight: "800", color: colors.text },
  statLbl: { fontSize: 10, color: colors.textMuted, textAlign: "center" },

  lessonAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  lessonActionLocked: {
    backgroundColor: "#F7F1EC",
    borderStyle: "dashed",
    opacity: 0.92,
  },
  lessonActionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    justifyContent: "center",
    alignItems: "center",
  },
  lessonActionIconLocked: { backgroundColor: colors.textMuted },
  exportActionIcon: { backgroundColor: colors.success },
  lessonActionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  lessonActionTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  lessonActionSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  futureBadge: {
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  futureBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.brandDark,
  },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.text },

  listWrap: { paddingHorizontal: spacing.lg },
  listHdr: { fontSize: 15, fontWeight: "700", color: colors.text },
  listHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.md,
    marginTop: 2,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  rowRank: {
    width: 28,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    textAlign: "center",
  },
  rowInfo: { flex: 1, gap: 4 },
  rowName: { fontSize: 14, fontWeight: "600", color: colors.text },
  rowSub: { fontSize: 11, color: colors.textMuted },
  rowRight: { alignItems: "flex-end", gap: 2 },
  tapHint: { fontSize: 10, color: colors.brand, fontWeight: "600" },

  track: {
    backgroundColor: colors.border,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: radius.full },

  avatar: { justifyContent: "center", alignItems: "center" },
  avatarText: { fontWeight: "800", color: "#fff" },

  emptyTxt: { fontSize: 13, color: colors.textMuted, textAlign: "center" },
  errorTxt: { fontSize: 13, color: colors.error, textAlign: "center" },

  modalSafe: { flex: 1, backgroundColor: colors.bg },
  modalHdr: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  modalTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brandLight,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBody: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },

  lessonFormBody: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  formBlock: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  formBlockTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  blockHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  textArea: { minHeight: 84, textAlignVertical: "top", lineHeight: 20 },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtnActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  segmentTxt: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  segmentTxtActive: { color: colors.white },
  imagePicker: {
    height: 160,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    overflow: "hidden",
  },
  imagePickerEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  imagePickerText: { fontSize: 13, fontWeight: "700", color: colors.brand },
  lessonPreviewImage: { width: "100%", height: "100%" },
  smallIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.errorLight,
    alignItems: "center",
    justifyContent: "center",
  },
  checkpointCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  checkpointTitle: { fontSize: 14, fontWeight: "800", color: colors.text },
  typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  typeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  typeTxt: { fontSize: 12, fontWeight: "700", color: colors.brand },
  typeTxtActive: { color: colors.white },
  optionsWrap: { gap: spacing.sm },
  optionRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  radioBtn: {
    width: 30,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  optionInput: { flex: 1 },
  saveLessonBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  saveLessonTxt: { fontSize: 15, fontWeight: "800", color: colors.white },
  disabledBtn: { opacity: 0.6 },

  idCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  idName: { fontSize: 17, fontWeight: "700", color: colors.text },
  idEmail: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  rankChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    alignSelf: "flex-start",
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rankChipTxt: { fontSize: 11, fontWeight: "600", color: colors.brandDark },
  ptsBubble: {
    alignItems: "center",
    backgroundColor: "#FFF8E0",
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "#FFD70044",
  },
  ptsBig: { fontSize: 22, fontWeight: "800", color: "#B8860B" },
  ptsLbl: { fontSize: 10, color: "#B8860B" },

  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
    gap: spacing.sm,
  },
  secTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  pctRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pctNum: { fontSize: 28, fontWeight: "800", color: colors.text },
  actLbl: { fontSize: 12, color: colors.textMuted, fontStyle: "italic" },
  levelCount: { fontSize: 12, color: colors.textMuted },
  centeredBox: { alignItems: "center", paddingVertical: 24, gap: spacing.sm },
  overviewStatsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  overviewStat: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 86,
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  overviewStatVal: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    marginTop: 4,
  },
  overviewStatLbl: { fontSize: 10, color: colors.textMuted, marginTop: 2 },

  gameCard: {
    borderLeftWidth: 4,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    padding: spacing.md,
    gap: 8,
  },
  gameCardTop: { flexDirection: "row", alignItems: "center" },
  gameIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  gameLabel: { fontSize: 13, fontWeight: "700", color: colors.text },
  gameSub: { fontSize: 11, color: colors.textMuted },
  gamePct: { fontSize: 16, fontWeight: "800" },

  levelPills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  levelPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  levelPillTxt: { fontSize: 11, fontWeight: "600" },
});
