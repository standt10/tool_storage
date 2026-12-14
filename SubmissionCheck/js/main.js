"use strict";

// 設定だけを保存します。提出状況は保存せず、起動するたびに全員「×」に戻します。
const STORAGE_KEY = "submissionCheckerSettings_v1";
const DEFAULT_CLASS_SIZE = 25;
const MIN_CLASS_SIZE = 1;
const MAX_CLASS_SIZE = 45;

const numberGrid = document.getElementById("numberGrid");
const submittedCount = document.getElementById("submittedCount");
const completeCount = document.getElementById("completeCount");
const otherCount = document.getElementById("otherCount");
const notSubmittedCount = document.getElementById("notSubmittedCount");
const progressFill = document.getElementById("progressFill");
const settingsDialog = document.getElementById("settingsDialog");
const settingsForm = document.getElementById("settingsForm");
const classSizeInput = document.getElementById("classSizeInput");
const toast = document.getElementById("toast");
const voiceButton = document.getElementById("voiceButton");
const voiceButtonText = document.getElementById("voiceButtonText");
const voiceStatus = document.getElementById("voiceStatus");

let classSize = loadClassSize();
let statuses = Array(classSize + 1).fill("×");
const clickStartStatuses = new Map();
let toastTimer = null;

// 音声認識は「1発話＝1セッション」。前の発話の認識結果を次へ持ち越しません。
let recognition = null;
let isListening = false;
let recognitionRunning = false;
let restartTimer = null;
let activeSessionId = 0;
let userStoppedRecognition = false;
let fatalSpeechError = "";
let consecutiveNetworkErrors = 0;
let lastRecognitionMessage = "";
const RESTART_DELAY_MS = 0; // 認識終了後、余分な待ち時間を入れず次の聞き取りを開始
const INVALID_STATE_RETRY_DELAY_MS = 60; // Chromeがまだ切替中の場合だけ短く再試行
const MAX_NETWORK_RETRIES = 3;

function loadClassSize() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const value = Number(saved?.classSize);
    if (Number.isInteger(value) && value >= MIN_CLASS_SIZE && value <= MAX_CLASS_SIZE) return value;
  } catch (error) {
    console.warn("設定を読み込めませんでした。初期人数で起動します。", error);
  }
  return DEFAULT_CLASS_SIZE;
}

function saveClassSize(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ classSize: value }));
    return true;
  } catch (error) {
    console.error("設定を保存できませんでした。", error);
    showToast("設定を保存できませんでした");
    return false;
  }
}

