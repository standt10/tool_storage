"use strict";

// 連続音声認識版：音声認識を一度起動し、continuous=true で複数の番号を受け取ります。
// 音量監視・診断ログ・録音キューは使わず、認識結果を直接番号へ変換します。

const STORAGE_KEY = "submissionCheckerSettings_v1";
const RECORDS_STORAGE_KEY = "submissionCheckerRecords_v1";
const QUICK_EDIT_MODES_STORAGE_KEY = "submissionCheckerQuickEditModes_v1";
const ABSENCE_LONG_PRESS_MS = 650;
const VALID_SUBMISSION_STATUSES = ["○", "△", "×"];
const VALID_RECORD_STATUSES = ["○", "△", "×", "欠"];
const DEFAULT_CLASS_SIZE = 25;
const MIN_CLASS_SIZE = 1;
const MAX_CLASS_SIZE = 45;
const RESTART_DELAY_MS = 200;
const MAX_NETWORK_ERRORS = 3;
const DEFAULT_SOUND_ENABLED = true;
const DEFAULT_SOUND_VOLUME = 35;
const DEFAULT_TITLE_TEMPLATES = [
  { title: "漢字ドリル", tags: ["ドリル", "もじ", "宿題"], cardColor: "" },
  { title: "計算ドリル", tags: ["ドリル", "宿題"], cardColor: "" },
  { title: "音読カード", tags: ["音読", "提出物", "宿題"], cardColor: "" },
  { title: "自主学習ノート", tags: ["提出物", "宿題"], cardColor: "" }
];
const DEFAULT_CARD_COLORS = [
  { name: "さくら", value: "#F8E4E7" },
  { name: "アプリコット", value: "#F8E9D9" },
  { name: "レモン", value: "#FFF4D6" },
  { name: "セージ", value: "#E8EEDC" },
  { name: "ミント", value: "#DDF0E9" },
  { name: "スカイ", value: "#DFECF7" },
  { name: "ラベンダー", value: "#ECE6F5" }
];
const MAX_CARD_COLORS = 27;
const DEFAULT_TAGS = ["音読", "ドリル", "もじ", "提出物", "宿題", "その他"];

// 目標値の初期設定は loadSettings() より前に定義します。
const DEFAULT_STATISTICS_GOALS = {
  personal: { target: 80, basis: "deadline" },
  class: { target: 80, basis: "deadline" }
};


const numberGrid = document.getElementById("numberGrid");
const submittedCount = document.getElementById("submittedCount");
const completeCount = document.getElementById("completeCount");
const otherCount = document.getElementById("otherCount");
const notSubmittedCount = document.getElementById("notSubmittedCount");
const absentCount = document.getElementById("absentCount");
const progressFill = document.getElementById("progressFill");
const progressTrack = progressFill.parentElement;
const appRoot = document.getElementById("appRoot");
const homeScreen = document.getElementById("homeScreen");
const checkScreen = document.getElementById("checkScreen");
const settingsScreen = document.getElementById("settingsScreen");
const recordsScreen = document.getElementById("recordsScreen");
const dataScreen = document.getElementById("dataScreen");
const statisticsScreen = document.getElementById("statisticsScreen");
const allRecordsList = document.getElementById("allRecordsList");
const recordSearchTitle = document.getElementById("recordSearchTitle");
const recordSearchDate = document.getElementById("recordSearchDate");
const recordSearchNumber = document.getElementById("recordSearchNumber");
const recordSearchStatus = document.getElementById("recordSearchStatus");
const recordSortSelect = document.getElementById("recordSortSelect");
const recordTagSearchChoices = document.getElementById("recordTagSearchChoices");
const tagMatchOrButton = document.getElementById("tagMatchOrButton");
const tagMatchAndButton = document.getElementById("tagMatchAndButton");
const recordTagMatchDescription = document.getElementById("recordTagMatchDescription");
const recordSearchSummary = document.getElementById("recordSearchSummary");
const recordSearchResultCount = document.getElementById("recordSearchResultCount");
const recordPagination = document.getElementById("recordPagination");
const statsStudentSelect = document.getElementById("statsStudentSelect");
const statsPersonalTitleFilter = document.getElementById("statsPersonalTitleFilter");
const statsClassTitleSelect = document.getElementById("statsClassTitleSelect");
const personalStatsGoalInput = document.getElementById("personalStatsGoalInput");
const personalStatsGoalBasis = document.getElementById("personalStatsGoalBasis");
const classStatsGoalInput = document.getElementById("classStatsGoalInput");
const classStatsGoalBasis = document.getElementById("classStatsGoalBasis");
const statsTagChoices = document.getElementById("statsTagChoices");
const statsTagMatchDescription = document.getElementById("statsTagMatchDescription");
const statsTagMatchOrButton = document.getElementById("statsTagMatchOrButton");
const statsTagMatchAndButton = document.getElementById("statsTagMatchAndButton");
const personalStatsControls = document.getElementById("personalStatsControls");
const classStatsControls = document.getElementById("classStatsControls");
const personalStatsPanel = document.getElementById("personalStatsPanel");
const classStatsPanel = document.getElementById("classStatsPanel");
const personalStatsSummary = document.getElementById("personalStatsSummary");
const classStatsSummary = document.getElementById("classStatsSummary");
const personalStatsTableContainer = document.getElementById("personalStatsTableContainer");
const personalStatsPagination = document.getElementById("personalStatsPagination");
const classStatsTableContainer = document.getElementById("classStatsTableContainer");
const statisticsRecordCount = document.getElementById("statisticsRecordCount");
const statisticsModeTabs = document.querySelector(".stats-mode-tabs");
const statsStartDate = document.getElementById("statsStartDate");
const statsEndDate = document.getElementById("statsEndDate");
const statsPeriodNote = document.getElementById("statsPeriodNote");
const statsPeriodPresetButtons = document.querySelectorAll("[data-stat-period]");
const backToSearchFromCheck = document.getElementById("backToSearchFromCheck");
const allRecordsTotal = document.getElementById("allRecordsTotal");
const dataRecordCount = document.getElementById("dataRecordCount");
const dataStorageUsageText = document.getElementById("dataStorageUsageText");
const dataStorageUsagePercent = document.getElementById("dataStorageUsagePercent");
const dataStorageUsageFill = document.getElementById("dataStorageUsageFill");
const dataStorageUsageMeter = document.getElementById("dataStorageUsageMeter");
const dataStorageWarning = document.getElementById("dataStorageWarning");
const storageWarningBackupButton = document.getElementById("storageWarningBackupButton");
const previousSchoolYearDeleteDescription = document.getElementById("previousSchoolYearDeleteDescription");
const previousSchoolYearDeletePreview = document.getElementById("previousSchoolYearDeletePreview");
const deletePreviousSchoolYearRecordsButton = document.getElementById("deletePreviousSchoolYearRecordsButton");
const deleteRecordsStartDate = document.getElementById("deleteRecordsStartDate");
const deleteRecordsEndDate = document.getElementById("deleteRecordsEndDate");
const customPeriodDeletePreview = document.getElementById("customPeriodDeletePreview");
const deleteCustomPeriodRecordsButton = document.getElementById("deleteCustomPeriodRecordsButton");
const csvImportMode = document.getElementById("csvImportMode");
const csvImportFileInput = document.getElementById("csvImportFileInput");
const csvImportPreview = document.getElementById("csvImportPreview");
const applyCsvImportButton = document.getElementById("applyCsvImportButton");
const csvExportNote = document.getElementById("csvExportNote");
const jsonRestoreFileInput = document.getElementById("jsonRestoreFileInput");
const jsonRestorePreview = document.getElementById("jsonRestorePreview");
const applyJsonRestoreButton = document.getElementById("applyJsonRestoreButton");
const settingsForm = document.getElementById("settingsForm");
const settingsButtons = document.querySelectorAll("[data-open-settings]");
const recordTitleInput = document.getElementById("recordTitleInput");
const recordDateInput = document.getElementById("recordDateInput");
const recordDateEntry = document.getElementById("recordDateEntry");
const recordDatePicker = document.getElementById("recordDatePicker");
const recordDateMonthLabel = document.getElementById("recordDateMonthLabel");
const recordDateCalendarGrid = document.getElementById("recordDateCalendarGrid");
const titleTemplateButtons = document.getElementById("titleTemplateButtons");
const recordTagChoices = document.getElementById("recordTagChoices");
const selectedTagCount = document.getElementById("selectedTagCount");
const currentRecordTags = document.getElementById("currentRecordTags");
const checkEditorDetails = document.getElementById("checkEditorDetails");
const toggleCheckEditorDetailsButton = document.getElementById("toggleCheckEditorDetails");
const checkEditorDetailsToggleIcon = document.getElementById("checkEditorDetailsToggleIcon");
const templateManagerList = document.getElementById("templateManagerList");
const tagManagerList = document.getElementById("tagManagerList");
const cardColorManagerList = document.getElementById("cardColorManagerList");
const templateAddInput = document.getElementById("templateAddInput");
const tagAddInput = document.getElementById("tagAddInput");
const cardColorNameInput = document.getElementById("cardColorNameInput");
const cardColorValueInput = document.getElementById("cardColorValueInput");
const enrollmentPeriodNumberInput = document.getElementById("enrollmentPeriodNumberInput");
const enrollmentPeriodStartDateInput = document.getElementById("enrollmentPeriodStartDateInput");
const enrollmentPeriodEndDateInput = document.getElementById("enrollmentPeriodEndDateInput");
const enrollmentPeriodManagerList = document.getElementById("enrollmentPeriodManagerList");
const recordCardColorSelect = document.getElementById("recordCardColorSelect");
const recentTitle = document.getElementById("recentTitle");
const recentSubtitle = document.getElementById("recentSubtitle");
const recentList = document.getElementById("recentList");
const recordTotalCount = document.getElementById("recordTotalCount");
const homeFootnote = document.getElementById("homeFootnote");
const autoSaveNote = document.getElementById("autoSaveNote");
const backToRecentButton = document.getElementById("backToRecentButton");
const calendarGrid = document.getElementById("calendarGrid");
const calendarMonthLabel = document.getElementById("calendarMonthLabel");
const classSizeInput = document.getElementById("classSizeInput");
const soundEnabledInput = document.getElementById("soundEnabledInput");
const soundVolumeInput = document.getElementById("soundVolumeInput");
const soundVolumeValue = document.getElementById("soundVolumeValue");
const previewSoundButton = document.getElementById("previewSoundButton");
const toast = document.getElementById("toast");
const voiceButton = document.getElementById("voiceButton");
const voiceButtonText = document.getElementById("voiceButtonText");
const voiceStatus = document.getElementById("voiceStatus");
const voiceRecognition = document.getElementById("voiceRecognition");
const displayModeButton = document.getElementById("toggleDisplayMode");
const displayModeButtonText = document.getElementById("displayModeButtonText");

const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;

const savedSettings = loadSettings();
let defaultClassSize = savedSettings.classSize;
let classSize = defaultClassSize;
let soundEnabled = savedSettings.soundEnabled;
let soundVolume = savedSettings.soundVolume;
let compactMode = savedSettings.compactMode;
let titleTemplates = savedSettings.titleTemplates;
let tagNames = savedSettings.tagNames;
let cardColors = savedSettings.cardColors;
let statisticsGoals = savedSettings.statisticsGoals;
let enrollmentPeriods = savedSettings.enrollmentPeriods;
let draftEnrollmentPeriods = cloneEnrollmentPeriods(enrollmentPeriods);
let statisticsStudentChoices = [];
let draftTitleTemplates = cloneTitleTemplates(titleTemplates);
let draftTagNames = [...tagNames];
let draftCardColors = cloneCardColors(cardColors);
let selectedTags = [];
let records = loadRecords();
let currentRecordId = null;
let autoSaveTimer = null;
let lastSavedCurrentFingerprint = "";
let currentCheckTouched = false;
let lastCurrentSaveFailed = false;
let datePickerYear = new Date().getFullYear();
let datePickerMonth = new Date().getMonth();
let settingsReturnScreen = "home";
let checkReturnScreen = "home";
let selectedCalendarDate = "";
let selectedSearchTags = new Set();
// 記録一覧は、各カードの実際の高さを測定して白い枠に収まる単位でページ分けします。
let recordsCurrentPage = 1;
let recordsPageRanges = [];
let recordsSearchDisplayOrderIds = null;
let recordCardHeightCache = new Map();
let recordMeasurementWidth = 0;
let recordMeasurementAvailableHeight = 0;
let tagSearchMode = "or";
let statisticsMode = "personal";
const PERSONAL_STATS_PAGE_SIZE = 30;
let personalStatsCurrentPage = 1;
let personalStatsGroupedCache = [];
let selectedStatisticsTags = new Set();
let statisticsTagMode = "or";
// 表示モードは一覧ごとに独立し、提出状況と一時表示は同じ記録・出席番号間で共有します。
let quickEditModes = loadQuickEditModes();
const LOCAL_STORAGE_SOFT_LIMIT_BYTES = 5 * 1024 * 1024;
let storageThresholdToastShown = false;
const quickEditClickTimers = new Map();
const quickEditClickStarts = new Map();
const quickEditClickListKinds = new Map();
// クリック直後の色プレビューは、最近の記録・ピン留め・検索結果で共有します。
const quickEditClickPreviewStatuses = new Map();
// 表示条件から外れる色へ変更した番号も、画面移動までは全一覧で共通して残します。
const quickEditTemporaryVisible = new Set();
let pendingCsvImport = null;
let pendingJsonRestore = null;
let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();
let statuses = Array(classSize + 1).fill("×");
let absencePreviousStatuses = Array(classSize + 1).fill("");
const clickStartStatuses = new Map();
const longPressStates = new WeakMap();
const longPressSuppressClickUntil = new WeakMap();
let toastTimer = null;
let soundContext = null;

let micStream = null;
let speechTrack = null;
let recognition = null;
let isListening = false;
let isStarting = false;
let isStopping = false;
let recognitionRunning = false;
let restartTimer = null;
let stopFallbackTimer = null;
let activeSessionId = 0;
let usedTrackInput = false;
let networkErrorCount = 0;
let fatalRecognitionError = "";
let stopStatusMessage = "音声入力を停止しました。";
let startRequestId = 0;

function normalizeCardColor(value) {
  if (typeof value !== "string") return "";
  const color = value.trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : "";
}

function loadQuickEditModes() {
  const defaults = { recent: "both", pinned: "both", all: "both" };
  try {
    const saved = JSON.parse(localStorage.getItem(QUICK_EDIT_MODES_STORAGE_KEY) || "{}");
    return {
      recent: saved?.recent === "gray" ? "gray" : defaults.recent,
      pinned: saved?.pinned === "gray" ? "gray" : defaults.pinned,
      all: saved?.all === "gray" ? "gray" : defaults.all
    };
  } catch (error) {
    console.warn("一覧ごとの表示モードを読み込めませんでした。初期設定で起動します。", error);
    return defaults;
  }
}

function saveQuickEditModes() {
  try {
    localStorage.setItem(QUICK_EDIT_MODES_STORAGE_KEY, JSON.stringify(quickEditModes));
    refreshStorageUsageDisplay({ notify: true });
  } catch (error) {
    console.warn("一覧ごとの表示モードを保存できませんでした。", error);
  }
}

function getQuickEditMode(listKind) {
  return quickEditModes[listKind] === "gray" ? "gray" : "both";
}

function getQuickEditScopeFromButton(button) {
  return button?.closest("[data-quick-edit-scope]")?.dataset.quickEditScope
    || button?.dataset.quickEditScope
    || "recent";
}

function getQuickEditRecordNumberKey(recordId, number) {
  return `${recordId}:${number}`;
}

function cloneCardColors(items) {
  return items.map((item) => ({ name: item.name, value: item.value }));
}

function normalizeCardColors(rawColors) {
  const result = cloneCardColors(DEFAULT_CARD_COLORS);
  if (!Array.isArray(rawColors)) return result;
  const usedValues = new Set(result.map((item) => item.value.toUpperCase()));
  for (const raw of rawColors) {
    if (!raw || typeof raw !== "object") continue;
    const name = typeof raw.name === "string" ? [...raw.name.trim()].slice(0, 10).join("") : "";
    const value = normalizeCardColor(raw.value);
    if (!name || !value || usedValues.has(value)) continue;
    result.push({ name, value });
    usedValues.add(value);
    if (result.length >= MAX_CARD_COLORS) break;
  }
  return result;
}

function cloneTitleTemplates(items) {
  return items.map((item) => ({
    title: item.title,
    tags: [...item.tags],
    cardColor: normalizeCardColor(item.cardColor)
  }));
}

function normalizeTitleTemplates(rawTemplates, allowedTags = DEFAULT_TAGS) {
  if (!Array.isArray(rawTemplates)) return cloneTitleTemplates(DEFAULT_TITLE_TEMPLATES);

  const defaultByTitle = new Map(DEFAULT_TITLE_TEMPLATES.map((item) => [item.title, item.tags]));
  return rawTemplates.slice(0, 30).map((raw) => {
    // 旧バージョンの文字列形式を、新しい「タイトル＋関連タグ」形式へ移行します。
    if (typeof raw === "string") {
      const title = raw.trim();
      if (!title) return null;
      const migratedTags = defaultByTitle.get(title) || [];
      return { title, tags: migratedTags.filter((tag) => allowedTags.includes(tag)), cardColor: "" };
    }

    if (!raw || typeof raw !== "object" || typeof raw.title !== "string") return null;
    const title = raw.title.trim();
    if (!title) return null;
    const tags = Array.isArray(raw.tags)
      ? [...new Set(raw.tags.filter((tag) => typeof tag === "string" && allowedTags.includes(tag)))]
      : (defaultByTitle.get(title) || []).filter((tag) => allowedTags.includes(tag));
    return { title, tags, cardColor: normalizeCardColor(raw.cardColor) };
  }).filter(Boolean);
}

function normalizeStatisticsGoals(raw) {
  const result = {};
  for (const mode of ["personal", "class"]) {
    const source = raw && typeof raw === "object" ? raw[mode] : null;
    const targetNumber = Number(source?.target);
    result[mode] = {
      target: Number.isFinite(targetNumber) && targetNumber >= 0 && targetNumber <= 100
        ? Math.round(targetNumber)
        : DEFAULT_STATISTICS_GOALS[mode].target,
      basis: source?.basis === "final" ? "final" : "deadline"
    };
  }
  return result;
}

function cloneStatisticsGoals(source = statisticsGoals) {
  return {
    personal: { ...source.personal },
    class: { ...source.class }
  };
}

function cloneEnrollmentPeriods(items = enrollmentPeriods) {
  return items.map((item) => ({
    number: item.number,
    startDate: item.startDate,
    endDate: item.endDate || "",
    legacyStart: Boolean(item.legacyStart)
  }));
}

function normalizeEnrollmentPeriods(rawPeriods, legacyTransfers = []) {
  let source = rawPeriods;
  // 旧版の「番号＋在籍最終日」形式を、開始日不明の在籍期間として移行します。
  // 1900-01-01を内部上の下限として使い、過去の記録をすべて従来どおり有効にします。
  if (!Array.isArray(source)) {
    source = Array.isArray(legacyTransfers)
      ? legacyTransfers.map((item) => ({
          number: item?.number,
          startDate: "1900-01-01",
          endDate: item?.lastAttendanceDate,
          legacyStart: true
        }))
      : [];
  }

  const normalized = [];
  for (const item of source) {
    const number = Number(item?.number);
    const startDate = typeof item?.startDate === "string" ? item.startDate : "";
    const endDate = typeof item?.endDate === "string" ? item.endDate : "";
    const legacyStart = Boolean(item?.legacyStart);
    if (!Number.isInteger(number) || number < 1 || number > MAX_CLASS_SIZE) continue;
    if (!(legacyStart && startDate === "1900-01-01") && !isValidDateKey(startDate)) continue;
    if (endDate && !isValidDateKey(endDate)) continue;
    if (endDate && endDate < startDate) continue;
    normalized.push({ number, startDate, endDate, legacyStart });
  }

  normalized.sort((a, b) => a.number - b.number || a.startDate.localeCompare(b.startDate));
  // 重複・重なり期間は曖昧な在籍判定につながるため、後から重なる期間を採用しません。
  const result = [];
  for (const period of normalized) {
    const overlaps = result.some((existing) => existing.number === period.number
      && period.startDate <= (existing.endDate || "9999-12-31")
      && existing.startDate <= (period.endDate || "9999-12-31"));
    if (!overlaps) result.push(period);
  }
  return result;
}

