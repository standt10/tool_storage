"use strict";

// 連続音声認識版：音声認識を一度起動し、continuous=true で複数の番号を受け取ります。
// 音量監視・診断ログ・録音キューは使わず、認識結果を直接番号へ変換します。

const STORAGE_KEY = "submissionCheckerSettings_v1";
const RECORDS_STORAGE_KEY = "submissionCheckerRecords_v1";
const DEFAULT_CLASS_SIZE = 25;
const MIN_CLASS_SIZE = 1;
const MAX_CLASS_SIZE = 45;
const RESTART_DELAY_MS = 200;
const MAX_NETWORK_ERRORS = 3;
const DEFAULT_SOUND_ENABLED = true;
const DEFAULT_SOUND_VOLUME = 35;
const DEFAULT_TITLE_TEMPLATES = [
  { title: "漢字ドリル", tags: ["ドリル", "もじ", "宿題"] },
  { title: "計算ドリル", tags: ["ドリル", "宿題"] },
  { title: "音読カード", tags: ["音読", "提出物", "宿題"] },
  { title: "自主学習ノート", tags: ["提出物", "宿題"] }
];
const DEFAULT_TAGS = ["音読", "ドリル", "もじ", "提出物", "宿題", "その他"];

const numberGrid = document.getElementById("numberGrid");
const submittedCount = document.getElementById("submittedCount");
const completeCount = document.getElementById("completeCount");
const otherCount = document.getElementById("otherCount");
const notSubmittedCount = document.getElementById("notSubmittedCount");
const progressFill = document.getElementById("progressFill");
const progressTrack = progressFill.parentElement;
const appRoot = document.getElementById("appRoot");
const homeScreen = document.getElementById("homeScreen");
const checkScreen = document.getElementById("checkScreen");
const settingsScreen = document.getElementById("settingsScreen");
const recordsScreen = document.getElementById("recordsScreen");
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
const allRecordsTotal = document.getElementById("allRecordsTotal");
const settingsForm = document.getElementById("settingsForm");
const settingsButtons = document.querySelectorAll("[data-open-settings]");
const recordTitleInput = document.getElementById("recordTitleInput");
const recordDateInput = document.getElementById("recordDateInput");
const recordDateEntry = document.getElementById("recordDateEntry");
const openRecordDatePickerButton = document.getElementById("openRecordDatePicker");
const recordDatePicker = document.getElementById("recordDatePicker");
const recordDateMonthLabel = document.getElementById("recordDateMonthLabel");
const recordDateCalendarGrid = document.getElementById("recordDateCalendarGrid");
const titleTemplateButtons = document.getElementById("titleTemplateButtons");
const recordTagChoices = document.getElementById("recordTagChoices");
const selectedTagCount = document.getElementById("selectedTagCount");
const templateManagerList = document.getElementById("templateManagerList");
const tagManagerList = document.getElementById("tagManagerList");
const templateAddInput = document.getElementById("templateAddInput");
const tagAddInput = document.getElementById("tagAddInput");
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
let draftTitleTemplates = cloneTitleTemplates(titleTemplates);
let draftTagNames = [...tagNames];
let selectedTags = [];
let records = loadRecords();
let currentRecordId = null;
let autoSaveTimer = null;
let lastSavedCurrentFingerprint = "";
let currentCheckTouched = false;
let datePickerYear = new Date().getFullYear();
let datePickerMonth = new Date().getMonth();
let settingsReturnScreen = "home";
let checkReturnScreen = "home";
let selectedCalendarDate = "";
let selectedSearchTags = new Set();
let tagSearchMode = "or";
let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();
let statuses = Array(classSize + 1).fill("×");
const clickStartStatuses = new Map();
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

function cloneTitleTemplates(items) {
  return items.map((item) => ({
    title: item.title,
    tags: [...item.tags]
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
      return { title, tags: migratedTags.filter((tag) => allowedTags.includes(tag)) };
    }

    if (!raw || typeof raw !== "object" || typeof raw.title !== "string") return null;
    const title = raw.title.trim();
    if (!title) return null;
    const tags = Array.isArray(raw.tags)
      ? [...new Set(raw.tags.filter((tag) => typeof tag === "string" && allowedTags.includes(tag)))]
      : (defaultByTitle.get(title) || []).filter((tag) => allowedTags.includes(tag));
    return { title, tags };
  }).filter(Boolean);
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
      tagNames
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
    tagNames: [...DEFAULT_TAGS]
  };
}