function renderButtons() {
  numberGrid.replaceChildren();
  numberGrid.style.setProperty("--grid-rows", String(Math.ceil(classSize / 5)));
  for (let number = 1; number <= classSize; number += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "number-button";
    button.textContent = String(number);
    button.dataset.number = String(number);
    button.classList.add(statusClass(statuses[number]));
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
  // シングルクリックは灰色⇄黄色、ダブルクリックは灰色⇄緑色。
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
  progressFill.parentElement.setAttribute("aria-valuenow", String(Math.round(rate)));
  progressFill.parentElement.setAttribute("aria-valuemin", "0");
  progressFill.parentElement.setAttribute("aria-valuemax", "100");
}

function speechErrorMessage(error) {
  const messages = {
    "not-allowed": "マイクの使用が拒否されました。Chromeのサイト設定でマイクを許可してください。",
    "service-not-allowed": "音声認識サービスが許可されていません。Chromeの設定やネットワーク制限を確認してください。",
    "audio-capture": "マイクが見つからないか、他のアプリが使用中です。Windowsの入力デバイスを確認してください。",
    "network": "音声認識サービスに接続できません。インターネット接続を確認してください。",
    "no-speech": "声を検出できませんでした。結果をリセットして、次の番号を待っています。",
    "language-not-supported": "日本語の音声認識が利用できません。",
    "phrases-not-supported": "この音声認識サービスは文脈ヒントに対応していません。",
    "aborted": "音声認識を終了しました。"
  };
  return messages[error] || `音声認識エラー：${error}`;
}

function initializeSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceStatus.textContent = "このChromeでは音声認識APIを利用できません。Chromeを最新版にして再度お試しください。";
    return;
  }

  function setListeningUi(listening) {
    voiceButton.classList.toggle("is-listening", listening);
    voiceButtonText.textContent = listening ? "音声入力を停止" : "音声入力を開始";
  }

  function finishListening(message) {
    isListening = false;
    recognitionRunning = false;
    recognition = null;
    activeSessionId += 1; // 古いセッションから遅れて届くイベントを無効化
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    setListeningUi(false);
    if (message) voiceStatus.textContent = message;
  }

  function scheduleNextSession(delayMs = RESTART_DELAY_MS) {
    if (!isListening || userStoppedRecognition || restartTimer !== null) return;
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      if (isListening && !userStoppedRecognition && !recognitionRunning) {
        startRecognitionSession();
      }
    }, delayMs);
  }

  function startRecognitionSession() {
    if (!isListening || userStoppedRecognition || recognitionRunning) return;

    let session;
    try {
      session = new SpeechRecognition();
    } catch (error) {
      finishListening(`音声認識を準備できませんでした（${error.name}）。`);
      console.error("SpeechRecognition creation failed:", error);
      return;
    }

    const sessionId = ++activeSessionId;
    let stopRequested = false;
    let finalResultReceived = false;
    let sessionError = "";
    let processedFinalIndexes = new Set();

    function stopThisSession() {
      if (stopRequested || sessionId !== activeSessionId) return;
      stopRequested = true;
      try {
        session.stop();
      } catch (error) {
        if (error.name !== "InvalidStateError") console.warn("SpeechRecognition.stop() failed:", error);
      }
    }

    recognition = session;
    session.lang = "ja-JP";
    session.continuous = false;
    session.interimResults = true; // 途中経過は表示だけに使い、色は確定結果で変更
    session.maxAlternatives = 5;

    session.onstart = () => {
      if (sessionId !== activeSessionId) return;
      recognitionRunning = true;
      setListeningUi(true);
      voiceStatus.textContent = lastRecognitionMessage
        ? `${lastRecognitionMessage} 次の番号を待っています。`
        : `聞き取り中です。1〜${classSize}の番号を1つずつ読み上げてください。番号の間を少し空けてください。「番」は不要です。`;
    };

    session.onspeechstart = () => {
      if (sessionId !== activeSessionId) return;
      voiceStatus.textContent = "声を検出しました。番号を聞き取っています…";
    };

    session.onresult = (event) => {
      if (sessionId !== activeSessionId) return;

      const foundNumbers = [];
      const rejected = [];

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result || result.length === 0) continue;

        if (!result.isFinal) {
          const interimText = result[0]?.transcript?.trim();
          if (interimText) {
            const interimNumbers = extractAttendanceNumbers(interimText);
            voiceStatus.textContent = interimNumbers.length
              ? `聞き取り中：「${interimNumbers.join("、")}」`
              : "聞き取り中（1〜45の番号を判定しています）";
          }
          continue;
        }

        if (processedFinalIndexes.has(index)) continue;
        processedFinalIndexes.add(index);
        finalResultReceived = true;

        const chosen = chooseAttendanceNumbers(result);
        if (!chosen || chosen.valid.length === 0) {
          const raw = chosen?.transcript || result[0]?.transcript || "（認識結果なし）";
          rejected.push(`番号を認識できませんでした：「${raw}」`);
          continue;
        }

        for (const number of chosen.valid) foundNumbers.push(number);
      }

      if (foundNumbers.length > 0) {
        const uniqueNumbers = [...new Set(foundNumbers)];
        for (const number of uniqueNumbers) {
          // 音声入力は常に黄色にする。いったん黄色になった番号は、後続セッションで戻さない。
          statuses[number] = "○";
          const button = numberGrid.querySelector(`[data-number="${number}"]`);
          if (button) updateButton(button, number);
        }
        updateSummary();
        consecutiveNetworkErrors = 0;
        lastRecognitionMessage = `${uniqueNumbers.join("、")}番を黄色にしました。`;
        voiceStatus.textContent = `${lastRecognitionMessage} 次の番号を待っています。`;
      } else if (rejected.length > 0) {
        // 数字がなかった発話は破棄。次の発話に文字列や数字を引き継がない。
        lastRecognitionMessage = rejected.join(" / ");
        voiceStatus.textContent = `${lastRecognitionMessage} 内容をリセットして、次の番号を待っています。`;
      }

      // 確定結果を受け取ったら、この発話のセッションを閉じる。
      if (finalResultReceived) stopThisSession();
    };

    session.onspeechend = () => {
      if (sessionId !== activeSessionId || !isListening || userStoppedRecognition) return;
      // 発話が切れた時点で音声取得を止める。確定結果が届いた後に色を変更する。
      voiceStatus.textContent = "発話の終わりを検出しました。番号を確定しています…";
      stopThisSession();
    };

    session.onnomatch = () => {
      if (sessionId !== activeSessionId) return;
      sessionError = "no-match";
      voiceStatus.textContent = "番号として認識できませんでした。結果をリセットして次の番号を待ちます。";
    };

    session.onerror = (event) => {
      if (sessionId !== activeSessionId) return;
      const error = event.error || "unknown";
      if (error === "aborted" && (stopRequested || userStoppedRecognition)) return;

      sessionError = error;
      if (error === "no-speech") {
        voiceStatus.textContent = "声を検出できませんでした。結果をリセットして次の番号を待っています。";
        return;
      }
      if (error === "network") {
        consecutiveNetworkErrors += 1;
        voiceStatus.textContent = `音声認識サービスとの接続に失敗しました（${consecutiveNetworkErrors}/${MAX_NETWORK_RETRIES}）。再接続します…`;
        return;
      }
      if (["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported", "phrases-not-supported"].includes(error)) {
        fatalSpeechError = speechErrorMessage(error);
        voiceStatus.textContent = fatalSpeechError;
        return;
      }
      voiceStatus.textContent = speechErrorMessage(error);
      console.warn("SpeechRecognition error:", error, event.message || "");
    };

    session.onend = () => {
      if (sessionId !== activeSessionId) return;
      recognitionRunning = false;
      if (recognition === session) recognition = null;

      if (!isListening || userStoppedRecognition) {
        finishListening("音声入力を停止しました。");
        return;
      }

      if (fatalSpeechError) {
        finishListening(fatalSpeechError);
        return;
      }

      if (consecutiveNetworkErrors >= MAX_NETWORK_RETRIES) {
        finishListening("音声認識サービスに接続できませんでした。ネットワークを確認してから再試行してください。");
        return;
      }

      if (!finalResultReceived && sessionError !== "no-speech" && sessionError !== "no-match") {
        voiceStatus.textContent = "認識結果を受け取れませんでした。内容をリセットして次の番号を待っています。";
      } else if (!finalResultReceived && !sessionError) {
        voiceStatus.textContent = "聞き取れませんでした。内容をリセットして次の番号を待っています。";
      }

      // 新しいSpeechRecognitionオブジェクトを作るため、前の発話の認識文字列は残らない。
      scheduleNextSession();
    };

    try {
      session.start();
    } catch (error) {
      recognitionRunning = false;
      if (recognition === session) recognition = null;
      if (error.name === "InvalidStateError") {
        voiceStatus.textContent = "音声認識を切り替えています。少し待ってください…";
        scheduleNextSession(INVALID_STATE_RETRY_DELAY_MS);
      } else {
        finishListening(`音声認識を開始できませんでした（${error.name}）。`);
        console.error("SpeechRecognition.start() failed:", error);
      }
    }
  }

  voiceButton.addEventListener("click", () => {
    if (isListening) {
      isListening = false;
      userStoppedRecognition = true;
      if (restartTimer !== null) {
        window.clearTimeout(restartTimer);
        restartTimer = null;
      }
      voiceStatus.textContent = "音声入力を停止しています…";
      if (recognition && recognitionRunning) {
        try {
          recognition.stop();
        } catch (error) {
          finishListening("音声入力を停止しました。");
        }
      } else {
        finishListening("音声入力を停止しました。");
      }
      return;
    }

    if (!window.isSecureContext) {
      voiceStatus.textContent = "安全な接続ではありません。Live Serverの http://127.0.0.1 または http://localhost で開いてください。";
      return;
    }

    isListening = true;
    userStoppedRecognition = false;
    fatalSpeechError = "";
    consecutiveNetworkErrors = 0;
    lastRecognitionMessage = "";
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    setListeningUi(true);
    voiceStatus.textContent = `音声認識を開始しています。1〜${classSize}の番号を1つずつ読み上げてください。`;
    startRecognitionSession();
  });
}