function getEnrollmentPeriodsForNumber(number, source = enrollmentPeriods) {
  return source
    .filter((item) => item.number === Number(number))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

function getEnrollmentPeriodForDate(number, dateKey) {
  if (!dateKey) return null;
  return getEnrollmentPeriodsForNumber(number).find((period) =>
    dateKey >= period.startDate && (!period.endDate || dateKey <= period.endDate)
  ) || null;
}

function getEnrollmentStatusDescription(number, dateKey) {
  const periods = getEnrollmentPeriodsForNumber(number);
  if (!periods.length || !dateKey) return "";
  if (getEnrollmentPeriodForDate(number, dateKey)) return "";
  const first = periods[0];
  const last = periods[periods.length - 1];
  if (dateKey < first.startDate) return `在籍開始日前（開始日 ${formatEnrollmentDate(first.startDate)}）`;
  if (last.endDate && dateKey > last.endDate) return `在籍最終日後（最終日 ${formatEnrollmentDate(last.endDate)}）`;
  return "在籍期間外";
}

function isStudentEnrolledOnDate(number, dateKey) {
  if (!dateKey) return true;
  const periods = getEnrollmentPeriodsForNumber(number);
  // 在籍期間を一度も設定していない番号は、従来どおり全期間で在籍扱いにします。
  if (!periods.length) return true;
  return periods.some((period) => dateKey >= period.startDate && (!period.endDate || dateKey <= period.endDate));
}

function formatEnrollmentDate(dateKey) {
  if (!dateKey) return "";
  const [year, month, day] = dateKey.split("-").map(Number);
  return `${year}/${month}/${day}`;
}

function getStudentEnrollmentChoices(maxNumber = MAX_CLASS_SIZE) {
  const choices = [];
  for (let number = 1; number <= maxNumber; number += 1) {
    const periods = getEnrollmentPeriodsForNumber(number);
    if (!periods.length) {
      choices.push({ key: `all:${number}`, number, period: null, label: `${number}番` });
      continue;
    }
    for (const period of periods) {
      const startLabel = period.legacyStart ? "以前" : formatEnrollmentDate(period.startDate);
      const endLabel = period.endDate ? formatEnrollmentDate(period.endDate) : "在籍中";
      choices.push({
        key: `period:${number}:${period.startDate}:${period.endDate || "open"}`,
        number,
        period,
        label: `${number}番（${startLabel}～${endLabel}）`
      });
    }
  }
  return choices;
}

function isStudentEnrolledInSelection(record, selection) {
  if (!selection || Number(selection.number) > Number(record?.classSize || 0)) return false;
  if (!selection.period) return isStudentEnrolledOnDate(selection.number, record.date);
  const { startDate, endDate } = selection.period;
  return record.date >= startDate && (!endDate || record.date <= endDate);
}

function hasEnrollmentPeriodOverlap(periods, candidate, ignoreIndex = -1) {
  const candidateEnd = candidate.endDate || "9999-12-31";
  return periods.some((period, index) => {
    if (index === ignoreIndex || period.number !== candidate.number) return false;
    const periodEnd = period.endDate || "9999-12-31";
    return candidate.startDate <= periodEnd && period.startDate <= candidateEnd;
  });
}

function isDateCoveredByEnrollmentPeriods(number, dateKey, periods) {
  const sameNumberPeriods = periods.filter((period) => period.number === Number(number));
  // 期間管理を一度も開始していない番号は、従来どおり全期間で在籍扱いです。
  if (!sameNumberPeriods.length) return true;
  return sameNumberPeriods.some((period) => dateKey >= period.startDate && (!period.endDate || dateKey <= period.endDate));
}

function countUncoveredRecordsForNumber(number, periods) {
  return records.filter((record) => Number(number) <= Number(record.classSize || 0)
    && !isDateCoveredByEnrollmentPeriods(number, record.date, periods)).length;
}

function getCurrentSchoolYearStartDate(date = new Date()) {
  const year = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${year}-04-01`;
}

function isStudentEligibleForRecord(record, number) {
  return Number(number) >= 1 && Number(number) <= Number(record?.classSize || 0)
    && isStudentEnrolledOnDate(number, record.date);
}

function getEligibleClassSize(record) {
  let count = 0;
  for (let number = 1; number <= record.classSize; number += 1) {
    if (!isStudentEligibleForRecord(record, number)) continue;
    if (record.status[number] === "欠") continue;
    count += 1;
  }
  return count;
}

function getRecordStatusCounts(record) {
  const counts = { "○": 0, "△": 0, "×": 0, "欠": 0 };
  for (let number = 1; number <= record.classSize; number += 1) {
    if (!isStudentEligibleForRecord(record, number)) continue;
    const status = VALID_RECORD_STATUSES.includes(record.status[number]) ? record.status[number] : "×";
    counts[status] += 1;
  }
  return counts;
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    const savedSize = Number(saved.classSize);
    const savedVolume = Number(saved.soundVolume);
    const validSize = Number.isInteger(savedSize) && savedSize >= MIN_CLASS_SIZE && savedSize <= MAX_CLASS_SIZE;
    const validVolume = Number.isFinite(savedVolume) && savedVolume >= 0 && savedVolume <= 100;

    const tagNames = Array.isArray(saved.tagNames)
      ? saved.tagNames.filter((item) => typeof item === "string" && item.trim()).slice(0, 30)
      : [...DEFAULT_TAGS];

    return {
      classSize: validSize ? savedSize : DEFAULT_CLASS_SIZE,
      soundEnabled: typeof saved.soundEnabled === "boolean" ? saved.soundEnabled : DEFAULT_SOUND_ENABLED,
      soundVolume: validVolume ? Math.round(savedVolume) : DEFAULT_SOUND_VOLUME,
      compactMode: typeof saved.compactMode === "boolean" ? saved.compactMode : false,
      titleTemplates: normalizeTitleTemplates(saved.titleTemplates, tagNames),
      tagNames,
      cardColors: normalizeCardColors(saved.cardColors),
      statisticsGoals: normalizeStatisticsGoals(saved.statisticsGoals),
      enrollmentPeriods: normalizeEnrollmentPeriods(saved.enrollmentPeriods, saved.transferStudents)
    };
  } catch (error) {
    console.warn("設定を読み込めませんでした。初期設定で起動します。", error);
  }
  return {
    classSize: DEFAULT_CLASS_SIZE,
    soundEnabled: DEFAULT_SOUND_ENABLED,
    soundVolume: DEFAULT_SOUND_VOLUME,
    compactMode: false,
    titleTemplates: cloneTitleTemplates(DEFAULT_TITLE_TEMPLATES),
    tagNames: [...DEFAULT_TAGS],
    cardColors: cloneCardColors(DEFAULT_CARD_COLORS),
    statisticsGoals: normalizeStatisticsGoals(DEFAULT_STATISTICS_GOALS),
    enrollmentPeriods: []
  };
}

function saveSettings(nextSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
    refreshStorageUsageDisplay({ notify: true });
    return true;
  } catch (error) {
    console.error("設定を保存できませんでした。", error);
    showToast("設定を保存できませんでした");
    return false;
  }
}

// ---------- 記録データの保存（第2段階） ----------

function isValidDateKey(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ""));
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function normalizeStoredRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const date = typeof raw.date === "string" ? raw.date : "";
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const size = Number(raw.classSize);
  if (!id || !isValidDateKey(date) || !title || !Number.isInteger(size) || size < MIN_CLASS_SIZE || size > MAX_CLASS_SIZE) return null;

  const status = {};
  const absencePreviousStatuses = {};
  for (let number = 1; number <= size; number += 1) {
    const value = raw.status && raw.status[number];
    status[number] = VALID_RECORD_STATUSES.includes(value) ? value : "×";
    if (status[number] === "欠") {
      const previous = raw.absencePreviousStatuses && raw.absencePreviousStatuses[number];
      absencePreviousStatuses[number] = VALID_SUBMISSION_STATUSES.includes(previous) ? previous : "×";
    }
  }
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.filter((tag) => typeof tag === "string" && tag.trim()).map((tag) => tag.trim()))]
    : [];

  return {
    id,
    date,
    title,
    classSize: size,
    tags,
    status,
    absencePreviousStatuses,
    cardColor: normalizeCardColor(raw.cardColor),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
    pinnedAt: typeof raw.pinnedAt === "string" && raw.pinnedAt ? raw.pinnedAt : null
  };
}

function loadRecords() {
  try {
    const stored = JSON.parse(localStorage.getItem(RECORDS_STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.map(normalizeStoredRecord).filter(Boolean);
  } catch (error) {
    console.warn("保存済みの記録を読み込めませんでした。", error);
    return [];
  }
}

function persistRecords(nextRecords) {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
    refreshStorageUsageDisplay({ notify: true });
    return true;
  } catch (error) {
    console.error("記録を保存できませんでした。", error);
    showToast("保存できませんでした。ブラウザの保存容量を確認してください。");
    return false;
  }
}


// ---------- 第5段階：CSV出力・読み込み・完全バックアップ ----------

const CSV_EXPORT_HEADERS = [
  "id", "date", "title", "classSize", "tags", "cardColor", "absencePreviousStatuses",
  ...Array.from({ length: MAX_CLASS_SIZE }, (_, index) => `status_${index + 1}`),
  "createdAt", "updatedAt", "pinnedAt"
];
const FULL_BACKUP_FORMAT = "submission-check-app-backup";
const FULL_BACKUP_VERSION = 1;

function makeDatedFileSuffix() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function downloadBlob(content, mimeType, fileName) {
  try {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    return true;
  } catch (error) {
    console.error("ファイルを作成できませんでした。", error);
    showToast("ファイルを作成できませんでした。ブラウザの設定を確認してください。");
    return false;
  }
}

function csvEscape(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function createRecordsCsv() {
  const rows = [CSV_EXPORT_HEADERS.join(",")];
  const sortedRecords = [...records].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ja"));
  for (const record of sortedRecords) {
    const values = [
      record.id,
      record.date,
      record.title,
      record.classSize,
      JSON.stringify(record.tags || []),
      record.cardColor || "",
      JSON.stringify(record.absencePreviousStatuses || {}),
      ...Array.from({ length: MAX_CLASS_SIZE }, (_, index) => record.status?.[index + 1] || ""),
      record.createdAt || "",
      record.updatedAt || "",
      record.pinnedAt || ""
    ];
    rows.push(values.map(csvEscape).join(","));
  }
  // Excelで日本語が文字化けしにくいようUTF-8 BOMを付けます。
  return "\uFEFF" + rows.join("\r\n");
}

function exportRecordsCsv() {
  const csv = createRecordsCsv();
  const ok = downloadBlob(csv, "text/csv;charset=utf-8", `submission-records-${makeDatedFileSuffix()}.csv`);
  if (ok) showToast(`${records.length}件の記録をCSVに出力しました。`);
}

function getCurrentSettingsSnapshot() {
  return {
    classSize: defaultClassSize,
    soundEnabled,
    soundVolume,
    compactMode,
    titleTemplates: cloneTitleTemplates(titleTemplates),
    tagNames: [...tagNames],
    cardColors: cloneCardColors(cardColors),
    statisticsGoals: cloneStatisticsGoals(),
    enrollmentPeriods: cloneEnrollmentPeriods()
  };
}

function createFullBackupObject() {
  return {
    format: FULL_BACKUP_FORMAT,
    version: FULL_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: getCurrentSettingsSnapshot(),
    records: records.map((record) => ({ ...record, tags: [...record.tags], status: { ...record.status }, absencePreviousStatuses: { ...(record.absencePreviousStatuses || {}) } }))
  };
}

function downloadFullBackup({ silent = false, prefix = "submission-check-backup" } = {}) {
  const backup = createFullBackupObject();
  const ok = downloadBlob(JSON.stringify(backup, null, 2), "application/json;charset=utf-8", `${prefix}-${makeDatedFileSuffix()}.json`);
  if (ok && !silent) showToast(`設定と${records.length}件の記録をバックアップしました。`);
  return ok;
}

function parseCsvRows(text) {
  const source = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let closedQuote = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          closedQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (closedQuote) {
      if (char === ",") {
        row.push(field); field = ""; closedQuote = false;
      } else if (char === "\r" || char === "\n") {
        row.push(field); rows.push(row); row = []; field = ""; closedQuote = false;
        if (char === "\r" && source[index + 1] === "\n") index += 1;
      } else if (char === " " || char === "\t") {
        // 引用符の後ろにある空白は無視します。
      } else {
        throw new Error(`CSVの${rows.length + 1}行目に不正な引用符があります。`);
      }
      continue;
    }

    if (char === '"') {
      if (field.length !== 0) throw new Error(`CSVの${rows.length + 1}行目に不正な引用符があります。`);
      inQuotes = true;
    } else if (char === ",") {
      row.push(field); field = "";
    } else if (char === "\r" || char === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
      if (char === "\r" && source[index + 1] === "\n") index += 1;
    } else {
      field += char;
    }
  }

  if (inQuotes) throw new Error("CSVの引用符が閉じられていません。");
  if (field.length || row.length || closedQuote) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((currentRow) => currentRow.some((cell) => String(cell).trim() !== ""));
}

function normalizeImportedRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const size = Number(raw.classSize);
  if (!Number.isInteger(size) || size < MIN_CLASS_SIZE || size > MAX_CLASS_SIZE) return null;
  if (!Array.isArray(raw.tags)) return null;
  if (!raw.status || typeof raw.status !== "object" || Array.isArray(raw.status)) return null;
  for (let number = 1; number <= size; number += 1) {
    if (!VALID_RECORD_STATUSES.includes(raw.status[number])) return null;
  }
  return normalizeStoredRecord({ ...raw, classSize: size });
}

function parseCsvImport(text) {
  const rows = parseCsvRows(text);
  if (rows.length < 2) throw new Error("CSVに読み込める記録がありません。");
  const headers = rows[0].map((header) => String(header).trim().replace(/^\uFEFF/, "").toLowerCase());
  const requiredHeaders = ["id", "date", "title", "classsize", "tags"];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  const hasJsonStatus = headers.includes("status");
  const hasNumberStatusColumns = headers.some((header) => /^status_\d+$/.test(header));
  if (missingHeaders.length || (!hasJsonStatus && !hasNumberStatusColumns)) {
    const details = [...missingHeaders, (!hasJsonStatus && !hasNumberStatusColumns) ? "status または status_1～status_45" : ""].filter(Boolean);
    throw new Error(`必要な列が見つかりません：${details.join("、")}`);
  }

  const columnIndex = Object.fromEntries(headers.map((header, index) => [header, index]));
  const validRecords = [];
  const seenIds = new Set();
  let invalidRows = 0;
  let duplicateRows = 0;
  const invalidExamples = [];

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const cell = (name) => row[columnIndex[name]] ?? "";
    try {
      const tags = JSON.parse(cell("tags") || "[]");
      if (!Array.isArray(tags)) throw new Error("タグの形式が正しくありません。");
      const importedSize = Number(cell("classsize"));
      let status;
      if (columnIndex.status !== undefined) {
        status = JSON.parse(cell("status") || "{}");
      } else {
        status = {};
        for (let number = 1; number <= importedSize; number += 1) {
          const column = `status_${number}`;
          if (columnIndex[column] === undefined) throw new Error(`${column}列がありません。`);
          status[number] = cell(column);
        }
      }
      const candidate = {
        id: cell("id").trim(),
        date: cell("date").trim(),
        title: cell("title"),
        classSize: importedSize,
        tags,
        cardColor: columnIndex.cardcolor !== undefined ? cell("cardcolor") : "",
        status,
        absencePreviousStatuses: columnIndex.absencepreviousstatuses !== undefined
          ? JSON.parse(cell("absencepreviousstatuses") || "{}")
          : {},
        createdAt: columnIndex.createdat !== undefined ? cell("createdat") : "",
        updatedAt: columnIndex.updatedat !== undefined ? cell("updatedat") : "",
        pinnedAt: columnIndex.pinnedat !== undefined ? (cell("pinnedat") || null) : null
      };
      const normalized = normalizeImportedRecord(candidate);
      if (!normalized) throw new Error("必須項目、日付、人数、または提出状況に不正な値があります。");
      if (seenIds.has(normalized.id)) { duplicateRows += 1; continue; }
      seenIds.add(normalized.id);
      validRecords.push(normalized);
    } catch (error) {
      invalidRows += 1;
      if (invalidExamples.length < 3) invalidExamples.push(`${rowIndex + 1}行目：${error.message}`);
    }
  }
  return { validRecords, invalidRows, duplicateRows, sourceRows: rows.length - 1, invalidExamples };
}

// ---------- 保存容量の目安表示（localStorage） ----------
// localStorage はオリジンごとに約5MiBが目安です。文字数×2バイトで概算します。
function getLocalStorageUsageBytes() {
  try {
    let total = 0;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) || "";
      const value = localStorage.getItem(key) || "";
      total += (key.length + value.length) * 2;
    }
    return total;
  } catch (error) {
    console.warn("保存容量を確認できませんでした。", error);
    return null;
  }
}

function formatStorageMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)}MiB`;
}

function refreshStorageUsageDisplay({ notify = false } = {}) {
  if (!dataStorageUsageText || !dataStorageUsagePercent) return null;
  const usageBytes = getLocalStorageUsageBytes();
  if (usageBytes === null) {
    dataStorageUsageText.textContent = "確認できません";
    dataStorageUsagePercent.textContent = "--%";
    dataStorageUsagePercent.classList.remove("is-warning", "is-danger");
    if (dataStorageWarning) dataStorageWarning.classList.add("hidden");
    if (dataStorageUsageFill) dataStorageUsageFill.style.width = "0%";
    if (dataStorageUsageMeter) dataStorageUsageMeter.setAttribute("aria-valuenow", "0");
    return null;
  }

  const percent = Math.round((usageBytes / LOCAL_STORAGE_SOFT_LIMIT_BYTES) * 100);
  const barPercent = Math.max(0, Math.min(100, percent));
  dataStorageUsageText.textContent = `${formatStorageMiB(usageBytes)} / 5.00MiB`;
  dataStorageUsagePercent.textContent = `${percent}%`;
  dataStorageUsagePercent.classList.toggle("is-warning", percent >= 80 && percent < 95);
  dataStorageUsagePercent.classList.toggle("is-danger", percent >= 95);
  if (dataStorageUsageFill) dataStorageUsageFill.style.width = `${barPercent}%`;
  if (dataStorageUsageMeter) dataStorageUsageMeter.setAttribute("aria-valuenow", String(barPercent));

  const warningRequired = percent >= 80;
  if (dataStorageWarning) dataStorageWarning.classList.toggle("hidden", !warningRequired);
  if (!warningRequired) storageThresholdToastShown = false;
  else if (notify && !storageThresholdToastShown) {
    showToast("保存容量が80％以上です。完全バックアップをおすすめします。");
    storageThresholdToastShown = true;
  }
  return { usageBytes, quotaBytes: LOCAL_STORAGE_SOFT_LIMIT_BYTES, percent };
}

// ---------- 記録データの期間削除 ----------
function getPreviousAcademicYearCutoffKey(referenceDate = new Date()) {
  const academicYear = referenceDate.getMonth() >= 3
    ? referenceDate.getFullYear()
    : referenceDate.getFullYear() - 1;
  return `${academicYear}-03-31`;
}

function formatDateKeyForDisplay(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ""));
  if (!match) return String(dateKey || "");
  return `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`;
}

function countRecordsInDateRange(startDate, endDate) {
  return records.filter((record) => record.date >= startDate && record.date <= endDate).length;
}

function updatePeriodDeletePreviews() {
  if (previousSchoolYearDeleteDescription && previousSchoolYearDeletePreview) {
    const cutoff = getPreviousAcademicYearCutoffKey();
    const count = records.filter((record) => record.date <= cutoff).length;
    previousSchoolYearDeleteDescription.textContent = `${formatDateKeyForDisplay(cutoff)}までの記録を削除します。`;
    previousSchoolYearDeletePreview.textContent = `削除対象：${count}件`;
    if (deletePreviousSchoolYearRecordsButton) deletePreviousSchoolYearRecordsButton.disabled = count === 0;
  }

  if (!customPeriodDeletePreview || !deleteCustomPeriodRecordsButton) return;
  const start = deleteRecordsStartDate?.value || "";
  const end = deleteRecordsEndDate?.value || "";
  if (!start || !end) {
    customPeriodDeletePreview.textContent = "開始日と終了日を選択してください。";
    deleteCustomPeriodRecordsButton.disabled = true;
    return;
  }
  if (!isValidDateKey(start) || !isValidDateKey(end)) {
    customPeriodDeletePreview.textContent = "有効な日付を選択してください。";
    deleteCustomPeriodRecordsButton.disabled = true;
    return;
  }
  if (start > end) {
    customPeriodDeletePreview.textContent = "開始日は終了日以前の日付にしてください。";
    deleteCustomPeriodRecordsButton.disabled = true;
    return;
  }
  const count = countRecordsInDateRange(start, end);
  customPeriodDeletePreview.textContent = `削除対象：${count}件（${formatDateKeyForDisplay(start)}〜${formatDateKeyForDisplay(end)}）`;
  deleteCustomPeriodRecordsButton.disabled = count === 0;
}

function removeTemporaryQuickEditStateForRecords(recordIds) {
  const prefixes = [...recordIds].map((id) => `${id}:`);
  for (const key of [...quickEditTemporaryVisible]) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) quickEditTemporaryVisible.delete(key);
  }
  for (const key of [...quickEditClickPreviewStatuses.keys()]) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) quickEditClickPreviewStatuses.delete(key);
  }
  for (const key of [...quickEditClickTimers.keys()]) {
    if (!prefixes.some((prefix) => key.startsWith(prefix))) continue;
    window.clearTimeout(quickEditClickTimers.get(key));
    quickEditClickTimers.delete(key);
    quickEditClickStarts.delete(key);
    quickEditClickListKinds.delete(key);
  }
}

function deleteRecordsForPeriod(startDate, endDate, periodLabel) {
  const targets = records.filter((record) => record.date >= startDate && record.date <= endDate);
  if (!targets.length) {
    showToast("指定した期間に削除できる記録はありません。");
    return false;
  }
  const confirmed = window.confirm(
    `${periodLabel}に該当する${targets.length}件の記録を削除します。\n設定や定型タイトルは残ります。\n削除前に現在の設定と全記録を完全バックアップとしてダウンロードします。続けますか？`
  );
  if (!confirmed) return false;

  // 削除前の完全バックアップを確実にダウンロードできた場合だけ削除へ進みます。
  if (!downloadFullBackup({ silent: true, prefix: "submission-check-before-period-delete" })) {
    showToast("バックアップをダウンロードできなかったため、削除を中止しました。");
    return false;
  }

  const deletedIds = new Set(targets.map((record) => record.id));
  const nextRecords = records.filter((record) => !deletedIds.has(record.id));
  if (!persistRecords(nextRecords)) {
    showToast("保存に失敗したため、記録は削除していません。バックアップファイルを保管してください。");
    return false;
  }

  records = nextRecords;
  removeTemporaryQuickEditStateForRecords(deletedIds);
  if (deletedIds.has(currentRecordId)) {
    currentRecordId = null;
    currentCheckTouched = false;
    lastSavedCurrentFingerprint = "";
  }
  recordsCurrentPage = 1;
  recordCardHeightCache.clear();
  updateHomeRecordViews();
  renderCalendar();
  if (recordsScreen && !recordsScreen.classList.contains("hidden")) renderAllRecords(true);
  updateDataManagementSummary();
  updatePeriodDeletePreviews();
  showToast(`${targets.length}件の記録を削除しました。削除前のバックアップをダウンロードしました。`);
  return true;
}

function updateDataManagementSummary() {
  if (dataRecordCount) dataRecordCount.textContent = `${records.length}件の記録`;
  if (csvExportNote) csvExportNote.textContent = `現在 ${records.length}件の記録を出力します。設定情報は含まれません。`;
  refreshStorageUsageDisplay();
  updatePeriodDeletePreviews();
}

function getPendingCsvCounts() {
  if (!pendingCsvImport) return null;
  const existingIds = new Set(records.map((record) => record.id));
  const existingDuplicates = pendingCsvImport.validRecords.filter((record) => existingIds.has(record.id)).length;
  return {
    newRecords: pendingCsvImport.validRecords.length - existingDuplicates,
    duplicateRows: pendingCsvImport.duplicateRows + existingDuplicates
  };
}

function renderCsvImportPreview() {
  if (!csvImportPreview || !applyCsvImportButton) return;
  if (!pendingCsvImport) {
    csvImportPreview.classList.add("hidden");
    applyCsvImportButton.disabled = true;
    return;
  }
  const counts = getPendingCsvCounts();
  const replaceMode = csvImportMode.value === "replace";
  const message = [
    `ファイル内のデータ：${pendingCsvImport.sourceRows}件`,
    `読み込み可能：${pendingCsvImport.validRecords.length}件`,
    `識別IDの重複：${pendingCsvImport.duplicateRows}件`,
    `形式エラー：${pendingCsvImport.invalidRows}件`,
    replaceMode ? `復元後の記録：${pendingCsvImport.validRecords.length}件` : `新たに追加：${counts.newRecords}件／重複でスキップ：${counts.duplicateRows}件`
  ];
  if (pendingCsvImport.invalidExamples.length) message.push(...pendingCsvImport.invalidExamples);
  message.push(replaceMode
    ? "現在の記録を入れ替えます。設定は変更しません。実行前に現在の設定と記録をJSONで自動バックアップします。"
    : "現在の記録は残します。同じ識別IDがある行は上書きせず、読み込みをスキップします。");
  csvImportPreview.textContent = message.join("\n");
  csvImportPreview.classList.remove("hidden");
  applyCsvImportButton.textContent = replaceMode ? "CSVから記録を完全復元" : "CSVを追加・統合";
  applyCsvImportButton.disabled = pendingCsvImport.validRecords.length === 0 || (replaceMode && pendingCsvImport.invalidRows > 0);
}

function refreshPendingImportPreviews() {
  updateDataManagementSummary();
  renderCsvImportPreview();
  if (pendingJsonRestore) renderJsonRestorePreview();
}

async function handleCsvFileSelection() {
  const file = csvImportFileInput.files?.[0];
  if (!file) { pendingCsvImport = null; renderCsvImportPreview(); return; }
  try {
    const parsed = parseCsvImport(await file.text());
    pendingCsvImport = { ...parsed, fileName: file.name };
    renderCsvImportPreview();
  } catch (error) {
    pendingCsvImport = null;
    renderCsvImportPreview();
    showToast(`CSVを読み込めませんでした：${error.message}`);
  }
}

function writeRecordsWithRollback(nextRecords) {
  const previous = localStorage.getItem(RECORDS_STORAGE_KEY);
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
    refreshStorageUsageDisplay({ notify: true });
    return true;
  } catch (error) {
    try {
      if (previous === null) localStorage.removeItem(RECORDS_STORAGE_KEY);
      else localStorage.setItem(RECORDS_STORAGE_KEY, previous);
    } catch (_) { /* 復旧も失敗した場合は、元の保存領域を可能な範囲で維持します。 */ }
    console.error("記録を保存できませんでした。", error);
    showToast("記録を書き込めませんでした。保存容量を確認してください。");
    return false;
  }
}

function applyCsvImport() {
  if (!pendingCsvImport) return;
  const replaceMode = csvImportMode.value === "replace";
  const counts = getPendingCsvCounts();
  if (replaceMode && pendingCsvImport.invalidRows > 0) {
    showToast("形式エラーの行があるため、完全復元できません。CSVを確認してください。");
    return;
  }

  if (replaceMode) {
    const approved = window.confirm(
      `CSVの${pendingCsvImport.validRecords.length}件で、現在の記録${records.length}件を完全に入れ替えます。\n設定は変更しません。実行前に現在の設定と記録をJSONバックアップとしてダウンロードします。続けますか？`
    );
    if (!approved) return;
    if (!downloadFullBackup({ silent: true, prefix: "submission-check-before-csv-restore" })) return;
    if (!writeRecordsWithRollback(pendingCsvImport.validRecords)) return;
    records = pendingCsvImport.validRecords;
    currentRecordId = null;
    currentCheckTouched = false;
    lastSavedCurrentFingerprint = "";
    showToast(`CSVから${records.length}件の記録を復元しました。復元前のバックアップもダウンロードしました。`);
  } else {
    if (counts.newRecords === 0) {
      showToast("追加できる新しい記録がありません。重複した識別IDはスキップされます。");
      return;
    }
    const approved = window.confirm(
      `CSVから${counts.newRecords}件を追加します。\n同じ識別IDの${counts.duplicateRows}件は現在のデータを優先してスキップします。続けますか？`
    );
    if (!approved) return;
    const existingIds = new Set(records.map((record) => record.id));
    const additions = pendingCsvImport.validRecords.filter((record) => !existingIds.has(record.id));
    const nextRecords = [...records, ...additions];
    if (!writeRecordsWithRollback(nextRecords)) return;
    records = nextRecords;
    showToast(`${additions.length}件を追加しました。重複IDは${counts.duplicateRows}件スキップしました。`);
  }

  pendingCsvImport = null;
  csvImportFileInput.value = "";
  renderCsvImportPreview();
  updateHomeRecordViews();
  renderCalendar();
  renderAllRecords();
  updateDataManagementSummary();
}

function validateBackupSettings(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("バックアップに設定情報がありません。");
  const size = Number(raw.classSize);
  const volume = Number(raw.soundVolume);
  if (!Number.isInteger(size) || size < MIN_CLASS_SIZE || size > MAX_CLASS_SIZE) throw new Error("バックアップの学級人数が不正です。");
  if (typeof raw.soundEnabled !== "boolean") throw new Error("バックアップの音設定が不正です。");
  if (!Number.isFinite(volume) || volume < 0 || volume > 100) throw new Error("バックアップの音量が不正です。");
  if (typeof raw.compactMode !== "boolean") throw new Error("バックアップの表示設定が不正です。");
  if (!Array.isArray(raw.tagNames) || !Array.isArray(raw.titleTemplates)) throw new Error("バックアップのタグまたは定型タイトルが不正です。");
  const normalizedTags = [...new Set(raw.tagNames.filter((tag) => typeof tag === "string" && tag.trim()).map((tag) => tag.trim()))].slice(0, 30);
  const normalizedEnrollmentPeriods = normalizeEnrollmentPeriods(raw.enrollmentPeriods, raw.transferStudents);
  if (Array.isArray(raw.enrollmentPeriods) && normalizedEnrollmentPeriods.length !== raw.enrollmentPeriods.length) {
    throw new Error("バックアップの在籍期間に不正な日付、または同じ番号の重複期間があります。");
  }
  return {
    classSize: size,
    soundEnabled: raw.soundEnabled,
    soundVolume: Math.round(volume),
    compactMode: raw.compactMode,
    titleTemplates: normalizeTitleTemplates(raw.titleTemplates, normalizedTags),
    tagNames: normalizedTags,
    cardColors: normalizeCardColors(raw.cardColors),
    // 旧版の転出設定は、開始日不明の期間として自動移行します。
    enrollmentPeriods: normalizedEnrollmentPeriods,
    // 旧版バックアップに目標設定がない場合は、初期値（80％・期限内）を補います。
    statisticsGoals: normalizeStatisticsGoals(raw.statisticsGoals)
  };
}