function saveSettings(nextSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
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
  for (let number = 1; number <= size; number += 1) {
    const value = raw.status && raw.status[number];
    status[number] = ["○", "×", "△"].includes(value) ? value : "×";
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
    return true;
  } catch (error) {
    console.error("記録を保存できませんでした。", error);
    showToast("保存できませんでした。ブラウザの保存容量を確認してください。");
    return false;
  }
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

function currentRecordPayload() {
  const date = recordDateInput.dataset.dateKey || "";
  if (!isValidDateKey(date)) return null;
  // タイトルが空欄でも、同じ日付で重複しない仮タイトルを自動生成します。
  // 既存記録を編集中は自分自身を番号判定から除外し、同じIDを更新します。
  const title = recordTitleInput.value.trim() || createDefaultRecordTitle(date, currentRecordId);

  const status = {};
  for (let number = 1; number <= classSize; number += 1) {
    status[number] = ["○", "×", "△"].includes(statuses[number]) ? statuses[number] : "×";
  }
  return {
    date,
    title,
    classSize,
    tags: [...new Set(selectedTags.filter((tag) => tagNames.includes(tag)))],
    status
  };
}

function recordFingerprint(record) {
  return JSON.stringify({
    date: record.date,
    title: record.title,
    classSize: record.classSize,
    tags: record.tags,
    status: record.status
  });
}

// 現在のチェックを保存します。音声認識は止めず、同じIDの記録を更新します。
function persistCurrentCheck({ notify = false } = {}) {
  const payload = currentRecordPayload();
  if (!payload) return false;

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

  if (!persistRecords(nextRecords)) return false;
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
  // 新規画面を開いただけで、何も操作していない場合は空の記録を作りません。
  if (!currentCheckTouched && !currentRecordId) {
    if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
    return false;
  }
  const payload = currentRecordPayload();
  if (!payload) {
    if (autoSaveNote) autoSaveNote.textContent = "記録日を確認してください。";
    return false;
  }
  return persistCurrentCheck();
}

function leaveCheckScreen() {
  const changed = flushCurrentCheckAutoSave();
  if (isListening || isStarting || isStopping) stopListening("画面を移動しました。音声入力を停止しました。");
  const hadSavedRecord = Boolean(currentRecordId);
  const hadChanges = currentCheckTouched;
  const destination = checkReturnScreen;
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
    visibleRecords = records
      .filter((record) => record.date === selectedCalendarDate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const [, month, day] = selectedCalendarDate.split("-").map(Number);
    recentTitle.textContent = `${month}月${day}日の記録`;
    recentSubtitle.textContent = `${visibleRecords.length}件の記録`;
    backToRecentButton.classList.remove("hidden");
  } else {
    visibleRecords = [...records]
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 5);
    recentTitle.textContent = "最近の記録";
    recentSubtitle.textContent = total ? `新しい順に${visibleRecords.length}件を表示` : "新しい記録を5件表示します。";
    backToRecentButton.classList.add("hidden");
  }

  renderRecentRecords(visibleRecords, selectedCalendarDate ? "この日の記録はまだありません" : "記録はまだありません", "recent");
}

function renderRecentRecords(items, emptyMessage, listKind = "recent") {
  const container = listKind === "pinned"
    ? document.getElementById("pinnedList")
    : (listKind === "all" ? allRecordsList : recentList);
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
    return;
  }

  for (const record of items) {
    const item = document.createElement("article");
    item.className = "saved-record-item";

    const content = document.createElement("button");
    content.type = "button";
    content.className = "saved-record-content saved-record-open";
    content.setAttribute("aria-label", `${record.title}を開いて編集`);
    content.addEventListener("click", () => openSavedRecord(record.id, listKind === "all" ? "records" : "home"));

    const title = document.createElement("span");
    title.className = "saved-record-title";
    const dateLabel = document.createElement("span");
    dateLabel.className = "saved-record-date-label";
    dateLabel.textContent = formatDateTitlePrefix(record.date);
    const titleName = document.createElement("span");
    titleName.className = "saved-record-name";
    titleName.textContent = record.title;
    title.append(dateLabel, titleName);
    const counts = { "○": 0, "△": 0, "×": 0 };
    for (let number = 1; number <= record.classSize; number += 1) {
      counts[record.status[number]] = (counts[record.status[number]] || 0) + 1;
    }
    const meta = document.createElement("span");
    meta.className = "saved-record-meta";
    meta.textContent = `○ ${counts["○"]}　△ ${counts["△"]}　× ${counts["×"]}`;
    content.append(title, meta);
    if (record.tags.length) {
      const tags = document.createElement("span");
      tags.className = "saved-record-tags";
      tags.textContent = `タグ：${record.tags.join("・")}`;
      content.appendChild(tags);
    }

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
    item.append(content, actions);
    container.appendChild(item);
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
      renderAllRecords();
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
      // 当時の学級人数に存在しない番号は、その記録の検索対象外です。
      if (studentNumber > record.classSize) return false;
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
  renderAllRecords();
}

