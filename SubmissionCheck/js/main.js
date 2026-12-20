"use strict";

// 連続音声認識版：音声認識を一度起動し、continuous=true で複数の番号を受け取ります。
// 音量監視・診断ログ・録音キューは使わず、認識結果を直接番号へ変換します。

const STORAGE_KEY = "submissionCheckerSettings_v1";
const DEFAULT_CLASS_SIZE = 25;
const MIN_CLASS_SIZE = 1;
const MAX_CLASS_SIZE = 45;
const RESTART_DELAY_MS = 200;
const MAX_NETWORK_ERRORS = 3;
const DEFAULT_SOUND_ENABLED = true;
const DEFAULT_SOUND_VOLUME = 35;

const numberGrid = document.getElementById("numberGrid");
const submittedCount = document.getElementById("submittedCount");
const completeCount = document.getElementById("completeCount");
const otherCount = document.getElementById("otherCount");
const notSubmittedCount = document.getElementById("notSubmittedCount");
const progressFill = document.getElementById("progressFill");
const progressTrack = progressFill.parentElement;
const settingsDialog = document.getElementById("settingsDialog");
const settingsForm = document.getElementById("settingsForm");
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
const settingsButton = document.getElementById("openSettings");
const displayModeButton = document.getElementById("toggleDisplayMode");
const displayModeButtonText = document.getElementById("displayModeButtonText");

const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;

const savedSettings = loadSettings();
let classSize = savedSettings.classSize;
let soundEnabled = savedSettings.soundEnabled;
let soundVolume = savedSettings.soundVolume;
let compactMode = savedSettings.compactMode;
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

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    const savedSize = Number(saved.classSize);
    const savedVolume = Number(saved.soundVolume);
    const validSize = Number.isInteger(savedSize) && savedSize >= MIN_CLASS_SIZE && savedSize <= MAX_CLASS_SIZE;
    const validVolume = Number.isFinite(savedVolume) && savedVolume >= 0 && savedVolume <= 100;

    return {
      classSize: validSize ? savedSize : DEFAULT_CLASS_SIZE,
      soundEnabled: typeof saved.soundEnabled === "boolean" ? saved.soundEnabled : DEFAULT_SOUND_ENABLED,
      soundVolume: validVolume ? Math.round(savedVolume) : DEFAULT_SOUND_VOLUME,
      compactMode: typeof saved.compactMode === "boolean" ? saved.compactMode : false
    };
  } catch (error) {
    console.warn("設定を読み込めませんでした。初期設定で起動します。", error);
  }
  return {
    classSize: DEFAULT_CLASS_SIZE,
    soundEnabled: DEFAULT_SOUND_ENABLED,
    soundVolume: DEFAULT_SOUND_VOLUME,
    compactMode: false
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
    if (changedNumbers.length > 0) updateSummary();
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
  settingsButton.disabled = true;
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
    settingsButton.disabled = false;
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
  settingsButton.disabled = true;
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
  settingsButton.disabled = false;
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
  document.querySelector(".app").classList.toggle("is-compact", compactMode);
  displayModeButton.setAttribute("aria-pressed", String(compactMode));
  displayModeButton.setAttribute(
    "aria-label",
    compactMode ? "標準表示に切り替える" : "コンパクト表示に切り替える"
  );
  displayModeButtonText.textContent = compactMode ? "標準表示" : "コンパクト表示";
}

// ---------- 画面操作 ----------

displayModeButton.addEventListener("click", () => {
  const nextMode = !compactMode;
  const saved = saveSettings({
    classSize,
    soundEnabled,
    soundVolume,
    compactMode: nextMode
  });
  // 保存に失敗しても、この画面内では切り替えられるようにします。
  compactMode = nextMode;
  applyDisplayMode();
  if (saved) showToast(compactMode ? "コンパクト表示に切り替えました" : "標準表示に切り替えました");
});

voiceButton.addEventListener("click", () => {
  if (isListening || isStarting) {
    stopListening();
  } else {
    // ユーザー操作の直後に音声出力を許可しておくと、認識結果が届いたときに再生できます。
    if (soundEnabled) void unlockSound();
    startListening();
  }
});

settingsButton.addEventListener("click", () => {
  if (isListening || isStarting || isStopping) return;
  classSizeInput.value = String(classSize);
  soundEnabledInput.checked = soundEnabled;
  soundVolumeInput.value = String(soundVolume);
  updateSoundControls();
  settingsDialog.showModal();
});

document.getElementById("cancelSettings").addEventListener("click", () => settingsDialog.close());

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const newSize = Number(classSizeInput.value);
  const newSoundEnabled = soundEnabledInput.checked;
  const newSoundVolume = Number(soundVolumeInput.value);

  if (!Number.isInteger(newSize) || newSize < MIN_CLASS_SIZE || newSize > MAX_CLASS_SIZE) {
    classSizeInput.setCustomValidity("1〜45の整数を入力してください。");
    classSizeInput.reportValidity();
    return;
  }
  classSizeInput.setCustomValidity("");

  const sizeChanged = newSize !== classSize;
  const nextSettings = {
    classSize: newSize,
    soundEnabled: newSoundEnabled,
    soundVolume: newSoundVolume,
    compactMode
  };
  if (!saveSettings(nextSettings)) return;

  classSize = newSize;
  soundEnabled = newSoundEnabled;
  soundVolume = newSoundVolume;

  if (sizeChanged) {
    statuses = Array(classSize + 1).fill("×");
    clickStartStatuses.clear();
    renderButtons();
  }

  settingsDialog.close();
  showToast(sizeChanged ? `学級の人数を${classSize}人に設定しました` : "設定を保存しました");
});

classSizeInput.addEventListener("input", () => classSizeInput.setCustomValidity(""));
soundEnabledInput.addEventListener("change", updateSoundControls);
soundVolumeInput.addEventListener("input", updateSoundControls);
previewSoundButton.addEventListener("click", async () => {
  const previewEnabled = soundEnabledInput.checked;
  const previewVolume = Number(soundVolumeInput.value);
  if (!previewEnabled) return;
  const ready = await unlockSound();
  if (ready) playFeedbackSound("success", true, previewVolume);
});

window.addEventListener("beforeunload", () => {
  try { recognition?.abort(); } catch (_) { /* no-op */ }
  cleanupAudioResources();
});

setVoiceUi(false);
soundEnabledInput.checked = soundEnabled;
soundVolumeInput.value = String(soundVolume);
updateSoundControls();
applyDisplayMode();
renderButtons();
setVoiceStatus("音声入力を開始できます。");
setVoiceRecognition("認識結果：まだありません");