function parseFullBackupJson(text) {
  const backup = JSON.parse(String(text || "").replace(/^\uFEFF/, ""));
  if (!backup || backup.format !== FULL_BACKUP_FORMAT || backup.version !== FULL_BACKUP_VERSION) {
    throw new Error("対応していないバックアップ形式です。");
  }
  const settings = validateBackupSettings(backup.settings);
  if (!Array.isArray(backup.records)) throw new Error("バックアップに記録一覧がありません。");
  const normalizedRecords = [];
  const seenIds = new Set();
  for (let index = 0; index < backup.records.length; index += 1) {
    const record = normalizeImportedRecord(backup.records[index]);
    if (!record) throw new Error(`${index + 1}件目の記録が不正です。バックアップを確認してください。`);
    if (seenIds.has(record.id)) throw new Error(`識別ID「${record.id}」が重複しています。復元を中止しました。`);
    seenIds.add(record.id);
    normalizedRecords.push(record);
  }
  return { settings, records: normalizedRecords, exportedAt: backup.exportedAt || "" };
}

function renderJsonRestorePreview() {
  if (!jsonRestorePreview || !applyJsonRestoreButton) return;
  if (!pendingJsonRestore) {
    jsonRestorePreview.classList.add("hidden");
    applyJsonRestoreButton.disabled = true;
    return;
  }
  jsonRestorePreview.textContent = [
    `復元可能：${pendingJsonRestore.records.length}件の記録`,
    `学級人数：${pendingJsonRestore.settings.classSize}人`,
    `定型タイトル：${pendingJsonRestore.settings.titleTemplates.length}件`,
    `タグ：${pendingJsonRestore.settings.tagNames.length}件`,
    `在籍期間の履歴：${pendingJsonRestore.settings.enrollmentPeriods?.length || 0}件`,
    pendingJsonRestore.exportedAt ? `バックアップ日時：${new Date(pendingJsonRestore.exportedAt).toLocaleString("ja-JP")}` : "バックアップ日時：不明",
    "復元すると、現在の設定と記録はバックアップの内容に置き換わります。実行前に現在のデータを別のJSONファイルへ自動保存します。"
  ].join("\n");
  jsonRestorePreview.classList.remove("hidden");
  applyJsonRestoreButton.disabled = false;
}

async function handleJsonRestoreFileSelection() {
  const file = jsonRestoreFileInput.files?.[0];
  if (!file) { pendingJsonRestore = null; renderJsonRestorePreview(); return; }
  try {
    pendingJsonRestore = { ...parseFullBackupJson(await file.text()), fileName: file.name };
    renderJsonRestorePreview();
  } catch (error) {
    pendingJsonRestore = null;
    renderJsonRestorePreview();
    showToast(`バックアップを確認できません：${error.message}`);
  }
}

function writeFullAppDataWithRollback(nextSettings, nextRecords) {
  const previousSettings = localStorage.getItem(STORAGE_KEY);
  const previousRecords = localStorage.getItem(RECORDS_STORAGE_KEY);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
    refreshStorageUsageDisplay({ notify: true });
    return true;
  } catch (error) {
    try {
      if (previousSettings === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, previousSettings);
      if (previousRecords === null) localStorage.removeItem(RECORDS_STORAGE_KEY);
      else localStorage.setItem(RECORDS_STORAGE_KEY, previousRecords);
    } catch (_) { /* 可能な範囲で元データへ戻します。 */ }
    console.error("バックアップを復元できませんでした。", error);
    showToast("復元に失敗しました。保存容量を確認してください。元データの復旧を試みました。");
    return false;
  }
}

function applyFullJsonRestore() {
  if (!pendingJsonRestore) return;
  const approved = window.confirm(
    `バックアップ「${pendingJsonRestore.fileName}」から、設定と${pendingJsonRestore.records.length}件の記録を復元します。\n現在のデータは実行前に別のJSONファイルとしてダウンロードされます。続けますか？`
  );
  if (!approved) return;
  if (!downloadFullBackup({ silent: true, prefix: "submission-check-before-full-restore" })) return;
  if (!writeFullAppDataWithRollback(pendingJsonRestore.settings, pendingJsonRestore.records)) return;
  showToast("バックアップを復元しました。画面を再読み込みします。");
  window.setTimeout(() => window.location.reload(), 250);
}

function openDataManagementScreen() {
  updateDataManagementSummary();
  refreshStorageUsageDisplay({ notify: true });
  showScreen("data");
}

function createRecordId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  return `record-${Date.now()}-${randomPart}`;
}

function createDefaultRecordTitle(dateKey, excludeRecordId = null) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const baseTitle = `${year}年${month}月${day}日の記録`;
  const usedTitles = new Set(
    records
      .filter((record) => record.date === dateKey && record.id !== excludeRecordId)
      .map((record) => record.title)
  );

  // 同じ日付の仮タイトルと重ならないよう、最小の未使用番号を付けます。
  // 番号は日本語表示になじむ全角数字にします（１、２、３……）。
  let sequence = 1;
  let suffix = "";
  do {
    suffix = String(sequence).replace(/[0-9]/g, (digit) =>
      String.fromCharCode(digit.charCodeAt(0) + 0xFEE0)
    );
    sequence += 1;
  } while (usedTitles.has(`${baseTitle}${suffix}`));

  return `${baseTitle}${suffix}`;
}

function populateCardColorSelect(select, selectedValue = "") {
  if (!select) return;
  const safeSelected = normalizeCardColor(selectedValue);
  select.replaceChildren();
  const noneOption = document.createElement("option");
  noneOption.value = "";
  noneOption.textContent = "背景色：標準";
  select.appendChild(noneOption);
  for (const color of cardColors) {
    const option = document.createElement("option");
    option.value = color.value;
    option.textContent = color.name;
    select.appendChild(option);
  }
  if (safeSelected && !cardColors.some((color) => color.value === safeSelected)) {
    const unknown = document.createElement("option");
    unknown.value = safeSelected;
    unknown.textContent = "登録外の色（既存記録）";
    select.appendChild(unknown);
  }
  select.value = safeSelected;
}

function renderRecordCardColorSelect(selectedValue = "") {
  populateCardColorSelect(recordCardColorSelect, selectedValue);
}

function currentRecordPayload() {
  const date = recordDateInput.dataset.dateKey || "";
  if (!isValidDateKey(date)) return null;
  // タイトルが空欄でも、同じ日付で重複しない仮タイトルを自動生成します。
  // 既存記録を編集中は自分自身を番号判定から除外し、同じIDを更新します。
  const title = recordTitleInput.value.trim() || createDefaultRecordTitle(date, currentRecordId);

  const status = {};
  const savedAbsencePreviousStatuses = {};
  for (let number = 1; number <= classSize; number += 1) {
    status[number] = VALID_RECORD_STATUSES.includes(statuses[number]) ? statuses[number] : "×";
    if (status[number] === "欠") {
      savedAbsencePreviousStatuses[number] = VALID_SUBMISSION_STATUSES.includes(absencePreviousStatuses[number])
        ? absencePreviousStatuses[number]
        : "×";
    }
  }
  return {
    date,
    title,
    classSize,
    tags: [...new Set(selectedTags.filter((tag) => tagNames.includes(tag)))],
    status,
    absencePreviousStatuses: savedAbsencePreviousStatuses,
    cardColor: normalizeCardColor(recordCardColorSelect?.value || "")
  };
}

function recordFingerprint(record) {
  return JSON.stringify({
    date: record.date,
    title: record.title,
    classSize: record.classSize,
    tags: record.tags,
    status: record.status,
    absencePreviousStatuses: record.absencePreviousStatuses || {},
    cardColor: normalizeCardColor(record.cardColor || "")
  });
}

// 現在のチェックを保存します。音声認識は止めず、同じIDの記録を更新します。
function persistCurrentCheck({ notify = false } = {}) {
  lastCurrentSaveFailed = false;
  const payload = currentRecordPayload();
  if (!payload) {
    lastCurrentSaveFailed = true;
    return false;
  }

  const existing = currentRecordId ? records.find((item) => item.id === currentRecordId) : null;
  let id = existing?.id || currentRecordId || createRecordId();
  while (!existing && records.some((item) => item.id === id)) id = createRecordId();

  const currentFingerprint = JSON.stringify(payload);
  if (existing && recordFingerprint(existing) === currentFingerprint) {
    lastSavedCurrentFingerprint = currentFingerprint;
    return false;
  }

  const now = new Date().toISOString();
  const record = {
    id,
    ...payload,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    pinnedAt: existing?.pinnedAt || null
  };
  const nextRecords = existing
    ? records.map((item) => item.id === id ? record : item)
    : [...records, record];

  if (!persistRecords(nextRecords)) {
    lastCurrentSaveFailed = true;
    return false;
  }
  records = nextRecords;
  currentRecordId = id;
  lastSavedCurrentFingerprint = currentFingerprint;
  updateHomeRecordViews();
  renderCalendar();
  if (autoSaveNote) autoSaveNote.textContent = `自動保存済み：${new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}`;
  if (notify) showToast(`「${payload.title}」を保存しました。`);
  return true;
}

function scheduleCurrentCheckAutoSave() {
  currentCheckTouched = true;
  if (autoSaveNote) autoSaveNote.textContent = "変更を自動保存しています…";
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = window.setTimeout(() => {
    autoSaveTimer = null;
    const payload = currentRecordPayload();
    if (!payload) {
      if (autoSaveNote) autoSaveNote.textContent = "記録日を確認してください。";
      return;
    }
    persistCurrentCheck();
  }, 450);
}

function flushCurrentCheckAutoSave() {
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  lastCurrentSaveFailed = false;
  // 新規画面を開いただけで、何も操作していない場合は空の記録を作りません。
  if (!currentCheckTouched && !currentRecordId) {
    if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
    return false;
  }
  const payload = currentRecordPayload();
  if (!payload) {
    lastCurrentSaveFailed = true;
    if (autoSaveNote) autoSaveNote.textContent = "記録日を確認してください。";
    return false;
  }
  return persistCurrentCheck();
}

function leaveCheckScreen(destinationOverride = null) {
  const changed = flushCurrentCheckAutoSave();
  // 保存に失敗した場合はチェック画面に留まり、入力内容を失わないようにします。
  if (lastCurrentSaveFailed) {
    if (autoSaveNote) autoSaveNote.textContent = "保存できませんでした。ブラウザの保存領域を確認して、もう一度お試しください。";
    return;
  }
  if (isListening || isStarting || isStopping) stopListening("画面を移動しました。音声入力を停止しました。");
  const hadSavedRecord = Boolean(currentRecordId);
  const hadChanges = currentCheckTouched;
  const destination = destinationOverride || checkReturnScreen;
  showScreen(destination);
  currentCheckTouched = false;
  if (hadSavedRecord) showToast(changed ? "変更を自動保存しました。" : "記録は自動保存済みです。");
  else if (hadChanges) showToast("記録を保存できませんでした。ブラウザの保存領域を確認してください。");
}

function deleteRecordById(id) {
  const target = records.find((record) => record.id === id);
  if (!target) return;
  if (!window.confirm(`「${target.title}」（${target.date}）を削除しますか？\nこの操作は取り消せません。`)) return;
  const nextRecords = records.filter((record) => record.id !== id);
  if (!persistRecords(nextRecords)) return;
  records = nextRecords;
  if (currentRecordId === id) {
    currentRecordId = null;
    lastSavedCurrentFingerprint = "";
  }
  updateHomeRecordViews();
  renderCalendar();
  if (!recordsScreen.classList.contains("hidden")) renderAllRecords();
  showToast(`「${target.title}」を削除しました。`);
}

function updateHomeRecordViews() {
  const total = records.length;
  recordTotalCount.textContent = `${total}件保存済み`;
  homeFootnote.textContent = total > 0
    ? `保存済みの記録は${total}件です。このブラウザに保存されています。`
    : "保存した記録は、このブラウザに保存されます。";

  const pinnedRecords = records
    .filter((record) => Boolean(record.pinnedAt))
    .sort((a, b) => b.pinnedAt.localeCompare(a.pinnedAt));
  document.getElementById("pinnedCount").textContent = `${pinnedRecords.length}件`;
  renderRecentRecords(pinnedRecords, "ピン留めはまだありません", "pinned");

  let visibleRecords;
  if (selectedCalendarDate) {
    // 日付を選択した場合は、その日の記録を件数制限なしで表示し、リスト内スクロールで確認します。
    visibleRecords = records
      .filter((record) => record.date === selectedCalendarDate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const [, month, day] = selectedCalendarDate.split("-").map(Number);
    recentTitle.textContent = `${month}月${day}日の記録`;
    recentSubtitle.textContent = `${visibleRecords.length}件表示（すべて）｜シングル：黄⇔灰／ダブル：緑⇔灰／長押し（欠席）：濃灰⇔灰`;
    backToRecentButton.classList.remove("hidden");
  } else {
    visibleRecords = [...records]
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 10);
    recentTitle.textContent = "最近の記録";
    recentSubtitle.textContent = `${Math.min(total, 10)}件表示（最大10件）｜シングル：黄⇔灰／ダブル：緑⇔灰／長押し（欠席）：濃灰⇔灰`;
    backToRecentButton.classList.add("hidden");
  }

  renderRecentRecords(visibleRecords, selectedCalendarDate ? "この日の記録はまだありません" : "記録はまだありません", "recent");
}

function renderQuickEditModeControls() {
  document.querySelectorAll("[data-quick-edit-mode]").forEach((button) => {
    // data-quick-edit-scope はボタンの親グループに付いているため、closest() で取得します。
    const scope = getQuickEditScopeFromButton(button);
    const active = button.dataset.quickEditMode === getQuickEditMode(scope);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function setQuickEditMode(mode, scope) {
  const safeScope = ["recent", "pinned", "all"].includes(scope) ? scope : "recent";
  quickEditModes[safeScope] = mode === "gray" ? "gray" : "both";
  saveQuickEditModes();
  renderQuickEditModeControls();
  // 選択した一覧だけ、現在の並び順を維持したまま番号欄を描き直します。
  refreshRenderedQuickEditPanels(safeScope);
  if (safeScope === "all" && !recordsScreen.classList.contains("hidden")) renderAllRecords();
}

function refreshRenderedQuickEditPanels(scope) {
  document.querySelectorAll(".saved-record-item[data-record-id]").forEach((item) => {
    if ((item.dataset.listKind || "recent") !== scope) return;
    const record = records.find((entry) => entry.id === item.dataset.recordId);
    const oldPanel = item.querySelector(".saved-record-quick-edit");
    if (record && oldPanel) oldPanel.replaceWith(createQuickEditPanel(record, scope));
  });
}

function commitQuickEditStatus(recordId, number, nextStatus, listKind = "recent") {
  const target = records.find((record) => record.id === recordId);
  if (!target || !isStudentEligibleForRecord(target, number) || target.status[number] === "欠") return;
  if (target.status[number] === nextStatus) return;

  // 更新日時は更新しますが、現在表示中のカードはDOM上の位置を保ちます。
  const now = new Date().toISOString();
  const nextRecords = records.map((record) => {
    if (record.id !== recordId) return record;
    return {
      ...record,
      status: { ...record.status, [number]: nextStatus },
      updatedAt: now
    };
  });

  if (!persistRecords(nextRecords)) return;
  records = nextRecords;
  recordCardHeightCache.clear();
  const visibleKey = getQuickEditRecordNumberKey(recordId, number);
  quickEditTemporaryVisible.add(visibleKey);
  updateRenderedRecordCard(recordId);
}

function toggleQuickEditAbsence(recordId, number) {
  const target = records.find((record) => record.id === recordId);
  if (!target || !isStudentEligibleForRecord(target, number)) return;
  const key = getQuickEditRecordNumberKey(recordId, number);
  if (quickEditClickTimers.has(key)) window.clearTimeout(quickEditClickTimers.get(key));
  quickEditClickTimers.delete(key);
  quickEditClickStarts.delete(key);
  quickEditClickListKinds.delete(key);
  quickEditClickPreviewStatuses.delete(key);

  const currentStatus = VALID_RECORD_STATUSES.includes(target.status[number]) ? target.status[number] : "×";
  const nextStatus = currentStatus === "欠"
    ? (VALID_SUBMISSION_STATUSES.includes(target.absencePreviousStatuses?.[number]) ? target.absencePreviousStatuses[number] : "×")
    : "欠";
  const nextAbsencePreviousStatuses = { ...(target.absencePreviousStatuses || {}) };
  if (currentStatus === "欠") delete nextAbsencePreviousStatuses[number];
  else nextAbsencePreviousStatuses[number] = VALID_SUBMISSION_STATUSES.includes(currentStatus) ? currentStatus : "×";

  const now = new Date().toISOString();
  const nextRecords = records.map((record) => record.id === recordId
    ? {
        ...record,
        status: { ...record.status, [number]: nextStatus },
        absencePreviousStatuses: nextAbsencePreviousStatuses,
        updatedAt: now
      }
    : record);
  if (!persistRecords(nextRecords)) return;
  records = nextRecords;
  recordCardHeightCache.clear();
  quickEditTemporaryVisible.add(key);
  updateRenderedRecordCard(recordId);
}

function updateRenderedRecordCard(recordId) {
  const record = records.find((item) => item.id === recordId);
  if (!record) return;
  document.querySelectorAll(".saved-record-item[data-record-id]").forEach((item) => {
    if (item.dataset.recordId !== recordId) return;
    const counts = getRecordStatusCounts(record);
    const meta = item.querySelector(".saved-record-meta");
    if (meta) meta.textContent = `○ ${counts["○"]}　△ ${counts["△"]}　× ${counts["×"]}　欠 ${counts["欠"]}`;
    const oldPanel = item.querySelector(".saved-record-quick-edit");
    if (oldPanel) oldPanel.replaceWith(createQuickEditPanel(record, item.dataset.listKind || "recent"));
  });
  requestAnimationFrame(fitRecentRecordListToAvailableHeight);
}

function applyQuickEditNumberButtonStatus(button, status, number) {
  if (!button) return;
  button.classList.remove("status-○", "status-△", "status-×", "status-欠");
  button.classList.add(statusClass(status));
  button.setAttribute("aria-label", `${number}番、${statusLabel(status)}。シングルクリックで黄色と灰色、ダブルクリックで緑色と灰色、長押しで欠席と元の状態を切り替え`);
  button.setAttribute("aria-pressed", String(status !== "×"));
  button.title = `${number}番：シングルクリックで黄色⇔灰色、ダブルクリックで緑⇔灰、長押しで欠席⇔元の状態`;
}

function handleQuickEditNumberClick(event, recordId, number, listKind = "recent") {
  const targetRecord = records.find((item) => item.id === recordId);
  if (!targetRecord || !isStudentEligibleForRecord(targetRecord, number)) return;
  // 同じ記録・出席番号なら、どの一覧から操作してもクリック判定とプレビューを共有します。
  const key = getQuickEditRecordNumberKey(recordId, number);
  const clickCount = event.detail;
  const record = records.find((item) => item.id === recordId);
  if (!record || record.status[number] === "欠") return;

  // 同じ番号を最近の記録とピン留めの両方から続けて押した場合も、1回のダブル操作として扱います。
  if (clickCount >= 2 || quickEditClickTimers.has(key)) {
    window.clearTimeout(quickEditClickTimers.get(key));
    quickEditClickTimers.delete(key);
    const startingStatus = quickEditClickStarts.get(key)
      || quickEditClickPreviewStatuses.get(key)
      || record.status[number]
      || "×";
    quickEditClickStarts.delete(key);
    quickEditClickListKinds.delete(key);
    quickEditClickPreviewStatuses.delete(key);
    const nextStatus = startingStatus === "△" ? "×" : (startingStatus === "○" ? "×" : "△");
    applyQuickEditNumberButtonStatus(event.currentTarget, nextStatus, number);
    updateRenderedQuickEditButtons(recordId, number, nextStatus);
    commitQuickEditStatus(recordId, number, nextStatus, listKind);
    return;
  }

  const startingStatus = quickEditClickStarts.has(key)
    ? quickEditClickStarts.get(key)
    : (record.status[number] || "×");
  quickEditClickStarts.set(key, startingStatus);
  quickEditClickListKinds.set(key, listKind);

  // 見た目はクリック直後にすべての一覧へ反映し、保存確定だけをダブルクリック判定後に行います。
  const previewStatus = startingStatus === "○" ? "×" : "○";
  quickEditClickPreviewStatuses.set(key, previewStatus);
  updateRenderedQuickEditButtons(recordId, number, previewStatus);

  const timer = window.setTimeout(() => {
    quickEditClickTimers.delete(key);
    quickEditClickStarts.delete(key);
    quickEditClickListKinds.delete(key);
    quickEditClickPreviewStatuses.delete(key);
    // 一時表示は同じ記録のすべての一覧で共有します。
    commitQuickEditStatus(recordId, number, previewStatus, listKind);
  }, 450);
  quickEditClickTimers.set(key, timer);
}

function updateRenderedQuickEditButtons(recordId, number, status) {
  document.querySelectorAll(".quick-edit-number[data-record-id][data-student-number]").forEach((button) => {
    if (button.dataset.recordId !== String(recordId)) return;
    if (Number(button.dataset.studentNumber) !== Number(number)) return;
    applyQuickEditNumberButtonStatus(button, status, number);
  });
}

function createQuickEditPanel(record, listKind = "recent") {
  const panel = document.createElement("div");
  panel.className = "saved-record-quick-edit";

  const pendingNumbers = [];
  const displayMode = getQuickEditMode(listKind);
  for (let number = 1; number <= record.classSize; number += 1) {
    // 在籍期間外の番号は、最近の記録・ピン留め・一覧／検索のクイック編集には表示しません。
    if (!isStudentEligibleForRecord(record, number)) continue;

    const sharedKey = getQuickEditRecordNumberKey(record.id, number);
    const status = quickEditClickPreviewStatuses.get(sharedKey) || record.status[number] || "×";
    const temporarilyVisible = quickEditTemporaryVisible.has(sharedKey) || quickEditClickPreviewStatuses.has(sharedKey);

    // 欠席に変更した番号は専用の「欠」行へ移さず、変更直後だけ元の「未」欄に残します。
    // 一時表示は最近の記録・ピン留め・一覧／検索で共有され、画面移動時に解除されます。
    if (status === "欠") {
      if (temporarilyVisible) pendingNumbers.push({ number, status });
    } else if (status === "×" || (displayMode === "both" && status === "△") || temporarilyVisible) {
      pendingNumbers.push({ number, status });
    }
  }

  const appendNumberRow = ({ label, numbersToShow, rowClass = "" }) => {
    const row = document.createElement("div");
    row.className = `quick-edit-number-row${rowClass ? ` ${rowClass}` : ""}`;
    const heading = document.createElement("span");
    heading.className = `quick-edit-caption${rowClass === "is-transfer-row" ? " is-transfer-caption" : ""}`;
    heading.textContent = label;
    row.appendChild(heading);

    if (!numbersToShow.length) {
      const empty = document.createElement("span");
      empty.className = "quick-edit-empty";
      empty.textContent = "なし";
      row.appendChild(empty);
      panel.appendChild(row);
      return;
    }

    const numbers = document.createElement("div");
    numbers.className = "quick-edit-number-grid";
    numbersToShow.forEach(({ number, status }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `number-button quick-edit-number ${statusClass(status)}`;
      button.textContent = String(number);
      button.dataset.recordId = String(record.id);
      button.dataset.studentNumber = String(number);
      applyQuickEditNumberButtonStatus(button, status, number);
      bindAbsenceLongPress(button, () => toggleQuickEditAbsence(record.id, number));
      button.addEventListener("click", (event) => handleQuickEditNumberClick(event, record.id, number, listKind));
      numbers.appendChild(button);
    });
    row.appendChild(numbers);
    panel.appendChild(row);
  };

  appendNumberRow({ label: "未", numbersToShow: pendingNumbers });
  return panel;
}

function fitRecentRecordListToAvailableHeight() {
  if (!recentList || homeScreen.classList.contains("hidden")) return;
  const items = Array.from(recentList.querySelectorAll(":scope > .saved-record-item"));
  // 最近の記録は最大10件をDOMに残し、枠からはみ出す分はリスト内スクロールで確認します。
  // 件数を画面高さに合わせて隠す処理は行いません。
  items.forEach((item) => { item.hidden = false; });

  const prefix = selectedCalendarDate ? "この日の記録" : "最近の記録";
  const limitText = selectedCalendarDate ? "すべて表示" : "最大10件";
  recentSubtitle.textContent = `${prefix}：${items.length}件（${limitText}）｜シングル：黄⇔灰／ダブル：緑⇔灰／長押し（欠席）：濃灰⇔灰`;
}

function hideTagsThatDoNotFit(container) {
  if (!container) return;
  // リサイズ時は、前回高さ不足で隠したカードも一時的に表示して幅を測り直します。
  if (container === recentList) {
    container.querySelectorAll(":scope > .saved-record-item").forEach((item) => { item.hidden = false; });
  }
  requestAnimationFrame(() => {
    const tags = Array.from(container.querySelectorAll(".saved-record-tags"));
    // 画面幅が広がったときに再表示できるよう、測定前に一度表示状態へ戻します。
    tags.forEach((tag) => tag.classList.remove("is-overflowed"));
    tags.forEach((tag) => {
      const doesNotFit = tag.scrollWidth > tag.clientWidth + 1;
      tag.classList.toggle("is-overflowed", doesNotFit);
    });
    if (container === recentList) fitRecentRecordListToAvailableHeight();
  });
}

function createSavedRecordElement(record, listKind = "recent") {
  const item = document.createElement("article");
  item.className = `saved-record-item${record.cardColor ? " has-record-card-color" : ""}`;
  item.dataset.recordId = record.id;
  item.dataset.listKind = listKind;
  if (record.cardColor) item.style.setProperty("--saved-record-card-bg", record.cardColor);

  const content = document.createElement("button");
  content.type = "button";
  content.className = "saved-record-content saved-record-open";
  content.setAttribute("aria-label", `${record.title}を開いて編集`);
  content.addEventListener("click", () => openSavedRecord(record.id, listKind === "all" ? "records" : "home"));

  const summaryLine = document.createElement("span");
  summaryLine.className = "saved-record-summary-line";
  const title = document.createElement("span");
  title.className = "saved-record-title";
  const dateLabel = document.createElement("span");
  dateLabel.className = "saved-record-date-label";
  const [, recordMonth, recordDay] = record.date.split("-").map(Number);
  dateLabel.textContent = listKind === "all"
    ? formatDateTitlePrefix(record.date)
    : `【${recordMonth}/${recordDay}】`;
  const titleName = document.createElement("span");
  titleName.className = "saved-record-name";
  titleName.textContent = record.title;
  title.append(dateLabel, titleName);

  const counts = getRecordStatusCounts(record);
  const meta = document.createElement("span");
  meta.className = "saved-record-meta";
  meta.textContent = `○${counts["○"]} △${counts["△"]} ×${counts["×"]} 欠${counts["欠"]}`;
  summaryLine.append(title, meta);
  if (record.tags.length) {
    const tags = document.createElement("span");
    tags.className = "saved-record-tags";
    tags.textContent = `#${record.tags.join("・")}`;
    tags.title = `タグ：${record.tags.join("・")}`;
    summaryLine.appendChild(tags);
  }
  content.appendChild(summaryLine);

  const actions = document.createElement("div");
  actions.className = "saved-record-actions";
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = `saved-record-pin${record.pinnedAt ? " is-pinned" : ""}`;
  pin.textContent = record.pinnedAt ? "📌" : "ピン";
  pin.title = record.pinnedAt ? "ピン留めを解除" : "ピン留めする";
  pin.setAttribute("aria-label", `${record.title}を${record.pinnedAt ? "ピン留め解除" : "ピン留め"}`);
  pin.setAttribute("aria-pressed", String(Boolean(record.pinnedAt)));
  pin.addEventListener("click", () => togglePinRecord(record.id));

  if (listKind === "all") {
    const duplicate = document.createElement("button");
    duplicate.type = "button";
    duplicate.className = "saved-record-duplicate";
    duplicate.textContent = "複製";
    duplicate.setAttribute("aria-label", `${record.title}を複製`);
    duplicate.addEventListener("click", () => duplicateRecordById(record.id));
    actions.appendChild(duplicate);
  }

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "saved-record-delete";
  remove.textContent = "削除";
  remove.setAttribute("aria-label", `${record.title}を削除`);
  remove.addEventListener("click", () => deleteRecordById(record.id));
  actions.append(pin, remove);
  item.append(content, actions, createQuickEditPanel(record, listKind));
  return item;
}

function renderRecentRecords(items, emptyMessage, listKind = "recent", targetContainer = null, measureOnly = false) {
  const container = targetContainer || (listKind === "pinned"
    ? document.getElementById("pinnedList")
    : (listKind === "all" ? allRecordsList : recentList));
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = `empty-state ${listKind === "pinned" ? "compact-empty" : "compact-empty"}`;
    const icon = document.createElement("span");
    icon.className = "empty-icon";
    icon.textContent = listKind === "pinned" ? "📌" : "🗂";
    const heading = document.createElement("strong");
    heading.textContent = emptyMessage;
    const detail = document.createElement("span");
    detail.textContent = listKind === "pinned"
      ? "記録カードのピンを押すと、ここに登録できます。"
      : (records.length && listKind === "all"
        ? "検索条件を変更して、もう一度お試しください。"
        : "記録を作成すると、ここに表示されます。");
    empty.append(icon, heading, detail);
    container.appendChild(empty);
    if (!measureOnly && listKind === "recent") requestAnimationFrame(fitRecentRecordListToAvailableHeight);
    return;
  }

  for (const record of items) container.appendChild(createSavedRecordElement(record, listKind));
  if (!measureOnly) {
    hideTagsThatDoNotFit(container);
    if (listKind === "recent") requestAnimationFrame(fitRecentRecordListToAvailableHeight);
  }
}

function openRecordsScreen() {
  if (!homeScreen.classList.contains("hidden")) {
    selectedSearchTags.clear();
    recordSearchTitle.value = "";
    recordSearchDate.value = "";
    recordSearchNumber.value = "";
    recordSearchStatus.value = "any";
    recordSearchStatus.disabled = true;
    recordSortSelect.value = "newest";
    recordsCurrentPage = 1;
    tagSearchMode = "or";
    updateTagSearchModeUi();
    showScreen("records");
  }
}

function renderRecordTagSearchChoices() {
  recordTagSearchChoices.replaceChildren();
  // 設定から削除されたタグも過去の記録には残るため、検索候補には履歴上のタグも含めます。
  const searchableTags = [...new Set([
    ...tagNames,
    ...records.flatMap((record) => record.tags)
  ])];
  if (!searchableTags.length) {
    const note = document.createElement("span");
    note.className = "muted-note";
    note.textContent = "設定画面でタグを登録できます。";
    recordTagSearchChoices.appendChild(note);
    return;
  }

  for (const tag of searchableTags) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `records-tag-chip${selectedSearchTags.has(tag) ? " is-selected" : ""}`;
    button.textContent = tag;
    button.setAttribute("aria-pressed", String(selectedSearchTags.has(tag)));
    button.addEventListener("click", () => {
      if (selectedSearchTags.has(tag)) selectedSearchTags.delete(tag);
      else selectedSearchTags.add(tag);
      renderRecordTagSearchChoices();
      renderAllRecords(true);
    });
    recordTagSearchChoices.appendChild(button);
  }
}

function getFilteredRecords() {
  const query = recordSearchTitle.value.trim().toLocaleLowerCase("ja-JP");
  const dateKey = recordSearchDate.value;
  const selectedTagsArray = [...selectedSearchTags];
  const numberText = recordSearchNumber.value.trim();
  const studentNumber = numberText === "" ? null : Number(numberText);
  const studentStatus = recordSearchStatus.value;

  if (studentNumber !== null && (!Number.isInteger(studentNumber) || studentNumber < MIN_CLASS_SIZE || studentNumber > MAX_CLASS_SIZE)) {
    return [];
  }

  const result = records.filter((record) => {
    if (query && !record.title.toLocaleLowerCase("ja-JP").includes(query)) return false;
    if (dateKey && record.date !== dateKey) return false;

    if (studentNumber !== null) {
      // 当時の学級人数に存在しない番号、または在籍期間外の番号は検索対象外です。
      if (studentNumber > record.classSize || !isStudentEligibleForRecord(record, studentNumber)) return false;
      const status = record.status[studentNumber] || "×";
      if (studentStatus !== "any" && status !== studentStatus) return false;
    }

    if (selectedTagsArray.length) {
      const matchesTags = tagSearchMode === "and"
        ? selectedTagsArray.every((tag) => record.tags.includes(tag))
        : selectedTagsArray.some((tag) => record.tags.includes(tag));
      if (!matchesTags) return false;
    }
    return true;
  });

  const sortMode = recordSortSelect.value;
  result.sort((a, b) => {
    if (sortMode === "oldest") return a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt);
    if (sortMode === "title") return a.title.localeCompare(b.title, "ja") || b.date.localeCompare(a.date);
    return b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt);
  });
  return result;
}