function renderAllRecords() {
  if (!allRecordsList) return;
  const filtered = getFilteredRecords();
  allRecordsTotal.textContent = `${records.length}件`;
  recordSearchResultCount.textContent = `${filtered.length}件`;
  const numberText = recordSearchNumber.value.trim();
  const activeFilters = [
    recordSearchTitle.value.trim() ? "タイトル" : "",
    recordSearchDate.value ? "日付" : "",
    numberText ? `${numberText}番` : "",
    numberText && recordSearchStatus.value !== "any" ? ({ "×": "未提出", "○": "期限内", "△": "期限後" }[recordSearchStatus.value] || "提出状況") : "",
    selectedSearchTags.size ? `タグ${selectedSearchTags.size}件（${tagSearchMode.toUpperCase()}）` : ""
  ].filter(Boolean);
  const invalidNumber = numberText && (!Number.isInteger(Number(numberText)) || Number(numberText) < MIN_CLASS_SIZE || Number(numberText) > MAX_CLASS_SIZE);
  recordSearchSummary.textContent = invalidNumber
    ? "出席番号は1〜45の整数で指定してください。"
    : (activeFilters.length
      ? `${activeFilters.join("・")}で絞り込み中。タイトルを押すと編集できます。`
      : "タイトル・日付・出席番号・タグで検索できます。タイトルを押すと編集できます。");
  renderRecentRecords(filtered, records.length ? "条件に一致する記録はありません" : "保存した記録はまだありません", "all");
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
  renderAllRecords();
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
  clickStartStatuses.clear();
  selectedTags = source.tags.filter((tag) => tagNames.includes(tag));
  recordTitleInput.value = source.title;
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
  for (let number = 1; number <= classSize; number += 1) {
    statuses[number] = record.status[number] || "×";
  }
  selectedTags = [...record.tags];
  recordTitleInput.value = record.title;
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

  for (let number = 1; number <= classSize; number += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `number-button ${statusClass(statuses[number])}`;
    button.textContent = String(number);
    button.dataset.number = String(number);
    button.setAttribute("aria-label", `${number}番、${statusLabel(statuses[number])}`);
    button.setAttribute("aria-pressed", String(statuses[number] !== "×"));
    button.addEventListener("click", (event) => handleNumberClick(event, number, button));
    numberGrid.appendChild(button);
  }
  updateSummary();
}

function statusClass(status) {
  if (status === "○") return "status-○";
  if (status === "△") return "status-△";
  return "status-×";
}

function statusLabel(status) {
  if (status === "○") return "提出済み";
  if (status === "△") return "期限後提出・その他";
  return "未提出";
}

function handleNumberClick(event, number, button) {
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
  button.classList.remove("status-○", "status-×", "status-△");
  button.classList.add(statusClass(statuses[number]));
  button.setAttribute("aria-label", `${number}番、${statusLabel(statuses[number])}`);
  button.setAttribute("aria-pressed", String(statuses[number] !== "×"));
}