function chooseAttendanceNumbers(result) {
  let best = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let index = 0; index < result.length; index += 1) {
    const alternative = result[index];
    const transcript = (alternative?.transcript || "").trim();
    if (!transcript) continue;

    const parsed = extractAttendanceNumbers(transcript);
    const valid = parsed.filter((number) => Number.isInteger(number) && number >= 1 && number <= classSize);
    const confidence = Number(alternative.confidence) || 0;
    const score = valid.length * 100 + confidence * 10;

    if (score > bestScore) {
      bestScore = score;
      best = { transcript, valid };
    }
  }
  return best;
}

// 音声認識結果から、1〜45（かつ現在の学級人数以下）の番号だけを抽出します。
// 数字以外の語句は読み飛ばし、時刻として誤認識された「18時25分」も18・25として扱います。
function extractAttendanceNumbers(transcript) {
  const text = String(transcript || "").normalize("NFKC").toLowerCase();
  const tokens = text.match(/\d+|[時分秒番]|[〇零一二三四五六七八九十百]+|[ぁ-ゖー]+/g) || [];
  const found = [];
  let previousWasTimeUnit = false;

  for (const token of tokens) {
    if (["時", "分", "秒", "じ", "ふん", "ぷん", "びょう"].includes(token)) {
      previousWasTimeUnit = true;
      continue;
    }
    if (token === "番") {
      previousWasTimeUnit = false;
      continue;
    }

    if (/^\d+$/.test(token)) {
      const value = Number(token);
      if (Number.isSafeInteger(value)) {
        if (previousWasTimeUnit && value > MAX_CLASS_SIZE) {
          // 「18時920分」のような誤認識では、920を番号列に分割しない。
        } else if (value >= 1 && value <= classSize) {
          found.push(value);
        } else if (value > MAX_CLASS_SIZE) {
          found.push(...splitConcatenatedAttendanceDigits(token));
        }
      }
      previousWasTimeUnit = false;
      continue;
    }

    const kanjiValue = parseKanjiNumber(token);
    if (kanjiValue !== null) {
      if (/^[一二三四五六七八九]+$/.test(token) && kanjiValue > MAX_CLASS_SIZE) {
        for (const character of token) {
          const digit = parseKanjiNumber(character);
          if (digit !== null && digit >= 1 && digit <= classSize) found.push(digit);
        }
      } else if (kanjiValue >= 1 && kanjiValue <= classSize) {
        found.push(kanjiValue);
      }
      previousWasTimeUnit = false;
      continue;
    }

    const kanaNumbers = parseKanaNumberSequence(token);
    for (const number of kanaNumbers) {
      if (Number.isInteger(number) && number >= 1 && number <= classSize) found.push(number);
    }
    previousWasTimeUnit = false;
  }

  return [...new Set(found)];
}