function updateStudentStatusFilterEnabled() {
  const hasNumber = recordSearchNumber.value.trim() !== "";
  recordSearchStatus.disabled = !hasNumber;
  if (!hasNumber) recordSearchStatus.value = "any";
}

function updateTagSearchModeUi() {
  tagMatchOrButton.classList.toggle("is-active", tagSearchMode === "or");
  tagMatchAndButton.classList.toggle("is-active", tagSearchMode === "and");
  tagMatchOrButton.setAttribute("aria-pressed", String(tagSearchMode === "or"));
  tagMatchAndButton.setAttribute("aria-pressed", String(tagSearchMode === "and"));
  recordTagMatchDescription.textContent = tagSearchMode === "and"
    ? "AND検索：選択したすべてのタグを含む記録"
    : "OR検索：選択したタグのいずれかを含む記録";
}

function setTagSearchMode(mode) {
  tagSearchMode = mode === "and" ? "and" : "or";
  updateTagSearchModeUi();
  renderAllRecords(true);
}

function buildRecordPageRanges(heights, availableHeight, rowGap = 7) {
  if (!Array.isArray(heights) || heights.length === 0) return [];
  // ピクセル丸めで白い枠から1pxはみ出すことを避けるため、2pxの安全余白を確保します。
  const capacity = Math.max(1, (Number(availableHeight) || 1) - 2);
  const gap = Math.max(0, Number(rowGap) || 0);
  const ranges = [];
  let pageStart = 0;
  let usedHeight = 0;

  heights.forEach((rawHeight, index) => {
    const cardHeight = Math.max(1, Number(rawHeight) || 1);
    const extraGap = index > pageStart ? gap : 0;
    if (index > pageStart && usedHeight + extraGap + cardHeight > capacity) {
      ranges.push({ start: pageStart, end: index });
      pageStart = index;
      usedHeight = cardHeight;
    } else {
      usedHeight += extraGap + cardHeight;
    }
  });
  ranges.push({ start: pageStart, end: heights.length });
  return ranges;
}

function measureFilteredRecordPageRanges(filtered) {
  if (!filtered.length) return [];

  const listRect = allRecordsList.getBoundingClientRect();
  const width = allRecordsList.clientWidth || recordsScreen.clientWidth || listRect.width || 760;
  const availableHeight = allRecordsList.clientHeight || Math.floor(window.innerHeight * 0.45) || 320;
  recordMeasurementAvailableHeight = availableHeight;
  const computedListStyle = window.getComputedStyle(allRecordsList);
  const rowGap = Number.parseFloat(computedListStyle.rowGap || computedListStyle.gap) || 7;

  if (Math.abs(width - recordMeasurementWidth) > 1) {
    recordCardHeightCache.clear();
    recordMeasurementWidth = width;
  }

  const measurementContainer = document.createElement("div");
  measurementContainer.className = "all-records-list records-measurement-list";
  Object.assign(measurementContainer.style, {
    position: "fixed",
    left: "-12000px",
    top: "0",
    width: `${width}px`,
    height: "auto",
    maxHeight: "none",
    minHeight: "0",
    flex: "none",
    overflow: "visible",
    display: "flex",
    flexDirection: "column",
    gap: `${rowGap}px`,
    visibility: "hidden",
    pointerEvents: "none",
    zIndex: "-1"
  });
  document.body.appendChild(measurementContainer);

  const heights = [];
  try {
    for (const record of filtered) {
      // updatedAtはクイック編集のたびに変わるため、提出状況や表示モードが変わったカードは再計測します。
      const temporarySignature = [...quickEditTemporaryVisible].filter((key) => key.startsWith(`${record.id}|`)).sort().join(",");
      const previewSignature = [...quickEditClickPreviewStatuses.keys()].filter((key) => key.startsWith(`${record.id}|`)).sort().join(",");
      const cacheKey = `${record.id}|${record.updatedAt}|${record.classSize}|${getQuickEditMode("all")}|${temporarySignature}|${previewSignature}`;
      let height = recordCardHeightCache.get(cacheKey);
      if (!height) {
        renderRecentRecords([record], "", "all", measurementContainer, true);
        const measuredItem = measurementContainer.firstElementChild;
        height = measuredItem ? Math.ceil(measuredItem.getBoundingClientRect().height) : 1;
        recordCardHeightCache.set(cacheKey, height);
        if (recordCardHeightCache.size > 5000) recordCardHeightCache.clear();
      }
      heights.push(height);
    }
  } finally {
    measurementContainer.remove();
  }

  return buildRecordPageRanges(heights, availableHeight, rowGap);
}

function renderRecordPagination(pageCount) {
  if (!recordPagination) return;
  recordPagination.replaceChildren();
  if (pageCount <= 1) return;

  const addPageButton = (page, label = String(page), isCurrent = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `records-page-button${isCurrent ? " is-current" : ""}`;
    button.textContent = label;
    button.disabled = isCurrent;
    button.setAttribute("aria-label", `${page}ページ目`);
    if (isCurrent) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      if (page === recordsCurrentPage) return;
      recordsCurrentPage = page;
      renderAllRecords();
      allRecordsList.scrollTop = 0;
    });
    recordPagination.appendChild(button);
  };
  const addEllipsis = () => {
    const span = document.createElement("span");
    span.className = "records-page-ellipsis";
    span.textContent = "…";
    span.setAttribute("aria-hidden", "true");
    recordPagination.appendChild(span);
  };

  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "records-page-button records-page-arrow";
  previous.textContent = "‹";
  previous.disabled = recordsCurrentPage <= 1;
  previous.setAttribute("aria-label", "前のページ");
  previous.addEventListener("click", () => {
    if (recordsCurrentPage <= 1) return;
    recordsCurrentPage -= 1;
    renderAllRecords();
    allRecordsList.scrollTop = 0;
  });
  recordPagination.appendChild(previous);

  // ページ数が少ない間は全番号を表示。多い場合は先頭・末尾と現在ページ付近を表示します。
  if (pageCount <= 7) {
    for (let page = 1; page <= pageCount; page += 1) {
      addPageButton(page, String(page), page === recordsCurrentPage);
    }
  } else if (recordsCurrentPage <= 4) {
    for (let page = 1; page <= 5; page += 1) {
      addPageButton(page, String(page), page === recordsCurrentPage);
    }
    addEllipsis();
    addPageButton(pageCount);
  } else if (recordsCurrentPage >= pageCount - 3) {
    addPageButton(1);
    addEllipsis();
    for (let page = pageCount - 4; page <= pageCount; page += 1) {
      addPageButton(page, String(page), page === recordsCurrentPage);
    }
  } else {
    addPageButton(1);
    addEllipsis();
    for (let page = recordsCurrentPage - 1; page <= recordsCurrentPage + 1; page += 1) {
      addPageButton(page, String(page), page === recordsCurrentPage);
    }
    addEllipsis();
    addPageButton(pageCount);
  }

  const next = document.createElement("button");
  next.type = "button";
  next.className = "records-page-button records-page-arrow";
  next.textContent = "›";
  next.disabled = recordsCurrentPage >= pageCount;
  next.setAttribute("aria-label", "次のページ");
  next.addEventListener("click", () => {
    if (recordsCurrentPage >= pageCount) return;
    recordsCurrentPage += 1;
    renderAllRecords();
    allRecordsList.scrollTop = 0;
  });
  recordPagination.appendChild(next);
}

function renderAllRecords(resetPage = false) {
  if (!allRecordsList) return;
  const freshlyFiltered = getFilteredRecords();
  const previousPage = recordsCurrentPage;
  if (resetPage) recordsCurrentPage = 1;

  // 一覧内でクイック編集やページ移動をしても並び順は維持し、検索画面へ戻ったときにだけ最新順へ更新します。
  const filteredById = new Map(freshlyFiltered.map((record) => [record.id, record]));
  if (resetPage || !Array.isArray(recordsSearchDisplayOrderIds)) {
    recordsSearchDisplayOrderIds = freshlyFiltered.map((record) => record.id);
  } else {
    const nextOrder = recordsSearchDisplayOrderIds.filter((id) => filteredById.has(id));
    const included = new Set(nextOrder);
    freshlyFiltered.forEach((record) => {
      if (!included.has(record.id)) nextOrder.push(record.id);
    });
    recordsSearchDisplayOrderIds = nextOrder;
  }
  const filtered = recordsSearchDisplayOrderIds.map((id) => filteredById.get(id)).filter(Boolean);

  // 実際のカード高を1件ずつ測り、白い一覧枠に収まる区切りを作ります。
  recordsPageRanges = measureFilteredRecordPageRanges(filtered);
  let pageCount = Math.max(1, recordsPageRanges.length);
  recordsCurrentPage = Math.min(Math.max(1, recordsCurrentPage), pageCount);
  renderRecordPagination(pageCount);

  // ページ番号が見出しに加わることで白枠内の高さが変わる画面幅では、実際の高さでもう一度調整します。
  for (let pass = 0; pass < 2; pass += 1) {
    const actualHeight = allRecordsList.clientHeight;
    if (!actualHeight || Math.abs(actualHeight - recordMeasurementAvailableHeight) <= 1) break;
    recordsPageRanges = measureFilteredRecordPageRanges(filtered);
    pageCount = Math.max(1, recordsPageRanges.length);
    recordsCurrentPage = Math.min(Math.max(1, recordsCurrentPage), pageCount);
    renderRecordPagination(pageCount);
  }

  if (resetPage || recordsCurrentPage !== previousPage) allRecordsList.scrollTop = 0;
  allRecordsTotal.textContent = `${records.length}件`;
  recordSearchResultCount.textContent = `${filtered.length}件`;

  const pageRange = recordsPageRanges[recordsCurrentPage - 1] || { start: 0, end: 0 };
  const startIndex = pageRange.start;
  const endIndex = pageRange.end;
  const pageRecords = filtered.slice(startIndex, endIndex);
  const numberText = recordSearchNumber.value.trim();
  const activeFilters = [
    recordSearchTitle.value.trim() ? "タイトル" : "",
    recordSearchDate.value ? "日付" : "",
    numberText ? `${numberText}番` : "",
    numberText && recordSearchStatus.value !== "any" ? ({ "×": "未提出", "○": "期限内", "△": "期限後", "欠": "欠席" }[recordSearchStatus.value] || "提出状況") : "",
    selectedSearchTags.size ? `タグ${selectedSearchTags.size}件（${tagSearchMode.toUpperCase()}）` : ""
  ].filter(Boolean);
  const invalidNumber = numberText && (!Number.isInteger(Number(numberText)) || Number(numberText) < MIN_CLASS_SIZE || Number(numberText) > MAX_CLASS_SIZE);
  recordSearchSummary.textContent = invalidNumber
    ? "出席番号は1〜45の整数で指定してください。"
    : (activeFilters.length
      ? `${activeFilters.join("・")}で絞り込み中。タイトルを押すと編集できます。`
      : "タイトル・日付・出席番号・タグで検索できます。タイトルを押すと編集できます。");
  if (!invalidNumber && filtered.length) {
    recordSearchSummary.textContent += `　${startIndex + 1}〜${endIndex}件目／全${filtered.length}件（枠に合わせて表示）`;
  }
  renderRecentRecords(pageRecords, records.length ? "条件に一致する記録はありません" : "保存した記録はまだありません", "all");
}

function clearRecordSearch() {
  recordSearchTitle.value = "";
  recordSearchDate.value = "";
  recordSearchNumber.value = "";
  recordSearchStatus.value = "any";
  updateStudentStatusFilterEnabled();
  recordSortSelect.value = "newest";
  selectedSearchTags.clear();
  tagSearchMode = "or";
  updateTagSearchModeUi();
  renderRecordTagSearchChoices();
  renderAllRecords(true);
}

function duplicateRecordById(id) {
  const source = records.find((record) => record.id === id);
  if (!source) { showToast("複製する記録が見つかりませんでした。"); return; }
  if (isListening || isStarting || isStopping) {
    showToast("音声入力を停止してから複製してください。");
    return;
  }

  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  currentRecordId = null;
  lastSavedCurrentFingerprint = "";
  currentCheckTouched = true;
  checkReturnScreen = "records";
  classSize = defaultClassSize;
  statuses = Array(classSize + 1).fill("×");
  absencePreviousStatuses = Array(classSize + 1).fill("");
  clickStartStatuses.clear();
  selectedTags = source.tags.filter((tag) => tagNames.includes(tag));
  setCheckEditorDetailsExpanded(true);
  recordTitleInput.value = source.title;
  renderRecordCardColorSelect(source.cardColor || "");
  setRecordDate(getTodayDateKey());
  renderButtons();
  renderTitleTemplateButtons();
  renderRecordTagChoices();
  setVoiceUi(false);
  setVoiceStatus("複製した記録です。提出状況は全員未提出から始めます。");
  setVoiceRecognition("認識結果：まだありません");
  closeRecordDatePicker();
  if (autoSaveNote) autoSaveNote.textContent = "複製した記録を自動保存しています…";
  showScreen("check");
  scheduleCurrentCheckAutoSave();
  showToast(`「${source.title}」を複製しました。提出状況は全員×です。`);
}

function formatDateTitlePrefix(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (![year, month, day].every(Number.isInteger)) return "";
  // YYYY-MM-DDをローカル日付として扱い、UTC変換による曜日ずれを防ぎます。
  const localDate = new Date(year, month - 1, day);
  if (localDate.getFullYear() !== year || localDate.getMonth() !== month - 1 || localDate.getDate() !== day) return "";
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][localDate.getDay()];
  return `【${year}年${month}月${day}日(${weekday})】`;
}

function togglePinRecord(id) {
  const target = records.find((record) => record.id === id);
  if (!target) return;
  const nowPinned = !target.pinnedAt;
  const nextRecords = records.map((record) => record.id === id
    ? { ...record, pinnedAt: nowPinned ? new Date().toISOString() : null }
    : record);
  if (!persistRecords(nextRecords)) return;
  records = nextRecords;
  updateHomeRecordViews();
  if (!recordsScreen.classList.contains("hidden")) renderAllRecords();
  showToast(nowPinned ? `「${target.title}」をピン留めしました。` : `「${target.title}」のピン留めを解除しました。`);
}

function openSavedRecord(id, returnTo = "home") {
  const record = records.find((item) => item.id === id);
  if (!record) {
    showToast("記録が見つかりませんでした。");
    updateHomeRecordViews();
    return;
  }
  if (isListening || isStarting || isStopping) {
    showToast("音声入力を停止してから記録を開いてください。");
    return;
  }
  currentRecordId = record.id;
  checkReturnScreen = returnTo;
  classSize = record.classSize;
  statuses = Array(classSize + 1).fill("×");
  absencePreviousStatuses = Array(classSize + 1).fill("");
  for (let number = 1; number <= classSize; number += 1) {
    statuses[number] = VALID_RECORD_STATUSES.includes(record.status[number]) ? record.status[number] : "×";
    if (statuses[number] === "欠") {
      absencePreviousStatuses[number] = VALID_SUBMISSION_STATUSES.includes(record.absencePreviousStatuses?.[number])
        ? record.absencePreviousStatuses[number]
        : "×";
    }
  }
  selectedTags = [...record.tags];
  setCheckEditorDetailsExpanded(false);
  recordTitleInput.value = record.title;
  renderRecordCardColorSelect(record.cardColor || "");
  setRecordDate(record.date);
  currentCheckTouched = false;
  lastSavedCurrentFingerprint = recordFingerprint(record);
  clickStartStatuses.clear();
  renderButtons();
  renderTitleTemplateButtons();
  renderRecordTagChoices();
  setVoiceUi(false);
  setVoiceStatus("保存済みの記録を開いています。変更すると自動保存されます。");
  setVoiceRecognition("認識結果：まだありません");
  closeRecordDatePicker();
  if (autoSaveNote) autoSaveNote.textContent = "保存済みの記録です。変更すると自動保存されます。";
  showScreen("check");
}

function updateSoundControls() {
  const enabled = soundEnabledInput.checked;
  soundVolumeInput.disabled = !enabled;
  previewSoundButton.disabled = !enabled || Number(soundVolumeInput.value) <= 0;
  soundVolumeValue.textContent = `${soundVolumeInput.value}%`;
}

// ---------- 認識のお知らせ音（Web Audio APIで生成） ----------

function unlockSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return Promise.resolve(false);

  try {
    if (!soundContext) soundContext = new AudioContextClass();
    if (soundContext.state === "suspended") {
      return soundContext.resume()
        .then(() => soundContext.state === "running")
        .catch((error) => {
          console.warn("お知らせ音を有効にできませんでした。", error);
          return false;
        });
    }
    return Promise.resolve(soundContext.state === "running");
  } catch (error) {
    console.warn("お知らせ音を準備できませんでした。", error);
    return Promise.resolve(false);
  }
}

function playFeedbackSound(type, enabled = soundEnabled, volume = soundVolume) {
  if (!enabled || volume <= 0) return;

  if (!soundContext || soundContext.state !== "running") {
    void unlockSound().then((ready) => {
      if (ready) playFeedbackSound(type, enabled, volume);
    });
    return;
  }

  try {
    const now = soundContext.currentTime;
    const oscillator = soundContext.createOscillator();
    const gain = soundContext.createGain();
    const isSuccess = type === "success";
    const duration = isSuccess ? 0.095 : 0.13;
    const peakVolume = (Math.min(100, Math.max(0, volume)) / 100) * 0.13;

    oscillator.type = isSuccess ? "sine" : "triangle";
    oscillator.frequency.setValueAtTime(isSuccess ? 880 : 330, now);
    if (!isSuccess) oscillator.frequency.exponentialRampToValueAtTime(220, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakVolume), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(soundContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.015);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      gain.disconnect();
    }, { once: true });
  } catch (error) {
    console.warn("お知らせ音を再生できませんでした。", error);
  }
}

// 色が変わった人数分、成功音を少し間隔を空けて鳴らします。
function playSuccessSounds(count) {
  const soundCount = Math.max(0, Math.min(MAX_CLASS_SIZE, Number(count) || 0));
  if (!soundEnabled || soundVolume <= 0 || soundCount === 0) return;

  const enabled = soundEnabled;
  const volume = soundVolume;
  const interval = 150;
  for (let i = 0; i < soundCount; i += 1) {
    window.setTimeout(() => playFeedbackSound("success", enabled, volume), i * interval);
  }
}