function updateSummary() {
  let complete = 0;
  let other = 0;
  let notSubmitted = 0;

  for (let number = 1; number <= classSize; number += 1) {
    if (statuses[number] === "○") complete += 1;
    else if (statuses[number] === "△") other += 1;
    else notSubmitted += 1;
  }

  const submitted = complete + other;
  const rate = classSize === 0 ? 0 : (submitted / classSize) * 100;
  submittedCount.textContent = `提出 ${submitted} / ${classSize}人`;
  completeCount.textContent = `○ ${complete}人`;
  otherCount.textContent = `△ ${other}人`;
  notSubmittedCount.textContent = `× ${notSubmitted}人`;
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

  const validNumbers = [...new Set(selected.numbers)].filter((number) =>
    Number.isInteger(number) && number >= 1 && number <= classSize &&
    numberGrid.querySelector(`[data-number="${number}"]`)
  );

  // すでに黄色の番号は除き、実際に色が変わる番号だけを反映・カウントします。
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
      setVoiceStatus(`${changedNumbers.join("・")}番の色を変更しました。続けて読み上げてください。`);
      playSuccessSounds(changedNumbers.length);
    } else {
      setVoiceStatus(`${validNumbers.join("・")}番はすでに黄色です。`);
    }
  } else {
    setVoiceRecognition(`認識結果：「${rawTranscript}」→ 対象の番号なし`);
    setVoiceStatus("現在の学級人数に含まれない番号でした。");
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

function showScreen(screenName) {
  homeScreen.classList.toggle("hidden", screenName !== "home");
  checkScreen.classList.toggle("hidden", screenName !== "check");
  recordsScreen.classList.toggle("hidden", screenName !== "records");
  settingsScreen.classList.toggle("hidden", screenName !== "settings");
  if (screenName === "check") {
    applyDisplayMode();
    requestAnimationFrame(() => numberGrid.focus?.());
  }
  if (screenName === "home") {
    updateHomeRecordViews();
    renderCalendar();
  }
  if (screenName === "records") {
    renderRecordTagSearchChoices();
    renderAllRecords();
  }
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
  clickStartStatuses.clear();
  selectedTags = [];
  recordTitleInput.value = "";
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
  if (!checkScreen.classList.contains("hidden")) flushCurrentCheckAutoSave();
  settingsReturnScreen = checkScreen.classList.contains("hidden") ? "home" : "check";
  draftTitleTemplates = cloneTitleTemplates(titleTemplates);
  draftTagNames = [...tagNames];
  classSizeInput.value = String(defaultClassSize);
  soundEnabledInput.checked = soundEnabled;
  soundVolumeInput.value = String(soundVolume);
  renderTemplateManagerList(templateManagerList, draftTitleTemplates);
  renderManagerList(tagManagerList, draftTagNames, "tag");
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
    tagNames: [...draftTagNames]
  };
  if (!saveSettings(nextSettings)) return false;

  defaultClassSize = nextClassSize;
  soundEnabled = nextSettings.soundEnabled;
  soundVolume = nextSettings.soundVolume;
  titleTemplates = cloneTitleTemplates(draftTitleTemplates);
  tagNames = [...draftTagNames];
  const previousSelectedTags = [...selectedTags];
  selectedTags = selectedTags.filter((tag) => tagNames.includes(tag));
  const activeCheck = settingsReturnScreen === "check";
  if (sizeChanged && activeCheck && !currentRecordId) {
    classSize = defaultClassSize;
    statuses = Array(classSize + 1).fill("×");
    clickStartStatuses.clear();
    renderButtons();
    scheduleCurrentCheckAutoSave();
  } else if (activeCheck && previousSelectedTags.join("\u0000") !== selectedTags.join("\u0000")) {
    scheduleCurrentCheckAutoSave();
  }
  renderTitleTemplateButtons();
  renderRecordTagChoices();
  if (notify) showToast("設定を自動保存しました。");
  return true;
}

function goBackFromSettings() {
  if (!applyDraftSettings({ allowInvalidClassSize: false })) return;
  showScreen(settingsReturnScreen);
}