// 区切りが消えて「1011」のように連結された場合だけ、1〜45の組み合わせに分割します。
// 3桁で0を含まない並び（例：123）は、従来どおり1・2・3を優先します。
function splitConcatenatedAttendanceDigits(token) {
  if (!/^\d{3,}$/.test(token)) return [];

  if (token.length === 3 && /^[1-9]{3}$/.test(token)) {
    const digits = [...token].map(Number);
    if (digits.every((number) => number >= 1 && number <= classSize)) return digits;
  }

  const best = Array(token.length + 1).fill(null);
  best[token.length] = [];

  for (let index = token.length - 1; index >= 0; index -= 1) {
    let bestCandidate = null;
    for (let width = 1; width <= 2; width += 1) {
      const part = token.slice(index, index + width);
      if (part.length !== width || part.startsWith("0")) continue;
      const number = Number(part);
      if (!Number.isInteger(number) || number < 1 || number > classSize) continue;
      const tail = best[index + width];
      if (tail === null) continue;

      const candidate = [number, ...tail];
      const candidateTwoDigitCount = candidate.filter((item) => item >= 10).length;
      const bestTwoDigitCount = bestCandidate
        ? bestCandidate.filter((item) => item >= 10).length
        : -1;

      if (
        bestCandidate === null ||
        candidate.length < bestCandidate.length ||
        (candidate.length === bestCandidate.length && candidateTwoDigitCount > bestTwoDigitCount) ||
        (candidate.length === bestCandidate.length && candidateTwoDigitCount === bestTwoDigitCount && width === 2)
      ) {
        bestCandidate = candidate;
      }
    }
    best[index] = bestCandidate;
  }

  const parsed = best[0];
  return parsed && parsed.length >= 2 ? parsed : [];
}