function renderButtons() {
  numberGrid.replaceChildren();
  numberGrid.style.setProperty("--grid-rows", String(Math.ceil(classSize / 5)));
  const currentDate = recordDateInput.dataset.dateKey || getTodayDateKey();

  for (let number = 1; number <= classSize; number += 1) {
    const button = document.createElement("button");
    const isTransferred = !isStudentEnrolledOnDate(number, currentDate);
    button.type = "button";
    button.className = `number-button ${statusClass(statuses[number])}${isTransferred ? " is-transferred" : ""}`;
    button.textContent = String(number);
    button.dataset.number = String(number);
    button.disabled = isTransferred;
    const unavailableReason = isTransferred ? getEnrollmentStatusDescription(number, currentDate) : "";
    button.setAttribute("aria-label", isTransferred
      ? `${number}番、在籍期間外です。操作できません。${unavailableReason}`
      : `${number}番、${statusLabel(statuses[number])}`);
    button.setAttribute("aria-pressed", String(statuses[number] !== "×"));
    button.title = statuses[number] === "欠" ? `${number}番：欠席（長押しで元の状態に戻す）` : `${number}番：長押しで欠席に変更`;
    if (!isTransferred) {
      bindAbsenceLongPress(button, () => toggleCurrentAbsence(number, button));
      button.addEventListener("click", (event) => handleNumberClick(event, number, button));
    } else button.title = `${number}番：在籍期間外（${unavailableReason}）`;
    numberGrid.appendChild(button);
  }
  updateSummary();
}

function statusClass(status) {
  if (status === "○") return "status-○";
  if (status === "△") return "status-△";
  if (status === "欠") return "status-欠";
  return "status-×";
}

function statusLabel(status) {
  if (status === "○") return "提出済み";
  if (status === "△") return "期限後提出・その他";
  if (status === "欠") return "欠席";
  return "未提出";
}

function bindAbsenceLongPress(button, callback) {
  if (!button || button.dataset.absenceLongPressBound === "true") return;
  button.dataset.absenceLongPressBound = "true";

  const cancelPointer = (event) => {
    const state = longPressStates.get(button);
    if (!state) return;
    window.clearTimeout(state.timer);
    longPressStates.delete(button);
    if (state.triggered) {
      longPressSuppressClickUntil.set(button, Date.now() + 800);
      if (event?.cancelable) event.preventDefault();
    }
  };

  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    // 前回の長押しでclickが発生しなかった場合も、次の通常タップは妨げない。
    longPressSuppressClickUntil.delete(button);
    const previous = longPressStates.get(button);
    if (previous) window.clearTimeout(previous.timer);
    const state = { triggered: false, timer: null };
    state.timer = window.setTimeout(() => {
      state.triggered = true;
      callback();
    }, ABSENCE_LONG_PRESS_MS);
    longPressStates.set(button, state);
  });
  button.addEventListener("pointerup", cancelPointer);
  button.addEventListener("pointercancel", cancelPointer);
  button.addEventListener("pointerleave", cancelPointer);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  // 長押し直後にブラウザがclickを発生させても、通常の色変更として扱わない。
  button.addEventListener("click", (event) => {
    const until = longPressSuppressClickUntil.get(button);
    if (!until) return;
    longPressSuppressClickUntil.delete(button);
    if (Date.now() <= until) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

function toggleCurrentAbsence(number, button) {
  if (!isStudentEnrolledOnDate(number, recordDateInput.dataset.dateKey || getTodayDateKey())) return;
  if (statuses[number] === "欠") {
    statuses[number] = VALID_SUBMISSION_STATUSES.includes(absencePreviousStatuses[number])
      ? absencePreviousStatuses[number]
      : "×";
    absencePreviousStatuses[number] = "";
  } else {
    absencePreviousStatuses[number] = VALID_SUBMISSION_STATUSES.includes(statuses[number]) ? statuses[number] : "×";
    statuses[number] = "欠";
  }
  clickStartStatuses.delete(number);
  updateButton(button, number);
  updateSummary();
  scheduleCurrentCheckAutoSave();
}

function handleNumberClick(event, number, button) {
  if (!isStudentEnrolledOnDate(number, recordDateInput.dataset.dateKey || getTodayDateKey())) return;
  if (statuses[number] === "欠") return;
  // シングルクリック：灰色⇄黄色。ダブルクリック：灰色⇄緑色。
  const clickCount = event.detail;
  if (clickCount <= 1 || clickCount % 2 === 1) {
    clickStartStatuses.set(number, statuses[number]);
    statuses[number] = statuses[number] === "○" ? "×" : "○";
  } else {
    const startingStatus = clickStartStatuses.get(number) ?? statuses[number];
    statuses[number] = startingStatus === "△" ? "×" : "△";
  }
  updateButton(button, number);
  updateSummary();
  scheduleCurrentCheckAutoSave();
}

function updateButton(button, number) {
  button.classList.remove("status-○", "status-×", "status-△", "status-欠");
  button.classList.add(statusClass(statuses[number]));
  const isTransferred = !isStudentEnrolledOnDate(number, recordDateInput.dataset.dateKey || getTodayDateKey());
  button.classList.toggle("is-transferred", isTransferred);
  button.disabled = isTransferred;
  button.setAttribute("aria-label", isTransferred
    ? `${number}番、在籍期間外です。操作できません。`
    : `${number}番、${statusLabel(statuses[number])}`);
  button.setAttribute("aria-pressed", String(statuses[number] !== "×"));
  button.title = statuses[number] === "欠" ? `${number}番：欠席（長押しで元の状態に戻す）` : `${number}番：長押しで欠席に変更`;
}

function updateSummary() {
  let complete = 0;
  let other = 0;
  let notSubmitted = 0;
  let absent = 0;
  let enrolledCount = 0;
  const currentDate = recordDateInput.dataset.dateKey || getTodayDateKey();

  for (let number = 1; number <= classSize; number += 1) {
    if (!isStudentEnrolledOnDate(number, currentDate)) continue;
    enrolledCount += 1;
    if (statuses[number] === "欠") absent += 1;
    else if (statuses[number] === "○") complete += 1;
    else if (statuses[number] === "△") other += 1;
    else notSubmitted += 1;
  }

  const denominator = enrolledCount - absent;
  const submitted = complete + other;
  const rate = denominator === 0 ? 0 : (submitted / denominator) * 100;
  submittedCount.textContent = `提出 ${submitted} / ${denominator}人`;
  completeCount.textContent = `○ ${complete}人`;
  otherCount.textContent = `△ ${other}人`;
  notSubmittedCount.textContent = `× ${notSubmitted}人`;
  if (absentCount) absentCount.textContent = `欠 ${absent}人`;
  progressFill.style.width = `${rate}%`;
  progressTrack.setAttribute("aria-valuenow", String(Math.round(rate)));
}

function setVoiceUi(listening) {
  voiceButton.classList.toggle("is-listening", listening);
  voiceButtonText.textContent = listening ? "音声入力を停止" : "音声入力を開始";
}

function setVoiceStatus(message) {
  voiceStatus.textContent = message;
}

function setVoiceRecognition(message) {
  voiceRecognition.textContent = message;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

// ---------- 認識結果を出席番号に変換 ----------

function getCandidateList(result) {
  return Array.from(result || []).slice(0, 5).map((alternative) => ({
    transcript: String(alternative?.transcript || "").trim(),
    confidence: Number(alternative?.confidence)
  })).filter((item) => item.transcript);
}

function parseKanjiNumber(value) {
  const digitMap = { "〇": 0, "零": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
  if (!value) return null;

  if ([...value].every((character) => Object.prototype.hasOwnProperty.call(digitMap, character))) {
    return Number([...value].map((character) => digitMap[character]).join(""));
  }
  if (!/^[一二三四五六七八九十百]+$/u.test(value)) return null;
  if (value === "十") return 10;

  const tenIndex = value.indexOf("十");
  if (tenIndex >= 0) {
    const tensText = value.slice(0, tenIndex);
    const onesText = value.slice(tenIndex + 1);
    const tens = tensText ? digitMap[tensText] : 1;
    const ones = onesText ? digitMap[onesText] : 0;
    if (tens === undefined || ones === undefined) return null;
    return tens * 10 + ones;
  }
  return null;
}

function parseKanaNumber(value) {
  const readings = [
    ["じゅう", 10], ["じゅっ", 10], ["じっ", 10],
    ["いち", 1], ["に", 2], ["さん", 3], ["よん", 4],
    ["しち", 7], ["なな", 7], ["ろく", 6], ["きゅう", 9],
    ["はち", 8], ["ご", 5], ["し", 4], ["く", 9],
    ["れい", 0], ["ぜろ", 0]
  ].sort((a, b) => b[0].length - a[0].length);

  const digits = [];
  let position = 0;
  while (position < value.length) {
    const match = readings.find(([reading]) => value.startsWith(reading, position));
    if (!match) return null;
    digits.push(match[1]);
    position += match[0].length;
  }
  if (digits.length === 0) return null;

  const numbers = [];
  let index = 0;
  while (index < digits.length) {
    let number;
    if (digits[index] === 10) {
      number = 10;
      index += 1;
    } else if (digits[index] >= 1 && digits[index] <= 9 && digits[index + 1] === 10) {
      number = digits[index] * 10;
      index += 2;
    } else {
      number = digits[index];
      index += 1;
    }

    if (number >= 10 && number < 100 && digits[index] >= 1 && digits[index] <= 9) {
      number += digits[index];
      index += 1;
    }
    numbers.push(number);
  }

  // 区切りのない「いちに」などは推測で分割しません。
  return numbers.length === 1 ? numbers[0] : null;
}

function parseSingleAttendanceValue(value) {
  let text = String(value || "").normalize("NFKC").toLowerCase();
  text = text.replace(/^[\s　「『（(]+|[\s　」』）)]+$/gu, "");
  text = text.replace(/^(?:出席番号|番号|出席)/u, "");
  text = text.replace(/(?:です|でした|をお願いします|お願いします)$/u, "");
  text = text.replace(/(?:ばん|番)$/u, "").trim();
  if (!text) return null;
  if (/^\d{1,2}$/u.test(text)) return Number(text);
  if (/^[〇零一二三四五六七八九十百]+$/u.test(text)) return parseKanjiNumber(text);
  if (/^[ぁ-ゖー]+$/u.test(text)) return parseKanaNumber(text);
  return null;
}

function parseAttendanceNumbers(transcript) {
  let text = String(transcript || "").normalize("NFKC").toLowerCase().trim();
  if (!text) return { numbers: [], hasBoundary: false };
  text = text.replace(/^(?:出席番号|番号|出席)[:：]?/u, "");
  text = text.replace(/(?:です|でした|をお願いします|お願いします)$/u, "");

  const hasBoundary = /番|ばん|[、,，・。．.!！?？;；/／\s　]+/u.test(text);
  const parts = hasBoundary
    ? text.split(/(?:番|ばん|[、,，・。．.!！?？;；/／\s　])+/gu)
    : [text];
  const numbers = [];

  for (const part of parts) {
    const value = parseSingleAttendanceValue(part);
    if (Number.isInteger(value) && value >= 1 && value <= Math.min(classSize, MAX_CLASS_SIZE)) {
      numbers.push(value);
    }
  }

  return { numbers: [...new Set(numbers)], hasBoundary };
}

function chooseAttendanceNumbers(candidates) {
  const parsed = [];
  for (const candidate of candidates || []) {
    const transcript = String(candidate?.transcript || "").trim();
    if (!transcript) continue;
    const result = parseAttendanceNumbers(transcript);
    if (result.numbers.length) parsed.push({ transcript, numbers: result.numbers, hasBoundary: result.hasBoundary });
  }
  return parsed.find((candidate) => candidate.hasBoundary) || parsed[0] || null;
}

function applyFinalResult(candidates) {
  const rawTranscript = candidates[0]?.transcript || "（文字列なし）";
  const selected = chooseAttendanceNumbers(candidates);

  if (!selected || selected.numbers.length === 0) {
    setVoiceRecognition(`認識結果：「${rawTranscript}」→ 対象の番号なし`);
    setVoiceStatus("有効な番号を確認できませんでした。続けて読み上げてください。");
    playFeedbackSound("failure");
    return;
  }

  const inClassNumbers = [...new Set(selected.numbers)].filter((number) =>
    Number.isInteger(number) && number >= 1 && number <= classSize &&
    numberGrid.querySelector(`[data-number="${number}"]`)
  );
  const transferredNumbers = inClassNumbers.filter((number) => !isStudentEnrolledOnDate(number, recordDateInput.dataset.dateKey || getTodayDateKey()));
  const enrolledNumbers = inClassNumbers.filter((number) => isStudentEnrolledOnDate(number, recordDateInput.dataset.dateKey || getTodayDateKey()));
  const absentNumbers = enrolledNumbers.filter((number) => statuses[number] === "欠");
  const validNumbers = enrolledNumbers.filter((number) => statuses[number] !== "欠");

  // 欠席中の番号には音声入力を反映せず、在籍中かつ欠席でない番号だけを変更します。
  const changedNumbers = validNumbers.filter((number) => statuses[number] !== "○");
  for (const number of changedNumbers) {
    statuses[number] = "○";
    const button = numberGrid.querySelector(`[data-number="${number}"]`);
    if (button) updateButton(button, number);
  }

  if (validNumbers.length > 0) {
    if (changedNumbers.length > 0) {
      updateSummary();
      scheduleCurrentCheckAutoSave();
    }
    setVoiceRecognition(`認識結果：「${rawTranscript}」→ ${validNumbers.join("・")}番を確認`);
    if (changedNumbers.length > 0) {
      const skipped = [
        ...(transferredNumbers.length ? [`在籍期間外：${transferredNumbers.join("・")}番`] : []),
        ...(absentNumbers.length ? [`欠席扱い：${absentNumbers.join("・")}番`] : [])
      ];
      setVoiceStatus(`${changedNumbers.join("・")}番の色を変更しました。${skipped.length ? `${skipped.join("／")}は変更していません。` : "続けて読み上げてください。"}`);
      playSuccessSounds(changedNumbers.length);
    } else {
      setVoiceStatus(`${validNumbers.join("・")}番はすでに黄色です。${absentNumbers.length ? `欠席扱いの${absentNumbers.join("・")}番は変更していません。` : ""}`);
    }
  } else {
    setVoiceRecognition(`認識結果：「${rawTranscript}」→ 対象の番号なし`);
    setVoiceStatus(absentNumbers.length
      ? `欠席扱いの${absentNumbers.join("・")}番は変更していません。${transferredNumbers.length ? `在籍期間外の${transferredNumbers.join("・")}番も対象外です。` : ""}`
      : (transferredNumbers.length
        ? `在籍期間外の${transferredNumbers.join("・")}番は変更できません。`
        : "現在の学級人数に含まれない番号でした。"));
    playFeedbackSound("failure");
  }
}

// ---------- 連続音声認識 ----------

function speechErrorMessage(error) {
  const messages = {
    "not-allowed": "マイクまたは音声認識の使用が拒否されました。Chromeのサイト設定を確認してください。",
    "service-not-allowed": "音声認識サービスが許可されていません。",
    "audio-capture": "音声入力デバイスを取得できませんでした。",
    "network": "音声認識サービスとの通信に失敗しました。",
    "no-speech": "音声が検出されませんでした。",
    "language-not-supported": "日本語の音声認識に対応していません。",
    "aborted": "音声認識が中断されました。"
  };
  return messages[error] || `音声認識エラー：${error}`;
}

function configureRecognition(rec, sessionId) {
  const processedFinalIndexes = new Set();
  rec.lang = "ja-JP";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 5;

  rec.onstart = () => {
    if (sessionId !== activeSessionId || recognition !== rec) return;
    recognitionRunning = true;
    setVoiceStatus("音声認識中です。「○○番」と読み上げてください。");
  };

  rec.onresult = (event) => {
    if (sessionId !== activeSessionId) return;

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result || result.length === 0) continue;
      const candidates = getCandidateList(result);
      const topTranscript = candidates[0]?.transcript || "";

      if (!result.isFinal) {
        if (topTranscript) setVoiceRecognition(`認識中：「${topTranscript}」`);
        continue;
      }

      if (processedFinalIndexes.has(index)) continue;
      processedFinalIndexes.add(index);
      applyFinalResult(candidates);
      networkErrorCount = 0;
    }
  };

  rec.onnomatch = () => {
    if (sessionId !== activeSessionId) return;
    setVoiceStatus("番号として認識できませんでした。続けて読み上げてください。");
    playFeedbackSound("failure");
  };

  rec.onerror = (event) => {
    if (sessionId !== activeSessionId) return;
    const error = event.error || "unknown";

    if (error === "aborted" && isStopping) return;
    setVoiceStatus(speechErrorMessage(error));

    if (error === "network") {
      networkErrorCount += 1;
      if (networkErrorCount >= MAX_NETWORK_ERRORS) {
        fatalRecognitionError = "音声認識サービスへの接続が繰り返し失敗しました。ネットワークを確認してください。";
      }
    } else if (["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"].includes(error)) {
      fatalRecognitionError = speechErrorMessage(error);
    }
  };

  rec.onend = () => {
    if (sessionId !== activeSessionId || recognition !== rec) return;
    recognitionRunning = false;
    recognition = null;

    if (!isListening || isStopping) {
      completeStop();
      return;
    }
    if (fatalRecognitionError) {
      stopListening(fatalRecognitionError);
      return;
    }

    window.clearTimeout(restartTimer);
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      if (isListening && !isStopping && !recognition) startRecognitionSession(usedTrackInput);
    }, RESTART_DELAY_MS);
  };
}

function startRecognitionSession(useTrackInput = true) {
  if (!isListening || isStopping || recognition || !SpeechRecognitionClass) return;

  let rec;
  try {
    rec = new SpeechRecognitionClass();
  } catch (error) {
    fatalRecognitionError = `音声認識を準備できませんでした：${error.message || error}`;
    setVoiceStatus(fatalRecognitionError);
    stopListening(fatalRecognitionError);
    return;
  }

  const sessionId = ++activeSessionId;
  recognition = rec;
  configureRecognition(rec, sessionId);

  try {
    if (useTrackInput && speechTrack && speechTrack.readyState === "live") {
      usedTrackInput = true;
      rec.start(speechTrack);
    } else {
      usedTrackInput = false;
      rec.start();
    }
  } catch (error) {
    recognition = null;
    activeSessionId += 1;

    if (useTrackInput && ["NotSupportedError", "TypeError", "InvalidStateError"].includes(error.name)) {
      usedTrackInput = false;
      startRecognitionSession(false);
      return;
    }

    fatalRecognitionError = `音声認識を開始できませんでした（${error.name}: ${error.message}）。`;
    setVoiceStatus(fatalRecognitionError);
    stopListening(fatalRecognitionError);
  }
}

// ---------- マイクの開始・停止 ----------

async function startListening() {
  if (isListening || isStarting || isStopping) return;

  if (!window.isSecureContext) {
    setVoiceStatus("Live Serverの http://127.0.0.1 または http://localhost で開いてください。");
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    setVoiceStatus("このブラウザではマイクを利用できません。Chromeで開いてください。");
    return;
  }
  if (!SpeechRecognitionClass) {
    setVoiceStatus("このChromeでは音声認識を利用できません。Chromeで開いてください。");
    return;
  }

  isStarting = true;
  const requestId = ++startRequestId;
  voiceButton.disabled = true;
  setSettingsButtonsDisabled(true);
  setVoiceUi(true);
  setVoiceStatus("マイクに接続しています。確認が表示されたら許可してください。");
  setVoiceRecognition("認識結果：まだありません");

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });

    // 起動中に停止操作が行われた場合、許可待ちのマイクを開いたままにしません。
    if (requestId !== startRequestId) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    micStream = stream;
    const originalTrack = micStream.getAudioTracks()[0];
    if (!originalTrack) throw new Error("マイクの音声トラックを取得できませんでした。");
    speechTrack = typeof originalTrack.clone === "function" ? originalTrack.clone() : originalTrack;

    isStarting = false;
    isListening = true;
    isStopping = false;
    fatalRecognitionError = "";
    networkErrorCount = 0;
    setVoiceUi(true);
    voiceButton.disabled = false;
    setVoiceStatus("音声認識中です。「○○番」と読み上げてください。複数の番号を続けて認識できます。");

    startRecognitionSession(true);
  } catch (error) {
    if (requestId !== startRequestId) return;
    console.error("Microphone startup failed:", error);
    cleanupAudioResources();
    isListening = false;
    isStarting = false;
    isStopping = false;
    voiceButton.disabled = false;
    setSettingsButtonsDisabled(false);
    setVoiceUi(false);
    setVoiceStatus(`音声入力を開始できませんでした。${error.message || error}`);
  }
}

function stopListening(message = "音声入力を停止しました。") {
  if ((!isListening && !isStarting) || isStopping) return;

  startRequestId += 1;
  stopStatusMessage = message;
  isListening = false;
  isStopping = true;
  setVoiceUi(false);
  voiceButton.disabled = true;
  setSettingsButtonsDisabled(true);
  setVoiceStatus("音声入力を停止しています。");
  window.clearTimeout(restartTimer);
  restartTimer = null;

  if (recognition) {
    try {
      recognition.stop();
    } catch (error) {
      try { recognition.abort(); } catch (_) { /* no-op */ }
      completeStop();
    }
  } else {
    completeStop();
  }

  stopFallbackTimer = window.setTimeout(() => {
    if (isStopping) {
      try { recognition?.abort(); } catch (_) { /* no-op */ }
      completeStop();
    }
  }, 1800);
}

function completeStop(message = stopStatusMessage) {
  if (!isStopping && !isStarting) return;
  window.clearTimeout(restartTimer);
  window.clearTimeout(stopFallbackTimer);
  restartTimer = null;
  stopFallbackTimer = null;

  const current = recognition;
  recognition = null;
  recognitionRunning = false;
  activeSessionId += 1;
  if (current) {
    try {
      current.onresult = null;
      current.onend = null;
      current.onerror = null;
    } catch (_) { /* no-op */ }
  }

  cleanupAudioResources();
  isListening = false;
  isStarting = false;
  isStopping = false;
  voiceButton.disabled = false;
  setSettingsButtonsDisabled(false);
  setVoiceUi(false);
  setVoiceStatus(message);
}

function cleanupAudioResources() {
  const originalTrack = micStream?.getAudioTracks?.()[0] || null;
  if (speechTrack && speechTrack !== originalTrack) {
    try { speechTrack.stop(); } catch (_) { /* no-op */ }
  }
  if (micStream) micStream.getTracks().forEach((track) => track.stop());
  micStream = null;
  speechTrack = null;
}

// ---------- 画面表示モード ----------

function applyDisplayMode() {
  checkScreen.classList.toggle("is-compact", compactMode);
  displayModeButton.setAttribute("aria-pressed", String(compactMode));
  displayModeButton.setAttribute(
    "aria-label",
    compactMode ? "標準表示に切り替える" : "コンパクト表示に切り替える"
  );
  displayModeButtonText.textContent = compactMode ? "標準表示" : "コンパクト表示";
}

// ---------- 画面・設定・トップ画面 ----------

function setSettingsButtonsDisabled(disabled) {
  settingsButtons.forEach((button) => { button.disabled = disabled; });
}

function flushPendingQuickEditClicks() {
  for (const [key, timer] of [...quickEditClickTimers.entries()]) {
    window.clearTimeout(timer);
    quickEditClickTimers.delete(key);
    const startingStatus = quickEditClickStarts.get(key) || "×";
    const listKind = quickEditClickListKinds.get(key) || "recent";
    quickEditClickStarts.delete(key);
    quickEditClickListKinds.delete(key);
    quickEditClickPreviewStatuses.delete(key);
    const separatorIndex = key.lastIndexOf(":");
    if (separatorIndex < 0) continue;
    const recordId = key.slice(0, separatorIndex);
    const number = Number(key.slice(separatorIndex + 1));
    if (!recordId || !Number.isInteger(number)) continue;
    // 画面移動直前の未確定シングルクリックも、クリックとして保存してから移動します。
    commitQuickEditStatus(recordId, number, startingStatus === "○" ? "×" : "○", listKind);
  }
}

function showScreen(screenName) {
  const activeScreen = [
    ["home", homeScreen],
    ["check", checkScreen],
    ["records", recordsScreen],
    ["settings", settingsScreen],
    ["data", dataScreen],
    ["statistics", statisticsScreen]
  ].find(([, element]) => !element.classList.contains("hidden"))?.[0] || null;
  if (activeScreen && activeScreen !== screenName) {
    flushPendingQuickEditClicks();
    // 黄色の一時表示は、別画面へ移動した時点で解除します。
    quickEditTemporaryVisible.clear();
    recordCardHeightCache.clear();
  }

  homeScreen.classList.toggle("hidden", screenName !== "home");
  checkScreen.classList.toggle("hidden", screenName !== "check");
  recordsScreen.classList.toggle("hidden", screenName !== "records");
  settingsScreen.classList.toggle("hidden", screenName !== "settings");
  dataScreen.classList.toggle("hidden", screenName !== "data");
  statisticsScreen.classList.toggle("hidden", screenName !== "statistics");
  if (screenName === "check") {
    applyDisplayMode();
    backToSearchFromCheck.classList.toggle("hidden", checkReturnScreen !== "records");
    requestAnimationFrame(() => numberGrid.focus?.());
  }
  if (screenName === "home") {
    updateHomeRecordViews();
    renderCalendar();
  }
  if (screenName === "records") {
    recordsSearchDisplayOrderIds = null;
    renderRecordTagSearchChoices();
    renderAllRecords();
  }
  if (screenName === "data") {
    updateDataManagementSummary();
    refreshPendingImportPreviews();
  }
  if (screenName === "statistics") {
    renderStatistics();
  }
}

// ---------- 第6段階：個人別・学級全体の提出率集計 ----------