function renderTitleTemplateButtons() {
  titleTemplateButtons.replaceChildren();
  for (const template of titleTemplates) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "template-button";
    button.textContent = template.title;
    const associatedTagNames = template.tags.filter((tag) => tagNames.includes(tag));
    if (associatedTagNames.length) {
      button.title = `関連タグ：${associatedTagNames.join("・")}`;
      button.setAttribute("aria-label", `${template.title}。関連タグ：${associatedTagNames.join("、")}`);
    }
    button.addEventListener("click", () => {
      recordTitleInput.value = template.title;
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
  selectedTagCount.textContent = `${selectedTags.length}件選択中`;
}

function persistManagerChanges() {
  const saved = applyDraftSettings({ allowInvalidClassSize: true });
  if (saved) {
    renderTemplateManagerList(templateManagerList, draftTitleTemplates);
    renderManagerList(tagManagerList, draftTagNames, "tag");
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
      const nextName = window.prompt("新しい定型タイトルを入力してください。", template.title);
      if (nextName === null) return;
      const trimmed = nextName.trim();
      if (!trimmed) { showToast("タイトルを入力してください。"); return; }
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

    card.append(row, tagArea);
    container.appendChild(card);
  });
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
  if (checkScreen && !checkScreen.classList.contains("hidden") && (userChange || currentCheckTouched)) scheduleCurrentCheckAutoSave();
}

function openRecordDatePicker() {
  const currentKey = recordDateInput.dataset.dateKey || getTodayDateKey();
  const [year, month] = currentKey.split("-").map(Number);
  datePickerYear = year;
  datePickerMonth = month - 1;
  renderRecordDatePicker();
  recordDatePicker.classList.remove("hidden");
  recordDateInput.setAttribute("aria-expanded", "true");
  openRecordDatePickerButton.setAttribute("aria-expanded", "true");
}

function closeRecordDatePicker() {
  recordDatePicker.classList.add("hidden");
  recordDateInput.setAttribute("aria-expanded", "false");
  openRecordDatePickerButton.setAttribute("aria-expanded", "false");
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
openRecordDatePickerButton.addEventListener("click", () => {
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
    openRecordDatePickerButton.focus();
  }
});

document.getElementById("newRecordButton").addEventListener("click", openNewCheck);
document.getElementById("openRecordsButton").addEventListener("click", openRecordsScreen);
document.getElementById("backToHomeFromRecords").addEventListener("click", () => showScreen("home"));
document.getElementById("backToHomeFromCheck").addEventListener("click", leaveCheckScreen);
recordSearchTitle.addEventListener("input", renderAllRecords);
recordSearchDate.addEventListener("change", renderAllRecords);
recordSearchNumber.addEventListener("input", () => {
  updateStudentStatusFilterEnabled();
  renderAllRecords();
});
recordSearchStatus.addEventListener("change", renderAllRecords);
recordSortSelect.addEventListener("change", renderAllRecords);
tagMatchOrButton.addEventListener("click", () => setTagSearchMode("or"));
tagMatchAndButton.addEventListener("click", () => setTagSearchMode("and"));
document.getElementById("clearRecordSearchButton").addEventListener("click", clearRecordSearch);
recordTitleInput.addEventListener("input", scheduleCurrentCheckAutoSave);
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
  const saved = saveSettings({ classSize: defaultClassSize, soundEnabled, soundVolume, compactMode: nextMode, titleTemplates, tagNames });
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
  if (draftTitleTemplates.some((item) => item.title === value)) { showToast("同じタイトルがすでにあります。"); templateAddInput.focus(); return; }
  if (draftTitleTemplates.length >= 30) { showToast("定型タイトルは30件まで登録できます。"); return; }
  draftTitleTemplates.push({ title: value, tags: [] });
  templateAddInput.value = "";
  persistManagerChanges();
});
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
  if (!window.confirm("学級人数・音・表示・定型タイトル・タグを初期設定に戻しますか？\n保存済みの提出記録は削除されません。")) return;
  draftTitleTemplates = cloneTitleTemplates(DEFAULT_TITLE_TEMPLATES);
  draftTagNames = [...DEFAULT_TAGS];
  classSizeInput.value = String(DEFAULT_CLASS_SIZE);
  soundEnabledInput.checked = DEFAULT_SOUND_ENABLED;
  soundVolumeInput.value = String(DEFAULT_SOUND_VOLUME);
  compactMode = false;
  const oldDefaultSize = defaultClassSize;
  if (!applyDraftSettings({ allowInvalidClassSize: false })) return;
  if (settingsReturnScreen === "check" && !currentRecordId && oldDefaultSize !== defaultClassSize) scheduleCurrentCheckAutoSave();
  updateSoundControls();
  applyDisplayMode();
  showToast("設定だけを初期状態に戻しました。記録は残っています。");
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

setVoiceUi(false);
soundEnabledInput.checked = soundEnabled;
soundVolumeInput.value = String(soundVolume);
updateSoundControls();
applyDisplayMode();
renderButtons();
renderTitleTemplateButtons();
renderRecordTagChoices();
updateStudentStatusFilterEnabled();
updateTagSearchModeUi();
showRecentRecords();
setRecordDate(getTodayDateKey());
renderCalendar();
setVoiceStatus("音声入力を開始できます。");
setVoiceRecognition("認識結果：まだありません");
if (autoSaveNote) autoSaveNote.textContent = "未変更です。";