function parseKanjiNumber(value) {
  const digitMap = { "〇": 0, "零": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
  if ([...value].length > 0 && [...value].every((character) => character in digitMap)) {
    return Number([...value].map((character) => digitMap[character]).join(""));
  }
  if (!/^[一二三四五六七八九十]+$/.test(value)) return null;
  if (value === "十") return 10;
  const tenIndex = value.indexOf("十");
  if (tenIndex === -1) return null;
  const tensText = value.slice(0, tenIndex);
  const onesText = value.slice(tenIndex + 1);
  const tens = tensText ? digitMap[tensText] : 1;
  const ones = onesText ? digitMap[onesText] : 0;
  if (tens === undefined || ones === undefined) return null;
  return tens * 10 + ones;
}

function parseKanaNumberSequence(value) {
  const readings = [
    ["じゅう", 10], ["じゅっ", 10], ["じっ", 10],
    ["いち", 1], ["に", 2], ["さん", 3], ["よん", 4], ["しち", 7],
    ["なな", 7], ["ろく", 6], ["きゅう", 9], ["はち", 8],
    ["し", 4], ["ご", 5], ["く", 9], ["れい", 0], ["ぜろ", 0]
  ].sort((a, b) => b[0].length - a[0].length);

  // 語尾の「です」「番です」などは除いてから、残り全体が数字の読みで構成されるか確認します。
  // 一般の文章に含まれる「に」「し」「く」などを誤って数字として拾わないため、
  // 未知の文字が途中に残った場合は、そのかなのまとまり全体を数字として扱いません。
  const cleaned = value.replace(/(?:ばんです|ばん|です|でした|だよ|ください|をおねがいします|ね)$/u, "");
  if (!cleaned) return [];

  const digits = [];
  let position = 0;
  while (position < cleaned.length) {
    const match = readings.find(([reading]) => cleaned.startsWith(reading, position));
    if (!match) return [];
    digits.push(match[1]);
    position += match[0].length;
  }
  if (digits.length === 0) return [];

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
  return numbers;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

document.getElementById("openSettings").addEventListener("click", () => {
  classSizeInput.value = String(classSize);
  settingsDialog.showModal();
});

document.getElementById("cancelSettings").addEventListener("click", () => settingsDialog.close());

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const newSize = Number(classSizeInput.value);
  if (!Number.isInteger(newSize) || newSize < MIN_CLASS_SIZE || newSize > MAX_CLASS_SIZE) {
    classSizeInput.setCustomValidity("1〜45の整数を入力してください。");
    classSizeInput.reportValidity();
    return;
  }
  classSizeInput.setCustomValidity("");
  if (!saveClassSize(newSize)) return;
  classSize = newSize;
  statuses = Array(classSize + 1).fill("×");
  renderButtons();
  settingsDialog.close();
  showToast(`学級の人数を${classSize}人に設定しました`);
});

classSizeInput.addEventListener("input", () => classSizeInput.setCustomValidity(""));

renderButtons();
initializeSpeechRecognition();