function openStatisticsScreen() {
  if (isListening || isStarting || isStopping) {
    showToast("集計画面を開く前に音声入力を停止してください。");
    return;
  }
  if (!checkScreen.classList.contains("hidden")) {
    flushCurrentCheckAutoSave();
    if (lastCurrentSaveFailed) {
      showToast("記録を保存できなかったため、集計画面へ移動できません。保存領域を確認してください。");
      return;
    }
  }
  resetStatisticsPeriod();
  showScreen("statistics");
}

function syncStatisticsModeTabAppearance() {
  if (!statisticsModeTabs) return;
  statisticsModeTabs.dataset.activeMode = statisticsMode === "class" ? "class" : "personal";
}

function setStatisticsMode(mode) {
  statisticsMode = mode === "class" ? "class" : "personal";
  const isPersonal = statisticsMode === "personal";
  syncStatisticsModeTabAppearance();
  document.getElementById("personalStatsTab").classList.toggle("is-active", isPersonal);
  document.getElementById("classStatsTab").classList.toggle("is-active", !isPersonal);
  document.getElementById("personalStatsTab").setAttribute("aria-pressed", String(isPersonal));
  document.getElementById("classStatsTab").setAttribute("aria-pressed", String(!isPersonal));
  personalStatsControls.classList.toggle("hidden", !isPersonal);
  classStatsControls.classList.toggle("hidden", isPersonal);
  personalStatsPanel.classList.toggle("hidden", !isPersonal);
  classStatsPanel.classList.toggle("hidden", isPersonal);
  renderStatistics();
}

function getStatisticsTagUniverse() {
  return [...new Set([...tagNames, ...records.flatMap((record) => record.tags)])];
}

function renderStatisticsTagChoices() {
  statsTagChoices.replaceChildren();
  const tags = getStatisticsTagUniverse();
  if (!tags.length) {
    const note = document.createElement("span");
    note.className = "muted-note";
    note.textContent = "タグがありません。タグを設定すると、集計対象を絞り込めます。";
    statsTagChoices.appendChild(note);
  } else {
    for (const tag of tags) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `records-tag-chip${selectedStatisticsTags.has(tag) ? " is-selected" : ""}`;
      button.textContent = tag;
      button.setAttribute("aria-pressed", String(selectedStatisticsTags.has(tag)));
      button.addEventListener("click", () => {
        if (selectedStatisticsTags.has(tag)) selectedStatisticsTags.delete(tag);
        else selectedStatisticsTags.add(tag);
        renderStatisticsTagChoices();
        renderStatisticsResults();
      });
      statsTagChoices.appendChild(button);
    }
  }
  statsTagMatchOrButton.classList.toggle("is-active", statisticsTagMode === "or");
  statsTagMatchAndButton.classList.toggle("is-active", statisticsTagMode === "and");
  statsTagMatchOrButton.setAttribute("aria-pressed", String(statisticsTagMode === "or"));
  statsTagMatchAndButton.setAttribute("aria-pressed", String(statisticsTagMode === "and"));
  statsTagMatchDescription.textContent = statisticsTagMode === "and"
    ? "AND：すべてを含む"
    : "OR：いずれかを含む";
}

function updateStatisticsSelectOptions() {
  const previousStudent = statsStudentSelect.value;
  const previousPersonalTitle = statsPersonalTitleFilter.value;
  const previousClassTitle = statsClassTitleSelect.value;
  const titles = [...new Set(records.map((record) => record.title))]
    .filter((title) => typeof title === "string" && title.trim())
    .sort((a, b) => a.localeCompare(b, "ja"));

  statsStudentSelect.replaceChildren();
  statisticsStudentChoices = getStudentEnrollmentChoices(MAX_CLASS_SIZE);
  for (const choice of statisticsStudentChoices) {
    const option = document.createElement("option");
    option.value = choice.key;
    option.textContent = choice.label;
    statsStudentSelect.appendChild(option);
  }
  statsStudentSelect.value = statisticsStudentChoices.some((choice) => choice.key === previousStudent)
    ? previousStudent
    : (statisticsStudentChoices[0]?.key || "all:1");

  statsPersonalTitleFilter.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "__all__";
  allOption.textContent = "すべて";
  statsPersonalTitleFilter.appendChild(allOption);
  for (const title of titles) {
    const option = document.createElement("option");
    option.value = title;
    option.textContent = title;
    statsPersonalTitleFilter.appendChild(option);
  }
  statsPersonalTitleFilter.value = titles.includes(previousPersonalTitle) ? previousPersonalTitle : "__all__";

  statsClassTitleSelect.replaceChildren();
  const classAllOption = document.createElement("option");
  classAllOption.value = "__all__";
  classAllOption.textContent = "すべて";
  statsClassTitleSelect.appendChild(classAllOption);
  for (const title of titles) {
    const option = document.createElement("option");
    option.value = title;
    option.textContent = title;
    statsClassTitleSelect.appendChild(option);
  }
  statsClassTitleSelect.value = previousClassTitle === "__all__" || titles.includes(previousClassTitle)
    ? previousClassTitle
    : "__all__";
}

function getSelectedStatisticsStudentChoice() {
  const selectedKey = statsStudentSelect.value;
  return statisticsStudentChoices.find((choice) => choice.key === selectedKey)
    || statisticsStudentChoices[0]
    || { number: 1, period: null, label: "1番", key: "all:1" };
}

function getStatisticsFilteredRecords() {
  const selectedTags = [...selectedStatisticsTags];
  const startDate = statsStartDate.value;
  const endDate = statsEndDate.value;
  if (startDate && endDate && startDate > endDate) return [];

  return records.filter((record) => {
    if (startDate && record.date < startDate) return false;
    if (endDate && record.date > endDate) return false;
    if (!selectedTags.length) return true;
    return statisticsTagMode === "and"
      ? selectedTags.every((tag) => record.tags.includes(tag))
      : selectedTags.some((tag) => record.tags.includes(tag));
  });
}

function dateToLocalKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysToLocalDate(date, days) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  result.setDate(result.getDate() + days);
  return result;
}

function subtractOneCalendarMonth(date) {
  const year = date.getFullYear();
  const month = date.getMonth() - 1;
  const day = date.getDate();
  const firstOfTargetMonth = new Date(year, month, 1, 12);
  const lastDay = new Date(firstOfTargetMonth.getFullYear(), firstOfTargetMonth.getMonth() + 1, 0, 12).getDate();
  return new Date(firstOfTargetMonth.getFullYear(), firstOfTargetMonth.getMonth(), Math.min(day, lastDay), 12);
}

function setStatisticsPeriod(startDate, endDate, preset = "") {
  statsStartDate.value = startDate || "";
  statsEndDate.value = endDate || "";
  for (const button of statsPeriodPresetButtons) {
    const active = button.dataset.statPeriod === preset;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  updateStatisticsPeriodNote();
  renderStatisticsResults();
}

function resetStatisticsPeriod() {
  // 期間指定は一時的な条件とし、集計画面を開くたびに全期間へ戻します。
  setStatisticsPeriod("", "", "all");
}

function applyStatisticsPeriodPreset(preset) {
  const today = new Date();
  const todayKey = dateToLocalKey(today);
  let start = "";
  let end = "";

  if (preset === "week1") {
    start = dateToLocalKey(addDaysToLocalDate(today, -6));
    end = todayKey;
  } else if (preset === "week2") {
    start = dateToLocalKey(addDaysToLocalDate(today, -13));
    end = todayKey;
  } else if (preset === "month1") {
    start = dateToLocalKey(subtractOneCalendarMonth(today));
    end = todayKey;
  } else if (["term1", "term2", "term3"].includes(preset)) {
    // 4月始まりの年度で学期を判定します。1～3月は前年度の3学期です。
    const academicYear = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    if (preset === "term1") {
      start = `${academicYear}-04-01`;
      end = `${academicYear}-07-31`;
    } else if (preset === "term2") {
      start = `${academicYear}-09-01`;
      end = `${academicYear}-12-31`;
    } else {
      start = `${academicYear + 1}-01-01`;
      end = `${academicYear + 1}-03-31`;
    }
  }
  setStatisticsPeriod(start, end, preset);
}

function updateStatisticsPeriodNote() {
  const start = statsStartDate.value;
  const end = statsEndDate.value;
  statsPeriodNote.classList.remove("is-error");
  if (start && end && start > end) {
    statsPeriodNote.textContent = "開始日≦終了日にしてください（結果なし）";
    statsPeriodNote.classList.add("is-error");
  } else if (!start && !end) {
    statsPeriodNote.textContent = "全期間（期間指定は保存されません）";
  } else {
    statsPeriodNote.textContent = `${start || "開始日なし"}～${end || "終了日なし"}`;
  }
}

function formatStatisticsRate(numerator, denominator) {
  if (!denominator) return "—";
  const rate = (numerator / denominator) * 100;
  return `${Number(rate.toFixed(1)).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}%`;
}

function makeStatisticsSummaryCard(label, value, detail = "") {
  const card = document.createElement("div");
  card.className = "stats-summary-card";
  const labelElement = document.createElement("span");
  labelElement.className = "stats-summary-label";
  labelElement.textContent = label;
  const valueElement = document.createElement("strong");
  valueElement.className = "stats-summary-value";
  valueElement.textContent = value;
  card.append(labelElement, valueElement);
  if (detail) {
    const detailElement = document.createElement("span");
    detailElement.className = "stats-summary-detail";
    detailElement.textContent = detail;
    card.appendChild(detailElement);
  }
  return card;
}

function renderStatisticsSummary(container, cards) {
  container.replaceChildren();
  if (!cards.length) {
    const empty = document.createElement("div");
    empty.className = "stats-summary-empty";
    empty.textContent = "条件に一致する集計対象の記録はありません。";
    container.appendChild(empty);
    return;
  }
  for (const card of cards) container.appendChild(card);
}

function renderStatisticsTable(container, headers, rows, emptyMessage, passingRows = []) {
  container.replaceChildren();
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "stats-empty-state";
    empty.textContent = emptyMessage;
    container.appendChild(empty);
    return;
  }

  const wrapper = document.createElement("div");
  wrapper.className = "stats-table-scroll";
  const table = document.createElement("table");
  table.className = "stats-table";
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  for (const header of headers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = header;
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  const tbody = document.createElement("tbody");
  rows.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");
    if (passingRows[rowIndex]) tr.classList.add("is-goal-met");
    row.forEach((value, index) => {
      const td = document.createElement("td");
      td.textContent = String(value);
      if (index === 0) td.className = "stats-row-label";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.append(thead, tbody);
  wrapper.appendChild(table);
  container.appendChild(wrapper);
}

function countStudentStatuses(studentRecords, studentNumber) {
  const counts = { "○": 0, "△": 0, "×": 0, "欠": 0 };
  for (const record of studentRecords) {
    const status = VALID_RECORD_STATUSES.includes(record.status[studentNumber])
      ? record.status[studentNumber]
      : "×";
    counts[status] += 1;
  }
  return counts;
}

function aggregatePersonalStatistics(sourceRecords, options) {
  const {
    studentNumber,
    enrollmentPeriod,
    titleFilter,
    startDate,
    endDate,
    selectedTags,
    tagMode
  } = options;
  const totalCounts = { "○": 0, "△": 0, "×": 0, "欠": 0 };
  const grouped = new Map();
  let matchingRecordCount = 0;

  // 期間が逆転している場合は、従来どおり集計対象を空にします。
  if (startDate && endDate && startDate > endDate) {
    return { filteredCount: 0, total: 0, totalCounts, groups: [] };
  }

  // 期間・タグ・出席番号・タイトルを1回の走査で判定し、タイトルごとの件数と状態を直接集計します。
  for (const record of sourceRecords) {
    if (startDate && record.date < startDate) continue;
    if (endDate && record.date > endDate) continue;

    const recordTags = Array.isArray(record.tags) ? record.tags : [];
    if (selectedTags.length) {
      const matchesTags = tagMode === "and"
        ? selectedTags.every((tag) => recordTags.includes(tag))
        : selectedTags.some((tag) => recordTags.includes(tag));
      if (!matchesTags) continue;
    }
    if (titleFilter !== "__all__" && record.title !== titleFilter) continue;
    if (!isStudentEnrolledInSelection(record, { number: studentNumber, period: enrollmentPeriod })) continue;
    matchingRecordCount += 1;

    const rawStatus = record.status && record.status[studentNumber];
    const status = VALID_RECORD_STATUSES.includes(rawStatus) ? rawStatus : "×";
    totalCounts[status] += 1;

    const title = typeof record.title === "string" ? record.title : "（タイトルなし）";
    let item = grouped.get(title);
    if (!item) {
      item = { title, count: 0, eligibleCount: 0, counts: { "○": 0, "△": 0, "×": 0, "欠": 0 } };
      grouped.set(title, item);
    }
    item.count += 1;
    item.counts[status] += 1;
    if (status !== "欠") item.eligibleCount += 1;
  }

  const groups = [...grouped.values()];
  // 件数の多い提出物を先に表示し、同数の場合はタイトル順で安定させます。
  groups.sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "ja"));

  return {
    filteredCount: matchingRecordCount,
    total: totalCounts["○"] + totalCounts["△"] + totalCounts["×"],
    totalCounts,
    groups
  };
}

function renderPersonalStatisticsPagination(totalItems) {
  if (!personalStatsPagination) return;
  personalStatsPagination.replaceChildren();

  const pageCount = Math.ceil(totalItems / PERSONAL_STATS_PAGE_SIZE);
  if (pageCount <= 1) return;

  const addEllipsis = () => {
    const span = document.createElement("span");
    span.className = "records-page-ellipsis";
    span.textContent = "…";
    span.setAttribute("aria-hidden", "true");
    personalStatsPagination.appendChild(span);
  };
  const addPageButton = (page, isCurrent = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `records-page-button${isCurrent ? " is-current" : ""}`;
    button.textContent = String(page);
    button.disabled = isCurrent;
    button.setAttribute("aria-label", `${page}ページ目`);
    if (isCurrent) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      if (page === personalStatsCurrentPage) return;
      personalStatsCurrentPage = page;
      renderPersonalStatisticsPage();
    });
    personalStatsPagination.appendChild(button);
  };
  const addArrow = (label, page, disabled, ariaLabel) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "records-page-button records-page-arrow";
    button.textContent = label;
    button.disabled = disabled;
    button.setAttribute("aria-label", ariaLabel);
    button.addEventListener("click", () => {
      if (disabled) return;
      personalStatsCurrentPage = page;
      renderPersonalStatisticsPage();
    });
    personalStatsPagination.appendChild(button);
  };

  addArrow("‹", personalStatsCurrentPage - 1, personalStatsCurrentPage <= 1, "前のページ");
  if (pageCount <= 7) {
    for (let page = 1; page <= pageCount; page += 1) addPageButton(page, page === personalStatsCurrentPage);
  } else if (personalStatsCurrentPage <= 4) {
    for (let page = 1; page <= 5; page += 1) addPageButton(page, page === personalStatsCurrentPage);
    addEllipsis();
    addPageButton(pageCount);
  } else if (personalStatsCurrentPage >= pageCount - 3) {
    addPageButton(1);
    addEllipsis();
    for (let page = pageCount - 4; page <= pageCount; page += 1) addPageButton(page, page === personalStatsCurrentPage);
  } else {
    addPageButton(1);
    addEllipsis();
    for (let page = personalStatsCurrentPage - 1; page <= personalStatsCurrentPage + 1; page += 1) {
      addPageButton(page, page === personalStatsCurrentPage);
    }
    addEllipsis();
    addPageButton(pageCount);
  }
  addArrow("›", personalStatsCurrentPage + 1, personalStatsCurrentPage >= pageCount, "次のページ");
}

function renderPersonalStatisticsPage() {
  const goal = statisticsGoals.personal;
  const pageCount = Math.max(1, Math.ceil(personalStatsGroupedCache.length / PERSONAL_STATS_PAGE_SIZE));
  personalStatsCurrentPage = Math.min(Math.max(1, personalStatsCurrentPage), pageCount);
  const startIndex = (personalStatsCurrentPage - 1) * PERSONAL_STATS_PAGE_SIZE;
  const pageGroups = personalStatsGroupedCache.slice(startIndex, startIndex + PERSONAL_STATS_PAGE_SIZE);
  const passingRows = [];
  const rows = pageGroups.map((item) => {
    const count = item.count;
    const denominator = item.eligibleCount;
    const deadlineRate = denominator ? (item.counts["○"] / denominator) * 100 : 0;
    const finalRate = denominator ? ((item.counts["○"] + item.counts["△"]) / denominator) * 100 : 0;
    const judgedRate = goal.basis === "final" ? finalRate : deadlineRate;
    passingRows.push(denominator > 0 && judgedRate >= goal.target);
    return [
      item.title,
      `${count}件`,
      item.counts["○"],
      item.counts["△"],
      item.counts["×"],
      item.counts["欠"],
      formatStatisticsRate(item.counts["○"], denominator),
      formatStatisticsRate(item.counts["○"] + item.counts["△"], denominator)
    ];
  });

  renderStatisticsTable(
    personalStatsTableContainer,
    ["提出物", "記録数", "○", "△", "×", "欠", "期限内", "最終"],
    rows,
    "この児童が対象となる記録はありません。出席番号やタグの条件を変更してください。",
    passingRows
  );
  renderPersonalStatisticsPagination(personalStatsGroupedCache.length);
}

function renderPersonalStatistics() {
  const studentChoice = getSelectedStatisticsStudentChoice();
  const studentNumber = Number(studentChoice.number) || 1;
  const titleFilter = statsPersonalTitleFilter.value;
  const aggregate = aggregatePersonalStatistics(records, {
    studentNumber,
    enrollmentPeriod: studentChoice.period,
    titleFilter,
    startDate: statsStartDate.value,
    endDate: statsEndDate.value,
    selectedTags: [...selectedStatisticsTags],
    tagMode: statisticsTagMode
  });

  statisticsRecordCount.textContent = `${aggregate.filteredCount}件を確認（欠席 ${aggregate.totalCounts["欠"]}件を除外）`;
  const total = aggregate.total;
  const totalCounts = aggregate.totalCounts;
  const deadlineAverage = formatStatisticsRate(totalCounts["○"], total);
  const finalAverage = formatStatisticsRate(totalCounts["○"] + totalCounts["△"], total);

  if (aggregate.filteredCount) {
    renderStatisticsSummary(personalStatsSummary, [
      makeStatisticsSummaryCard("出席番号", studentChoice.label, `${total}件を提出率の対象に使用`),
      makeStatisticsSummaryCard("期限内提出率", total ? deadlineAverage : "対象なし", `○ ${totalCounts["○"]}回 / ${total}回`),
      makeStatisticsSummaryCard("最終提出率", total ? finalAverage : "対象なし", `○＋△ ${totalCounts["○"] + totalCounts["△"]}回 / ${total}回`),
      makeStatisticsSummaryCard("欠席回数", `${totalCounts["欠"]}回`, "提出率の分母から除外")
    ]);
  } else {
    renderStatisticsSummary(personalStatsSummary, []);
  }

  personalStatsGroupedCache = aggregate.groups;
  personalStatsCurrentPage = 1;
  renderPersonalStatisticsPage();
}

function renderClassStatistics(filteredRecords) {
  const title = statsClassTitleSelect.value || "__all__";
  const goal = statisticsGoals.class;
  const matchingRecords = title === "__all__"
    ? filteredRecords
    : filteredRecords.filter((record) => record.title === title);
  const tableHeaders = ["出席番号", "対象回数", "○", "△", "×", "欠", "期限内", "最終"];

  if (!matchingRecords.length) {
    renderStatisticsSummary(classStatsSummary, []);
    renderStatisticsTable(
      classStatsTableContainer,
      tableHeaders,
      [],
      title === "__all__"
        ? "集計対象の記録がありません。タグの条件を変更してください。"
        : "選択した提出物に一致する記録はありません。タグの条件を変更してください。"
    );
    return;
  }

  const maxClassSize = matchingRecords.reduce((maximum, record) => Math.max(maximum, Number(record.classSize) || 0), 0);
  const rows = [];
  const passingRows = [];
  const studentRates = [];
  // 同じ出席番号が別の在籍期間で使われた場合は、別の児童として集計します。
  const studentChoices = getStudentEnrollmentChoices(maxClassSize);
  for (const choice of studentChoices) {
    const studentRecords = matchingRecords.filter((record) => isStudentEnrolledInSelection(record, choice));
    if (!studentRecords.length) continue;
    const counts = countStudentStatuses(studentRecords, choice.number);
    const denominator = counts["○"] + counts["△"] + counts["×"];
    const deadlineRate = denominator ? (counts["○"] / denominator) * 100 : 0;
    const finalRate = denominator ? ((counts["○"] + counts["△"]) / denominator) * 100 : 0;
    const judgedRate = goal.basis === "final" ? finalRate : deadlineRate;
    passingRows.push(denominator > 0 && judgedRate >= goal.target);
    if (denominator > 0) studentRates.push({ deadlineRate, finalRate });
    rows.push([
      choice.label,
      `${denominator}件`,
      counts["○"],
      counts["△"],
      counts["×"],
      counts["欠"],
      formatStatisticsRate(counts["○"], denominator),
      formatStatisticsRate(counts["○"] + counts["△"], denominator)
    ]);
  }

  const averageDeadline = studentRates.length
    ? studentRates.reduce((sum, item) => sum + item.deadlineRate, 0) / studentRates.length
    : 0;
  const averageFinal = studentRates.length
    ? studentRates.reduce((sum, item) => sum + item.finalRate, 0) / studentRates.length
    : 0;
  const formatAverage = (value) => `${Number(value.toFixed(1)).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}%`;

  renderStatisticsSummary(classStatsSummary, [
    makeStatisticsSummaryCard(title === "__all__" ? "集計対象" : "集計する提出物", title === "__all__" ? "すべて" : title, `${matchingRecords.length}件の記録`),
    makeStatisticsSummaryCard("期限内提出率・学級平均", studentRates.length ? formatAverage(averageDeadline) : "対象なし", `${studentRates.length}人の児童別提出率の平均`),
    makeStatisticsSummaryCard("最終提出率・学級平均", studentRates.length ? formatAverage(averageFinal) : "対象なし", "欠席は分母から除外して計算")
  ]);
  renderStatisticsTable(
    classStatsTableContainer,
    tableHeaders,
    rows,
    "集計できる児童がいません。",
    passingRows
  );
}

function saveStatisticsGoal(mode) {
  const isPersonal = mode === "personal";
  const targetInput = isPersonal ? personalStatsGoalInput : classStatsGoalInput;
  const basisInput = isPersonal ? personalStatsGoalBasis : classStatsGoalBasis;
  const targetText = targetInput.value.trim();
  const target = Number(targetText);
  if (!targetText || !Number.isFinite(target) || target < 0 || target > 100) {
    targetInput.value = String(statisticsGoals[mode].target);
    showToast("目標値は0～100の範囲で入力してください。");
    return;
  }

  const nextGoals = cloneStatisticsGoals();
  nextGoals[mode] = {
    target: Math.round(target),
    basis: basisInput.value === "final" ? "final" : "deadline"
  };
  const nextSettings = {
    classSize: defaultClassSize,
    soundEnabled,
    soundVolume,
    compactMode,
    titleTemplates: cloneTitleTemplates(titleTemplates),
    tagNames: [...tagNames],
    cardColors: cloneCardColors(cardColors),
    statisticsGoals: nextGoals,
    enrollmentPeriods: cloneEnrollmentPeriods()
  };
  if (!saveSettings(nextSettings)) return;
  statisticsGoals = nextGoals;
  targetInput.value = String(statisticsGoals[mode].target);
  renderStatisticsResults();
  showToast("目標値を保存しました。");
}

function renderStatisticsResults() {
  updateStatisticsPeriodNote();
  if (statisticsMode === "personal") {
    // 個人別集計はrenderPersonalStatistics内の1回の走査で件数も同時に集計します。
    renderPersonalStatistics();
    return;
  }
  const filteredRecords = getStatisticsFilteredRecords();
  statisticsRecordCount.textContent = `${filteredRecords.length}件を集計対象`;
  renderClassStatistics(filteredRecords);
}

function renderStatistics() {
  statisticsRecordCount.textContent = `${records.length}件の記録`;
  updateStatisticsSelectOptions();
  renderStatisticsTagChoices();
  const isPersonal = statisticsMode === "personal";
  syncStatisticsModeTabAppearance();
  personalStatsGoalInput.value = String(statisticsGoals.personal.target);
  personalStatsGoalBasis.value = statisticsGoals.personal.basis;
  classStatsGoalInput.value = String(statisticsGoals.class.target);
  classStatsGoalBasis.value = statisticsGoals.class.basis;
  personalStatsControls.classList.toggle("hidden", !isPersonal);
  classStatsControls.classList.toggle("hidden", isPersonal);
  personalStatsPanel.classList.toggle("hidden", !isPersonal);
  classStatsPanel.classList.toggle("hidden", isPersonal);
  document.getElementById("personalStatsTab").classList.toggle("is-active", isPersonal);
  document.getElementById("classStatsTab").classList.toggle("is-active", !isPersonal);
  document.getElementById("personalStatsTab").setAttribute("aria-pressed", String(isPersonal));
  document.getElementById("classStatsTab").setAttribute("aria-pressed", String(!isPersonal));
  renderStatisticsResults();
}

function setStatisticsTagMode(mode) {
  statisticsTagMode = mode === "and" ? "and" : "or";
  renderStatisticsTagChoices();
  renderStatisticsResults();
}

function openNewCheck() {
  checkReturnScreen = "home";
  if (isListening || isStarting || isStopping) stopListening("トップ画面へ戻りました。音声入力を停止しました。");
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  currentRecordId = null;
  lastSavedCurrentFingerprint = "";
  currentCheckTouched = false;
  classSize = defaultClassSize;
  statuses = Array(classSize + 1).fill("×");
  absencePreviousStatuses = Array(classSize + 1).fill("");
  clickStartStatuses.clear();
  selectedTags = [];
  setCheckEditorDetailsExpanded(true);
  recordTitleInput.value = "";
  renderRecordCardColorSelect("");
  setRecordDate(getTodayDateKey());
  renderButtons();
  renderTitleTemplateButtons();
  renderRecordTagChoices();
  setVoiceUi(false);
  setVoiceStatus("音声入力を開始できます。");
  setVoiceRecognition("認識結果：まだありません");
  if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
  showScreen("check");
}

function openSettings() {
  if (isListening || isStarting || isStopping) {
    showToast("設定を開く前に音声入力を停止してください。");
    return;
  }
  // チェック画面から設定へ移る場合、編集中の内容を先に保存します。
  if (!checkScreen.classList.contains("hidden")) {
    flushCurrentCheckAutoSave();
    if (lastCurrentSaveFailed) {
      showToast("記録を保存できなかったため、設定画面へ移動できません。保存領域を確認してください。");
      return;
    }
  }
  settingsReturnScreen = checkScreen.classList.contains("hidden") ? "home" : "check";
  draftTitleTemplates = cloneTitleTemplates(titleTemplates);
  draftTagNames = [...tagNames];
  draftCardColors = cloneCardColors(cardColors);
  draftEnrollmentPeriods = cloneEnrollmentPeriods(enrollmentPeriods);
  classSizeInput.value = String(defaultClassSize);
  soundEnabledInput.checked = soundEnabled;
  soundVolumeInput.value = String(soundVolume);
  renderTemplateManagerList(templateManagerList, draftTitleTemplates);
  renderManagerList(tagManagerList, draftTagNames, "tag");
  renderCardColorManagerList();
  renderEnrollmentPeriodManagerList();
  updateEnrollmentPeriodNumberOptions();
  if (enrollmentPeriodStartDateInput && !enrollmentPeriodStartDateInput.value) enrollmentPeriodStartDateInput.value = getCurrentSchoolYearStartDate();
  updateSoundControls();
  showScreen("settings");
}

function applyDraftSettings({ notify = false, allowInvalidClassSize = false } = {}) {
  const parsedSize = Number(classSizeInput.value);
  const validSize = Number.isInteger(parsedSize) && parsedSize >= MIN_CLASS_SIZE && parsedSize <= MAX_CLASS_SIZE;
  if (!validSize && !allowInvalidClassSize) {
    classSizeInput.setCustomValidity("1〜45の整数を入力してください。");
    classSizeInput.reportValidity();
    return false;
  }
  classSizeInput.setCustomValidity("");
  const nextClassSize = validSize ? parsedSize : defaultClassSize;
  const sizeChanged = nextClassSize !== defaultClassSize;
  const nextSettings = {
    classSize: nextClassSize,
    soundEnabled: soundEnabledInput.checked,
    soundVolume: Number(soundVolumeInput.value),
    compactMode,
    titleTemplates: cloneTitleTemplates(draftTitleTemplates),
    tagNames: [...draftTagNames],
    cardColors: cloneCardColors(draftCardColors),
    statisticsGoals: cloneStatisticsGoals(),
    enrollmentPeriods: normalizeEnrollmentPeriods(draftEnrollmentPeriods)
  };
  if (!saveSettings(nextSettings)) return false;

  const previousEnrollmentSignature = JSON.stringify(enrollmentPeriods);
  defaultClassSize = nextClassSize;
  soundEnabled = nextSettings.soundEnabled;
  soundVolume = nextSettings.soundVolume;
  titleTemplates = cloneTitleTemplates(draftTitleTemplates);
  tagNames = [...draftTagNames];
  cardColors = cloneCardColors(draftCardColors);
  enrollmentPeriods = cloneEnrollmentPeriods(nextSettings.enrollmentPeriods);
  const previousSelectedTags = [...selectedTags];
  selectedTags = selectedTags.filter((tag) => tagNames.includes(tag));
  const activeCheck = settingsReturnScreen === "check";
  if (sizeChanged && activeCheck && !currentRecordId) {
    classSize = defaultClassSize;
    statuses = Array(classSize + 1).fill("×");
    absencePreviousStatuses = Array(classSize + 1).fill("");
    clickStartStatuses.clear();
    renderButtons();
    scheduleCurrentCheckAutoSave();
  } else if (activeCheck && previousSelectedTags.join("\u0000") !== selectedTags.join("\u0000")) {
    scheduleCurrentCheckAutoSave();
  }
  renderTitleTemplateButtons();
  renderRecordTagChoices();
  renderRecordCardColorSelect(recordCardColorSelect?.value || "");
  renderCardColorManagerList();
  renderEnrollmentPeriodManagerList();
  updateEnrollmentPeriodNumberOptions();
  if (previousEnrollmentSignature !== JSON.stringify(enrollmentPeriods)) {
    if (!checkScreen.classList.contains("hidden")) renderButtons();
    updateHomeRecordViews();
    if (!recordsScreen.classList.contains("hidden")) renderAllRecords();
    if (!statisticsScreen.classList.contains("hidden")) {
      updateStatisticsSelectOptions();
      renderStatisticsResults();
    }
  }
  if (notify) showToast("設定を自動保存しました。");
  return true;
}

function goBackFromSettings() {
  if (!applyDraftSettings({ allowInvalidClassSize: false })) return;
  showScreen(settingsReturnScreen);
}

function setCheckEditorDetailsExpanded(expanded) {
  const isExpanded = Boolean(expanded);
  checkEditorDetails.classList.toggle("hidden", !isExpanded);
  toggleCheckEditorDetailsButton.setAttribute("aria-expanded", String(isExpanded));
  const label = `定型タイトルとタグを${isExpanded ? "隠す" : "表示"}`;
  toggleCheckEditorDetailsButton.setAttribute("aria-label", label);
  toggleCheckEditorDetailsButton.title = label;
  checkEditorDetailsToggleIcon.textContent = isExpanded ? "⌃" : "⌄";
}

function renderTitleTemplateButtons() {
  titleTemplateButtons.replaceChildren();
  for (const template of titleTemplates) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "template-button";
    button.textContent = template.title;
    if (template.cardColor) {
      button.style.backgroundColor = template.cardColor;
      button.style.borderColor = "#cbd5e1";
    }
    const associatedTagNames = template.tags.filter((tag) => tagNames.includes(tag));
    if (associatedTagNames.length) {
      button.title = `関連タグ：${associatedTagNames.join("・")}`;
      button.setAttribute("aria-label", `${template.title}。関連タグ：${associatedTagNames.join("、")}`);
    }
    button.addEventListener("click", () => {
      recordTitleInput.value = template.title;
      renderRecordCardColorSelect(template.cardColor || "");
      // 定型タイトルを選ぶと、そのタイトルに登録したタグへ切り替えます。
      // 反映後もチェック画面で自由に追加・解除できます。
      selectedTags = [...associatedTagNames];
      renderRecordTagChoices();
      recordTitleInput.dispatchEvent(new Event("input", { bubbles: true }));
      recordTitleInput.focus();
      showToast(associatedTagNames.length
        ? `「${template.title}」と関連タグを設定しました。`
        : `「${template.title}」を設定しました。`);
    });
    titleTemplateButtons.appendChild(button);
  }
  if (titleTemplates.length === 0) {
    const note = document.createElement("span");
    note.className = "muted-note";
    note.textContent = "設定画面で定型タイトルを登録できます。";
    titleTemplateButtons.appendChild(note);
  }
}

function renderRecordTagChoices() {
  recordTagChoices.replaceChildren();
  for (const tag of tagNames) {
    const label = document.createElement("label");
    label.className = "tag-choice";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = tag;
    input.checked = selectedTags.includes(tag);
    input.addEventListener("change", () => {
      if (input.checked && !selectedTags.includes(tag)) selectedTags.push(tag);
      if (!input.checked) selectedTags = selectedTags.filter((item) => item !== tag);
      updateSelectedTagCount();
      scheduleCurrentCheckAutoSave();
    });
    const text = document.createElement("span");
    text.textContent = tag;
    label.append(input, text);
    recordTagChoices.appendChild(label);
  }
  if (tagNames.length === 0) {
    const note = document.createElement("span");
    note.className = "muted-note";
    note.textContent = "設定画面でタグを登録できます。";
    recordTagChoices.appendChild(note);
  }
  updateSelectedTagCount();
}

function updateSelectedTagCount() {
  if (selectedTagCount) selectedTagCount.textContent = `${selectedTags.length}件選択中`;
  if (currentRecordTags) {
    const validTags = selectedTags.filter((tag) => tagNames.includes(tag));
    currentRecordTags.textContent = validTags.length ? `＃${validTags.join("・")}` : "";
    currentRecordTags.title = validTags.length ? `タグ：${validTags.join("・")}` : "";
    currentRecordTags.classList.toggle("is-empty", validTags.length === 0);
  }
}

function updateEnrollmentPeriodNumberOptions() {
  if (!enrollmentPeriodNumberInput) return;
  const previous = enrollmentPeriodNumberInput.value;
  enrollmentPeriodNumberInput.replaceChildren();
  for (let number = 1; number <= MAX_CLASS_SIZE; number += 1) {
    const option = document.createElement("option");
    option.value = String(number);
    option.textContent = `${number}番`;
    enrollmentPeriodNumberInput.appendChild(option);
  }
  enrollmentPeriodNumberInput.disabled = false;
  enrollmentPeriodNumberInput.value = [...enrollmentPeriodNumberInput.options].some((option) => option.value === previous)
    ? previous
    : enrollmentPeriodNumberInput.options[0]?.value || "1";
}

function renderEnrollmentPeriodManagerList() {
  if (!enrollmentPeriodManagerList) return;
  enrollmentPeriodManagerList.replaceChildren();
  if (!draftEnrollmentPeriods.length) {
    const empty = document.createElement("p");
    empty.className = "manager-empty";
    empty.textContent = "在籍期間はまだ登録されていません。";
    enrollmentPeriodManagerList.appendChild(empty);
    return;
  }

  const sorted = [...draftEnrollmentPeriods].sort((a, b) => a.number - b.number || a.startDate.localeCompare(b.startDate));
  for (const period of sorted) {
    const row = document.createElement("div");
    row.className = "manager-row enrollment-period-row";
    const name = document.createElement("strong");
    name.className = "manager-name enrollment-period-name";
    name.textContent = `${period.number}番`;

    const startWrap = document.createElement("label");
    startWrap.className = "enrollment-period-date-label";
    const startCaption = document.createElement("span");
    startCaption.textContent = "開始日";
    if (period.legacyStart) {
      const legacyText = document.createElement("span");
      legacyText.className = "enrollment-period-legacy-start";
      legacyText.textContent = "以前から";
      startWrap.append(startCaption, legacyText);
    } else {
      const startInput = document.createElement("input");
      startInput.type = "date";
      startInput.className = "enrollment-period-date-input";
      startInput.value = period.startDate;
      startInput.setAttribute("aria-label", `${period.number}番の在籍開始日`);
      startInput.addEventListener("change", () => {
        const candidate = { ...period, startDate: startInput.value, legacyStart: false };
        updateEnrollmentPeriodFromManager(period, candidate, startInput);
      });
      startWrap.append(startCaption, startInput);
    }

    const endWrap = document.createElement("label");
    endWrap.className = "enrollment-period-date-label";
    const endCaption = document.createElement("span");
    endCaption.textContent = "終了日";
    const endInput = document.createElement("input");
    endInput.type = "date";
    endInput.className = "enrollment-period-date-input";
    endInput.value = period.endDate || "";
    endInput.setAttribute("aria-label", `${period.number}番の在籍終了日。空欄は現在も在籍中`);
    endInput.title = "空欄の場合は、現在も在籍中として扱います。";
    endInput.addEventListener("change", () => {
      const candidate = { ...period, endDate: endInput.value };
      updateEnrollmentPeriodFromManager(period, candidate, endInput);
    });
    endWrap.append(endCaption, endInput);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "manager-action-button danger-action";
    remove.textContent = "削除";
    remove.setAttribute("aria-label", `${period.number}番の在籍期間を削除`);
    remove.addEventListener("click", () => {
      const startText = period.legacyStart ? "以前から" : formatEnrollmentDate(period.startDate);
      const endText = period.endDate ? formatEnrollmentDate(period.endDate) : "現在";
      const nextPeriods = draftEnrollmentPeriods.filter((item) => !(item.number === period.number && item.startDate === period.startDate && item.endDate === period.endDate));
      const newlyUncovered = records.filter((record) => Number(period.number) <= Number(record.classSize || 0)
        && isDateCoveredByEnrollmentPeriods(period.number, record.date, draftEnrollmentPeriods)
        && !isDateCoveredByEnrollmentPeriods(period.number, record.date, nextPeriods)).length;
      const remainingPeriods = nextPeriods.filter((item) => item.number === period.number).length;
      const effectNote = remainingPeriods === 0
        ? "この番号の在籍期間履歴がなくなるため、以後はすべての日付で在籍扱いに戻ります。"
        : `${newlyUncovered}件の記録が在籍期間外となり、提出人数・集計の対象から外れます。`;
      if (!window.confirm(`${period.number}番の在籍期間（${startText}～${endText}）を削除しますか？\n${effectNote}\n提出記録そのものは削除されません。`)) return;
      draftEnrollmentPeriods = nextPeriods;
      persistManagerChanges();
      showToast(`${period.number}番の在籍期間を削除しました。`);
    });

    row.append(name, startWrap, endWrap, remove);
    enrollmentPeriodManagerList.appendChild(row);
  }
}

function updateEnrollmentPeriodFromManager(original, candidate, inputElement) {
  if (!candidate.legacyStart && !isValidDateKey(candidate.startDate)) {
    inputElement.value = original[inputElement.getAttribute("aria-label").includes("開始日") ? "startDate" : "endDate"] || "";
    showToast("在籍開始日を正しく入力してください。");
    return;
  }
  if (candidate.endDate && !isValidDateKey(candidate.endDate)) {
    inputElement.value = original.endDate || "";
    showToast("在籍終了日を正しく入力してください。");
    return;
  }
  if (candidate.endDate && candidate.endDate < candidate.startDate) {
    inputElement.value = original[inputElement.getAttribute("aria-label").includes("開始日") ? "startDate" : "endDate"] || "";
    showToast("在籍終了日は開始日以降にしてください。");
    return;
  }

  const originalIndex = draftEnrollmentPeriods.findIndex((item) =>
    item.number === original.number && item.startDate === original.startDate && item.endDate === original.endDate
  );
  if (originalIndex < 0) return;
  const others = draftEnrollmentPeriods.filter((_, index) => index !== originalIndex);
  if (hasEnrollmentPeriodOverlap(others, candidate)) {
    inputElement.value = original[inputElement.getAttribute("aria-label").includes("開始日") ? "startDate" : "endDate"] || "";
    showToast("同じ出席番号の在籍期間が重なっています。期間が重ならないように設定してください。");
    return;
  }
  const nextPeriods = [...others, candidate];
  const newlyUncovered = records.filter((record) => Number(candidate.number) <= Number(record.classSize || 0)
    && isDateCoveredByEnrollmentPeriods(candidate.number, record.date, draftEnrollmentPeriods)
    && !isDateCoveredByEnrollmentPeriods(candidate.number, record.date, nextPeriods)).length;
  if (newlyUncovered > 0 && !window.confirm(`この変更により、${newlyUncovered}件の過去記録が在籍期間外となり、提出人数・集計の対象から外れます。記録自体は削除されません。変更しますか？`)) {
    inputElement.value = original[inputElement.getAttribute("aria-label").includes("開始日") ? "startDate" : "endDate"] || "";
    return;
  }
  draftEnrollmentPeriods[originalIndex] = candidate;
  persistManagerChanges();
  showToast(`${candidate.number}番の在籍期間を更新しました。`);
}

function addEnrollmentPeriodFromSettings() {
  const number = Number(enrollmentPeriodNumberInput?.value);
  const startDate = enrollmentPeriodStartDateInput?.value || "";
  const endDate = enrollmentPeriodEndDateInput?.value || "";
  if (!Number.isInteger(number) || number < 1 || number > MAX_CLASS_SIZE) {
    showToast("出席番号を選択してください。");
    return;
  }
  if (!isValidDateKey(startDate)) {
    showToast("在籍開始日を入力してください。");
    enrollmentPeriodStartDateInput?.focus();
    return;
  }
  if (endDate && !isValidDateKey(endDate)) {
    showToast("在籍終了日を正しく入力してください。空欄は現在も在籍中として登録します。");
    enrollmentPeriodEndDateInput?.focus();
    return;
  }
  if (endDate && endDate < startDate) {
    showToast("在籍終了日は在籍開始日以降にしてください。");
    enrollmentPeriodEndDateInput?.focus();
    return;
  }
  const candidate = { number, startDate, endDate, legacyStart: false };
  if (hasEnrollmentPeriodOverlap(draftEnrollmentPeriods, candidate)) {
    showToast(`${number}番の在籍期間が既存の期間と重なっています。先に既存期間の終了日を設定してください。`);
    return;
  }
  const nextPeriods = [...draftEnrollmentPeriods, candidate];
  const uncoveredRecords = countUncoveredRecordsForNumber(number, nextPeriods);
  if (uncoveredRecords > 0 && !window.confirm(`この番号には、今回の在籍期間にも既存の期間にも含まれない記録が${uncoveredRecords}件あります。これらの記録は削除されませんが、提出人数・集計の対象外になります。前の児童の期間がある場合は、続けてその期間も登録してください。続けますか？`)) return;
  draftEnrollmentPeriods.push(candidate);
  draftEnrollmentPeriods = normalizeEnrollmentPeriods(draftEnrollmentPeriods);
  persistManagerChanges();
  enrollmentPeriodEndDateInput.value = "";
  showToast(`${number}番の在籍期間を登録しました。過去の提出記録は残ります。`);
}

function persistManagerChanges() {
  const saved = applyDraftSettings({ allowInvalidClassSize: true });
  if (saved) {
    renderTemplateManagerList(templateManagerList, draftTitleTemplates);
    renderManagerList(tagManagerList, draftTagNames, "tag");
    renderCardColorManagerList();
    renderEnrollmentPeriodManagerList();
    updateEnrollmentPeriodNumberOptions();
  }
}

function moveTemplateManagerItem(index, direction) {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= draftTitleTemplates.length) return;
  const [item] = draftTitleTemplates.splice(index, 1);
  draftTitleTemplates.splice(nextIndex, 0, item);
  persistManagerChanges();
}

function renderTemplateManagerList(container, items) {
  container.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "manager-empty";
    empty.textContent = "登録はありません。下の欄から追加できます。";
    container.appendChild(empty);
    return;
  }

  items.forEach((template, index) => {
    const card = document.createElement("div");
    card.className = "template-manager-card";

    const row = document.createElement("div");
    row.className = "manager-row template-manager-row";
    const name = document.createElement("span");
    name.className = "manager-name";
    name.textContent = template.title;
    if (template.cardColor) {
      name.style.backgroundColor = template.cardColor;
      name.style.borderRadius = "5px";
      name.style.padding = "3px 6px";
    }

    const actions = document.createElement("div");
    actions.className = "manager-actions";

    const moveUp = document.createElement("button");
    moveUp.type = "button";
    moveUp.className = "manager-action-button move-action";
    moveUp.textContent = "↑";
    moveUp.title = "上へ移動";
    moveUp.setAttribute("aria-label", `${template.title}を上へ移動`);
    moveUp.disabled = index === 0;
    moveUp.addEventListener("click", () => moveTemplateManagerItem(index, -1));

    const moveDown = document.createElement("button");
    moveDown.type = "button";
    moveDown.className = "manager-action-button move-action";
    moveDown.textContent = "↓";
    moveDown.title = "下へ移動";
    moveDown.setAttribute("aria-label", `${template.title}を下へ移動`);
    moveDown.disabled = index === items.length - 1;
    moveDown.addEventListener("click", () => moveTemplateManagerItem(index, 1));

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "manager-action-button";
    edit.textContent = "名前変更";
    edit.addEventListener("click", () => {
      const nextName = window.prompt("新しい定型タイトルを入力してください（15文字以内）。", template.title);
      if (nextName === null) return;
      const trimmed = nextName.trim();
      if (!trimmed) { showToast("タイトルを入力してください。"); return; }
      if ([...trimmed].length > 15) { showToast("定型タイトルは15文字以内にしてください。"); return; }
      if (items.some((value, i) => i !== index && value.title === trimmed)) {
        showToast("同じタイトルがすでにあります。");
        return;
      }
      template.title = trimmed;
      persistManagerChanges();
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "manager-action-button danger-action";
    remove.textContent = "削除";
    remove.addEventListener("click", () => {
      if (!window.confirm(`定型タイトル「${template.title}」を削除しますか？`)) return;
      items.splice(index, 1);
      persistManagerChanges();
    });

    actions.append(moveUp, moveDown, edit, remove);
    row.append(name, actions);

    const colorArea = document.createElement("div");
    colorArea.className = "template-manager-color";
    const colorCaption = document.createElement("label");
    colorCaption.className = "template-manager-tags-caption";
    colorCaption.textContent = "カード色";
    const colorSelect = document.createElement("select");
    colorSelect.className = "template-card-color-select";
    populateCardColorSelect(colorSelect, template.cardColor || "");
    colorSelect.addEventListener("change", () => {
      template.cardColor = normalizeCardColor(colorSelect.value);
      persistManagerChanges();
      showToast(`「${template.title}」のカード色を保存しました。`);
    });
    colorArea.append(colorCaption, colorSelect);

    const tagArea = document.createElement("div");
    tagArea.className = "template-manager-tags";
    const tagCaption = document.createElement("span");
    tagCaption.className = "template-manager-tags-caption";
    tagCaption.textContent = "関連タグ";
    tagArea.appendChild(tagCaption);

    if (draftTagNames.length === 0) {
      const emptyTags = document.createElement("span");
      emptyTags.className = "muted-note";
      emptyTags.textContent = "タグが登録されていません。";
      tagArea.appendChild(emptyTags);
    } else {
      const choices = document.createElement("div");
      choices.className = "template-manager-tag-choices";
      for (const tag of draftTagNames) {
        const label = document.createElement("label");
        label.className = "template-manager-tag-choice";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = template.tags.includes(tag);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked && !template.tags.includes(tag)) template.tags.push(tag);
          if (!checkbox.checked) template.tags = template.tags.filter((item) => item !== tag);
          const saved = applyDraftSettings({ allowInvalidClassSize: true });
          if (saved) {
            showToast(`「${template.title}」の関連タグを保存しました。`);
          } else {
            checkbox.checked = !checkbox.checked;
          }
        });
        const text = document.createElement("span");
        text.textContent = tag;
        label.append(checkbox, text);
        choices.appendChild(label);
      }
      tagArea.appendChild(choices);
    }

    card.append(row, colorArea, tagArea);
    container.appendChild(card);
  });
}

function renderCardColorManagerList() {
  if (!cardColorManagerList) return;
  cardColorManagerList.replaceChildren();
  for (const color of draftCardColors) {
    const chip = document.createElement("div");
    chip.className = "card-color-manager-chip";
    const swatch = document.createElement("span");
    swatch.className = "card-color-swatch";
    swatch.style.backgroundColor = color.value;
    const name = document.createElement("span");
    name.className = "card-color-manager-name";
    name.textContent = color.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "card-color-remove";
    const isDefault = DEFAULT_CARD_COLORS.some((item) => item.value === color.value);
    remove.textContent = isDefault ? "標準" : "削除";
    remove.disabled = isDefault;
    remove.title = isDefault ? "標準色は削除できません" : "追加した色を削除";
    remove.addEventListener("click", () => {
      const inUseByTemplate = draftTitleTemplates.some((item) => item.cardColor === color.value);
      const inUseByRecord = records.some((item) => item.cardColor === color.value);
      const inUseNow = recordCardColorSelect?.value === color.value;
      if (inUseByTemplate || inUseByRecord || inUseNow) {
        showToast("この色は定型タイトルまたは記録で使用中のため削除できません。");
        return;
      }
      draftCardColors = draftCardColors.filter((item) => item.value !== color.value);
      persistManagerChanges();
    });
    chip.append(swatch, name, remove);
    cardColorManagerList.appendChild(chip);
  }
}

function moveManagerItem(items, index, direction, container, kind) {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= items.length) return;
  const [item] = items.splice(index, 1);
  items.splice(nextIndex, 0, item);
  renderManagerList(container, items, kind);
  persistManagerChanges();
}

function renderManagerList(container, items, kind) {
  container.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "manager-empty";
    empty.textContent = "登録はありません。下の欄から追加できます。";
    container.appendChild(empty);
    return;
  }
  items.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "manager-row";
    const name = document.createElement("span");
    name.className = "manager-name";
    name.textContent = item;
    const actions = document.createElement("div");
    actions.className = "manager-actions";

    const moveUp = document.createElement("button");
    moveUp.type = "button";
    moveUp.className = "manager-action-button move-action";
    moveUp.textContent = "↑";
    moveUp.title = "上へ移動";
    moveUp.setAttribute("aria-label", `${item}を上へ移動`);
    moveUp.disabled = index === 0;
    moveUp.addEventListener("click", () => moveManagerItem(items, index, -1, container, kind));

    const moveDown = document.createElement("button");
    moveDown.type = "button";
    moveDown.className = "manager-action-button move-action";
    moveDown.textContent = "↓";
    moveDown.title = "下へ移動";
    moveDown.setAttribute("aria-label", `${item}を下へ移動`);
    moveDown.disabled = index === items.length - 1;
    moveDown.addEventListener("click", () => moveManagerItem(items, index, 1, container, kind));

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "manager-action-button";
    edit.textContent = "名前変更";
    edit.addEventListener("click", () => {
      const nextName = window.prompt("新しい名前を入力してください。", item);
      if (nextName === null) return;
      const trimmed = nextName.trim();
      if (!trimmed) { showToast("名前を入力してください。"); return; }
      if (items.some((value, i) => i !== index && value === trimmed)) { showToast("同じ名前がすでにあります。"); return; }
      items[index] = trimmed;
      if (kind === "tag") {
        selectedTags = selectedTags.map((tag) => tag === item ? trimmed : tag);
        draftTitleTemplates.forEach((template) => {
          template.tags = template.tags.map((tag) => tag === item ? trimmed : tag);
        });
        renderRecordTagChoices();
        if (settingsReturnScreen === "check") scheduleCurrentCheckAutoSave();
      }
      renderManagerList(container, items, kind);
      persistManagerChanges();
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "manager-action-button danger-action";
    remove.textContent = "削除";
    remove.addEventListener("click", () => {
      if (!window.confirm(`「${item}」を削除しますか？`)) return;
      items.splice(index, 1);
      if (kind === "tag") {
        selectedTags = selectedTags.filter((tag) => tag !== item);
        draftTitleTemplates.forEach((template) => {
          template.tags = template.tags.filter((tag) => tag !== item);
        });
        renderRecordTagChoices();
        if (settingsReturnScreen === "check") scheduleCurrentCheckAutoSave();
      }
      renderManagerList(container, items, kind);
      persistManagerChanges();
    });
    actions.append(moveUp, moveDown, edit, remove);
    row.append(name, actions);
    container.appendChild(row);
  });
}

function addManagerItem(input, items, container, kind) {
  const value = input.value.trim();
  if (!value) { showToast("追加する名前を入力してください。"); input.focus(); return; }
  if (items.includes(value)) { showToast("同じ名前がすでにあります。"); input.focus(); return; }
  if (items.length >= 30) { showToast("登録できる数は30件までです。"); return; }
  items.push(value);
  input.value = "";
  renderManagerList(container, items, kind);
  persistManagerChanges();
}

function formatDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getTodayDateKey() {
  const today = new Date();
  return formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
}

function toFullWidthDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) + 0xFEE0));
}

function japaneseEraLabel(year) {
  if (year >= 2019) return `令和${toFullWidthDigits(year - 2018)}年`;
  if (year >= 1989) return `平成${toFullWidthDigits(year - 1988)}年`;
  if (year >= 1926) return `昭和${toFullWidthDigits(year - 1925)}年`;
  if (year >= 1912) return `大正${toFullWidthDigits(year - 1911)}年`;
  if (year >= 1868) return `明治${toFullWidthDigits(year - 1867)}年`;
  return "";
}

function setRecordDate(dateKey, { userChange = false } = {}) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey || "");
  if (!match) return;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return;
  // 保存時に使いやすいISO形式をdata-date-keyに保持し、画面には日本語で表示します。
  recordDateInput.dataset.dateKey = dateKey;
  recordDateInput.value = `${year}年${month}月${day}日`;
  recordDateInput.setAttribute("aria-label", `記録日：${year}年${month}月${day}日。カレンダーから変更できます。`);
  if (checkScreen && !checkScreen.classList.contains("hidden")) {
    // 記録日が変わると在籍期間の操作可否も変わるため、番号ボタンと人数を更新します。
    renderButtons();
    if (userChange || currentCheckTouched) scheduleCurrentCheckAutoSave();
  }
}

function openRecordDatePicker() {
  const currentKey = recordDateInput.dataset.dateKey || getTodayDateKey();
  const [year, month] = currentKey.split("-").map(Number);
  datePickerYear = year;
  datePickerMonth = month - 1;
  renderRecordDatePicker();
  recordDatePicker.classList.remove("hidden");
  recordDateInput.setAttribute("aria-expanded", "true");
}

function closeRecordDatePicker() {
  recordDatePicker.classList.add("hidden");
  recordDateInput.setAttribute("aria-expanded", "false");
}

function renderRecordDatePicker() {
  const firstDay = new Date(datePickerYear, datePickerMonth, 1).getDay();
  const daysInMonth = new Date(datePickerYear, datePickerMonth + 1, 0).getDate();
  const todayKey = getTodayDateKey();
  const selectedKey = recordDateInput.dataset.dateKey || "";
  const era = japaneseEraLabel(datePickerYear);
  recordDateMonthLabel.textContent = `${datePickerYear}年${era ? `（${era}）` : ""}${datePickerMonth + 1}月`;
  recordDateCalendarGrid.replaceChildren();

  ["日", "月", "火", "水", "木", "金", "土"].forEach((label) => {
    const weekday = document.createElement("div");
    weekday.className = "record-date-weekday";
    weekday.textContent = label;
    recordDateCalendarGrid.appendChild(weekday);
  });

  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  for (let cell = 0; cell < totalCells; cell += 1) {
    const day = cell - firstDay + 1;
    if (day < 1 || day > daysInMonth) {
      const blank = document.createElement("div");
      blank.className = "record-date-blank";
      blank.setAttribute("aria-hidden", "true");
      recordDateCalendarGrid.appendChild(blank);
      continue;
    }
    const key = formatDateKey(datePickerYear, datePickerMonth, day);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "record-date-day";
    button.textContent = String(day);
    button.setAttribute("aria-label", `${datePickerYear}年${datePickerMonth + 1}月${day}日`);
    if (key === todayKey) button.classList.add("is-today");
    if (key === selectedKey) button.classList.add("is-selected");
    button.setAttribute("aria-pressed", String(key === selectedKey));
    button.addEventListener("click", () => {
      setRecordDate(key, { userChange: true });
      closeRecordDatePicker();
    });
    recordDateCalendarGrid.appendChild(button);
  }
}

function moveRecordDatePickerMonth(amount) {
  datePickerMonth += amount;
  if (datePickerMonth < 0) { datePickerMonth = 11; datePickerYear -= 1; }
  if (datePickerMonth > 11) { datePickerMonth = 0; datePickerYear += 1; }
  renderRecordDatePicker();
}

function jumpRecordDatePickerToToday() {
  const todayKey = getTodayDateKey();
  setRecordDate(todayKey, { userChange: true });
  const [year, month] = todayKey.split("-").map(Number);
  datePickerYear = year;
  datePickerMonth = month - 1;
  closeRecordDatePicker();
}

function jumpCalendarToToday() {
  const today = new Date();
  calendarYear = today.getFullYear();
  calendarMonth = today.getMonth();
  // 月だけでなく今日を選択し、左側の記録表示も今日に切り替えます。
  selectCalendarDate(getTodayDateKey());
}

function renderCalendar() {
  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const today = new Date();
  calendarMonthLabel.textContent = `${calendarYear}年${calendarMonth + 1}月`;
  calendarGrid.replaceChildren();

  const recordCountsByDate = new Map();
  for (const record of records) {
    recordCountsByDate.set(record.date, (recordCountsByDate.get(record.date) || 0) + 1);
  }

  ["日", "月", "火", "水", "木", "金", "土"].forEach((day) => {
    const label = document.createElement("div");
    label.className = "calendar-weekday";
    label.textContent = day;
    calendarGrid.appendChild(label);
  });

  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  for (let cell = 0; cell < totalCells; cell += 1) {
    const day = cell - firstDay + 1;
    if (day < 1 || day > daysInMonth) {
      const blank = document.createElement("div");
      blank.className = "calendar-blank";
      calendarGrid.appendChild(blank);
      continue;
    }
    const key = formatDateKey(calendarYear, calendarMonth, day);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    if (key === formatDateKey(today.getFullYear(), today.getMonth(), today.getDate())) button.classList.add("is-today");
    if (key === selectedCalendarDate) button.classList.add("is-selected");
    button.setAttribute("aria-label", `${calendarYear}年${calendarMonth + 1}月${day}日${recordCountsByDate.has(key) ? `、記録${recordCountsByDate.get(key)}件` : "、記録なし"}を選択`);
    button.setAttribute("aria-pressed", String(key === selectedCalendarDate));

    const dayNumber = document.createElement("span");
    dayNumber.className = "calendar-day-number";
    dayNumber.textContent = String(day);
    button.appendChild(dayNumber);

    const recordCount = recordCountsByDate.get(key) || 0;
    if (recordCount > 0) {
      const marker = document.createElement("span");
      marker.className = "calendar-record-count";
      const dot = document.createElement("i");
      dot.className = "calendar-record-dot";
      const count = document.createElement("small");
      count.textContent = `${recordCount}件`;
      marker.append(dot, count);
      button.appendChild(marker);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "calendar-record-spacer";
      spacer.setAttribute("aria-hidden", "true");
      button.appendChild(spacer);
    }
    button.addEventListener("click", () => selectCalendarDate(key));
    calendarGrid.appendChild(button);
  }
}

function selectCalendarDate(dateKey) {
  selectedCalendarDate = dateKey;
  const [, month, day] = dateKey.split("-").map(Number);
  recentTitle.textContent = `${month}月${day}日の記録`;
  backToRecentButton.classList.remove("hidden");
  updateHomeRecordViews();
  renderCalendar();
}

function showRecentRecords() {
  selectedCalendarDate = "";
  recentTitle.textContent = "最近の記録";
  backToRecentButton.classList.add("hidden");
  updateHomeRecordViews();
  renderCalendar();
}

// ---------- 画面操作 ----------

recordDateInput.addEventListener("click", () => {
  if (recordDatePicker.classList.contains("hidden")) openRecordDatePicker();
  else closeRecordDatePicker();
});
document.getElementById("recordDatePreviousMonth").addEventListener("click", () => moveRecordDatePickerMonth(-1));
document.getElementById("recordDateNextMonth").addEventListener("click", () => moveRecordDatePickerMonth(1));
document.getElementById("recordDateTodayButton").addEventListener("click", jumpRecordDatePickerToToday);
document.addEventListener("pointerdown", (event) => {
  if (!recordDateEntry.contains(event.target)) closeRecordDatePicker();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !recordDatePicker.classList.contains("hidden")) {
    closeRecordDatePicker();
    recordDateInput.focus();
  }
});

document.getElementById("newRecordButton").addEventListener("click", openNewCheck);
document.getElementById("openStatisticsButton").addEventListener("click", openStatisticsScreen);
document.getElementById("backFromStatisticsButton").addEventListener("click", () => showScreen("home"));
document.getElementById("personalStatsTab").addEventListener("click", () => setStatisticsMode("personal"));
document.getElementById("classStatsTab").addEventListener("click", () => setStatisticsMode("class"));
statsStudentSelect.addEventListener("change", renderStatisticsResults);
statsPersonalTitleFilter.addEventListener("change", renderStatisticsResults);
statsClassTitleSelect.addEventListener("change", renderStatisticsResults);
personalStatsGoalInput.addEventListener("change", () => saveStatisticsGoal("personal"));
personalStatsGoalBasis.addEventListener("change", () => saveStatisticsGoal("personal"));
classStatsGoalInput.addEventListener("change", () => saveStatisticsGoal("class"));
classStatsGoalBasis.addEventListener("change", () => saveStatisticsGoal("class"));
statsTagMatchOrButton.addEventListener("click", () => setStatisticsTagMode("or"));
statsTagMatchAndButton.addEventListener("click", () => setStatisticsTagMode("and"));
statsStartDate.addEventListener("change", () => setStatisticsPeriod(statsStartDate.value, statsEndDate.value, ""));
statsEndDate.addEventListener("change", () => setStatisticsPeriod(statsStartDate.value, statsEndDate.value, ""));
for (const button of statsPeriodPresetButtons) {
  button.addEventListener("click", () => applyStatisticsPeriodPreset(button.dataset.statPeriod));
}
document.getElementById("openRecordsButton").addEventListener("click", openRecordsScreen);
document.getElementById("openDataManagementButton").addEventListener("click", openDataManagementScreen);
document.getElementById("backFromDataButton").addEventListener("click", () => showScreen("home"));
document.getElementById("exportCsvButton").addEventListener("click", exportRecordsCsv);
document.getElementById("exportFullBackupButton").addEventListener("click", () => downloadFullBackup());
if (storageWarningBackupButton) storageWarningBackupButton.addEventListener("click", () => downloadFullBackup());
deletePreviousSchoolYearRecordsButton.addEventListener("click", () => {
  const cutoff = getPreviousAcademicYearCutoffKey();
  deleteRecordsForPeriod("0000-01-01", cutoff, `${formatDateKeyForDisplay(cutoff)}まで`);
});
deleteRecordsStartDate.addEventListener("change", updatePeriodDeletePreviews);
deleteRecordsEndDate.addEventListener("change", updatePeriodDeletePreviews);
deleteCustomPeriodRecordsButton.addEventListener("click", () => {
  updatePeriodDeletePreviews();
  if (deleteCustomPeriodRecordsButton.disabled) return;
  deleteRecordsForPeriod(deleteRecordsStartDate.value, deleteRecordsEndDate.value,
    `${formatDateKeyForDisplay(deleteRecordsStartDate.value)}〜${formatDateKeyForDisplay(deleteRecordsEndDate.value)}`);
});
csvImportFileInput.addEventListener("change", handleCsvFileSelection);
csvImportMode.addEventListener("change", renderCsvImportPreview);
applyCsvImportButton.addEventListener("click", applyCsvImport);
jsonRestoreFileInput.addEventListener("change", handleJsonRestoreFileSelection);
applyJsonRestoreButton.addEventListener("click", applyFullJsonRestore);
document.getElementById("backToHomeFromRecords").addEventListener("click", () => showScreen("home"));
document.getElementById("backToHomeFromCheck").addEventListener("click", () => leaveCheckScreen("home"));
backToSearchFromCheck.addEventListener("click", () => leaveCheckScreen("records"));
recordSearchTitle.addEventListener("input", () => renderAllRecords(true));
recordSearchDate.addEventListener("change", () => renderAllRecords(true));
recordSearchNumber.addEventListener("input", () => {
  updateStudentStatusFilterEnabled();
  renderAllRecords(true);
});
recordSearchStatus.addEventListener("change", () => renderAllRecords(true));
recordSortSelect.addEventListener("change", () => renderAllRecords(true));
let recordListResizeFrame = 0;
window.addEventListener("resize", () => {
  if (recordsScreen.classList.contains("hidden")) return;
  if (recordListResizeFrame) cancelAnimationFrame(recordListResizeFrame);
  recordListResizeFrame = requestAnimationFrame(() => {
    recordListResizeFrame = 0;
    renderAllRecords();
  });
});
tagMatchOrButton.addEventListener("click", () => setTagSearchMode("or"));
tagMatchAndButton.addEventListener("click", () => setTagSearchMode("and"));
document.getElementById("clearRecordSearchButton").addEventListener("click", clearRecordSearch);
recordTitleInput.addEventListener("input", scheduleCurrentCheckAutoSave);
recordCardColorSelect.addEventListener("change", scheduleCurrentCheckAutoSave);
document.getElementById("backFromSettingsButton").addEventListener("click", goBackFromSettings);
settingsButtons.forEach((button) => button.addEventListener("click", openSettings));
backToRecentButton.addEventListener("click", showRecentRecords);
document.getElementById("previousMonthButton").addEventListener("click", () => {
  calendarMonth -= 1;
  if (calendarMonth < 0) { calendarMonth = 11; calendarYear -= 1; }
  renderCalendar();
});
document.getElementById("nextMonthButton").addEventListener("click", () => {
  calendarMonth += 1;
  if (calendarMonth > 11) { calendarMonth = 0; calendarYear += 1; }
  renderCalendar();
});
document.getElementById("todayMonthButton").addEventListener("click", jumpCalendarToToday);

displayModeButton.addEventListener("click", () => {
  const nextMode = !compactMode;
  const saved = saveSettings({ classSize: defaultClassSize, soundEnabled, soundVolume, compactMode: nextMode, titleTemplates, tagNames, cardColors, statisticsGoals: cloneStatisticsGoals(), enrollmentPeriods: cloneEnrollmentPeriods() });
  compactMode = nextMode;
  applyDisplayMode();
  if (saved) showToast(compactMode ? "コンパクト表示に切り替えました" : "標準表示に切り替えました");
});

voiceButton.addEventListener("click", () => {
  if (isListening || isStarting) {
    stopListening();
  } else {
    if (soundEnabled) void unlockSound();
    startListening();
  }
});

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (applyDraftSettings({ allowInvalidClassSize: false })) showScreen(settingsReturnScreen);
});

classSizeInput.addEventListener("input", () => classSizeInput.setCustomValidity(""));
classSizeInput.addEventListener("change", () => applyDraftSettings({ allowInvalidClassSize: false }));
soundEnabledInput.addEventListener("change", () => {
  updateSoundControls();
  applyDraftSettings({ allowInvalidClassSize: true });
});
soundVolumeInput.addEventListener("input", () => {
  updateSoundControls();
  applyDraftSettings({ allowInvalidClassSize: true });
});
document.getElementById("addTemplateButton").addEventListener("click", () => {
  const value = templateAddInput.value.trim();
  if (!value) { showToast("追加するタイトルを入力してください。"); templateAddInput.focus(); return; }
  if ([...value].length > 15) { showToast("定型タイトルは15文字以内にしてください。"); templateAddInput.focus(); return; }
  if (draftTitleTemplates.some((item) => item.title === value)) { showToast("同じタイトルがすでにあります。"); templateAddInput.focus(); return; }
  if (draftTitleTemplates.length >= 30) { showToast("定型タイトルは30件まで登録できます。"); return; }
  draftTitleTemplates.push({ title: value, tags: [], cardColor: "" });
  templateAddInput.value = "";
  persistManagerChanges();
});
document.getElementById("addEnrollmentPeriodButton").addEventListener("click", addEnrollmentPeriodFromSettings);
enrollmentPeriodEndDateInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); addEnrollmentPeriodFromSettings(); }
});
enrollmentPeriodStartDateInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); addEnrollmentPeriodFromSettings(); }
});
document.getElementById("addCardColorButton").addEventListener("click", () => {
  const name = cardColorNameInput.value.trim();
  const value = normalizeCardColor(cardColorValueInput.value);
  if (!name) { showToast("色の名前を入力してください。"); cardColorNameInput.focus(); return; }
  if ([...name].length > 10) { showToast("背景色の名前は10文字以内にしてください。"); cardColorNameInput.focus(); return; }
  if (!value) { showToast("色を選択してください。"); return; }
  if (draftCardColors.length >= MAX_CARD_COLORS) { showToast(`背景色は${MAX_CARD_COLORS}色まで登録できます。`); return; }
  if (draftCardColors.some((item) => item.value === value)) { showToast("同じ色がすでに登録されています。"); return; }
  if (draftCardColors.some((item) => item.name === name)) { showToast("同じ色の名前がすでに登録されています。"); return; }
  draftCardColors.push({ name: [...name].slice(0, 10).join(""), value });
  cardColorNameInput.value = "";
  persistManagerChanges();
  showToast(`背景色「${name}」を追加しました。`);
});
cardColorNameInput.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); document.getElementById("addCardColorButton").click(); } });
document.getElementById("addTagButton").addEventListener("click", () => addManagerItem(tagAddInput, draftTagNames, tagManagerList, "tag"));
templateAddInput.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); document.getElementById("addTemplateButton").click(); } });
tagAddInput.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); document.getElementById("addTagButton").click(); } });

document.getElementById("deleteAllRecordsButton").addEventListener("click", () => {
  if (!records.length) { showToast("削除する記録はありません。"); return; }
  if (!window.confirm(`保存されている${records.length}件の記録をすべて削除しますか？\n設定内容は削除されません。この操作は取り消せません。`)) return;
  if (!persistRecords([])) return;
  records = [];
  currentRecordId = null;
  lastSavedCurrentFingerprint = "";
  currentCheckTouched = false;
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  if (settingsReturnScreen === "check") {
    recordTitleInput.value = "";
    selectedTags = [];
    statuses = Array(classSize + 1).fill("×");
    absencePreviousStatuses = Array(classSize + 1).fill("");
    setRecordDate(getTodayDateKey());
    renderButtons();
    renderRecordTagChoices();
    if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
  }
  updateHomeRecordViews();
  renderCalendar();
  showToast("記録データだけを削除しました。設定は残っています。");
});

document.getElementById("resetSettingsButton").addEventListener("click", () => {
  if (!window.confirm("学級人数・音・表示・定型タイトル・タグ・背景色の設定を初期設定に戻しますか？\n在籍期間の履歴と保存済みの提出記録は維持されます。記録に設定済みの背景色も維持されます。")) return;
  draftTitleTemplates = cloneTitleTemplates(DEFAULT_TITLE_TEMPLATES);
  draftTagNames = [...DEFAULT_TAGS];
  draftCardColors = cloneCardColors(DEFAULT_CARD_COLORS);
  // 在籍期間の履歴は過去の記録の集計結果にも関わるため、一般設定の初期化では保持します。
  draftEnrollmentPeriods = cloneEnrollmentPeriods(enrollmentPeriods);
  classSizeInput.value = String(DEFAULT_CLASS_SIZE);
  soundEnabledInput.checked = DEFAULT_SOUND_ENABLED;
  soundVolumeInput.value = String(DEFAULT_SOUND_VOLUME);
  compactMode = false;
  const oldDefaultSize = defaultClassSize;
  if (!applyDraftSettings({ allowInvalidClassSize: false })) return;
  if (settingsReturnScreen === "check" && !currentRecordId && oldDefaultSize !== defaultClassSize) scheduleCurrentCheckAutoSave();
  updateSoundControls();
  applyDisplayMode();
  showToast("設定を初期状態に戻しました。在籍期間の履歴と記録は残っています。");
});

previewSoundButton.addEventListener("click", async () => {
  const previewEnabled = soundEnabledInput.checked;
  const previewVolume = Number(soundVolumeInput.value);
  if (!previewEnabled) return;
  const ready = await unlockSound();
  if (ready) playFeedbackSound("success", true, previewVolume);
});

function flushAllAutoSaves() {
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  // 設定画面を開いている場合だけ、画面上の設定値を保存します。
  if (!settingsScreen.classList.contains("hidden")) {
    applyDraftSettings({ allowInvalidClassSize: true });
  }
  window.clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  // チェック画面で作業中の場合だけ、現在の記録を保存します。
  const activeCheck = !checkScreen.classList.contains("hidden") ||
    (!settingsScreen.classList.contains("hidden") && settingsReturnScreen === "check");
  if (activeCheck) persistCurrentCheck();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushAllAutoSaves();
});

window.addEventListener("pagehide", () => {
  flushAllAutoSaves();
  try { recognition?.abort(); } catch (_) { /* no-op */ }
  cleanupAudioResources();
});

window.addEventListener("beforeunload", () => {
  flushAllAutoSaves();
  try { recognition?.abort(); } catch (_) { /* no-op */ }
  cleanupAudioResources();
});

document.addEventListener("click", (event) => {
  const modeButton = event.target.closest("[data-quick-edit-mode]");
  if (!modeButton) return;
  const scope = getQuickEditScopeFromButton(modeButton);
  setQuickEditMode(modeButton.dataset.quickEditMode, scope);
});

toggleCheckEditorDetailsButton.addEventListener("click", () => {
  const willOpen = checkEditorDetails.classList.contains("hidden");
  setCheckEditorDetailsExpanded(willOpen);
});

// トップ画面の主要ボタンは「提出率集計」ボタンの実際の縦横比を基準に統一します。
// 各ボタンの高さはCSS側の既存値を維持し、幅だけを比率から計算します。
function syncHomeActionButtonRatios() {
  const referenceButton = document.getElementById("openStatisticsButton");
  if (!referenceButton) return;

  const referenceRect = referenceButton.getBoundingClientRect();
  if (referenceRect.width <= 0 || referenceRect.height <= 0) return;

  const ratio = referenceRect.width / referenceRect.height;
  // 新規作成ボタンはタイトル横に配置するため、右側の操作ボタン幅同期から除外します。
  const targetButtons = [
    document.getElementById("openRecordsButton"),
    document.getElementById("openDataManagementButton")
  ].filter(Boolean);

  targetButtons.forEach((button) => {
    const buttonHeight = button.getBoundingClientRect().height;
    if (buttonHeight <= 0) return;
    const targetWidth = Math.round(buttonHeight * ratio * 100) / 100;
    button.style.width = `${targetWidth}px`;
    button.style.minWidth = `${targetWidth}px`;
    button.style.flex = "0 0 auto";
  });
}

setVoiceUi(false);
window.addEventListener("resize", () => {
  hideTagsThatDoNotFit(recentList);
  requestAnimationFrame(fitRecentRecordListToAvailableHeight);
  requestAnimationFrame(syncHomeActionButtonRatios);
});
// レイアウト確定後に一度適用し、基準ボタンのサイズが変わった場合も追従します。
requestAnimationFrame(syncHomeActionButtonRatios);
if ("ResizeObserver" in window) {
  const homeActionRatioObserver = new ResizeObserver(() => {
    requestAnimationFrame(syncHomeActionButtonRatios);
  });
  const ratioReference = document.getElementById("openStatisticsButton");
  if (ratioReference) homeActionRatioObserver.observe(ratioReference);
}
if (document.fonts?.ready) {
  document.fonts.ready.then(() => requestAnimationFrame(syncHomeActionButtonRatios));
}
soundEnabledInput.checked = soundEnabled;
soundVolumeInput.value = String(soundVolume);
updateSoundControls();
renderQuickEditModeControls();
applyDisplayMode();
renderButtons();
renderTitleTemplateButtons();
renderRecordTagChoices();
setCheckEditorDetailsExpanded(false);
updateStudentStatusFilterEnabled();
updateTagSearchModeUi();
renderStatistics();
showRecentRecords();
setRecordDate(getTodayDateKey());
renderCalendar();
refreshStorageUsageDisplay();
updatePeriodDeletePreviews();
setVoiceStatus("音声入力を開始できます。");
setVoiceRecognition("認識結果：まだありません");
if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
