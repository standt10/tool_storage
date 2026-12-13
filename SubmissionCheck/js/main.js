"use strict";

// 設定だけを保存します。提出状況は保存せず、起動するたびに全員「×」に戻します。
const STORAGE_KEY = "submissionCheckerSettings_v1";
const DEFAULT_CLASS_SIZE = 25;
const MIN_CLASS_SIZE = 1;
const MAX_CLASS_SIZE = 40;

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
let recognition = null;
let isListening = false; // 音声入力モードが有効か
let recognitionRunning = false; // ブラウザーの認識処理が実行中か
let pauseRestartTimer = null;
const RESTART_DELAY_MS = 100;
let lastSpeechError = "";
let userStoppedRecognition = false;
let activeSessionId = 0;
let lastRecognitionMessage = "";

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
  // 手動操作が行われた番号は、仮認識の取り消し対象から外します。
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

// 音声認識のエラーを、画面上で原因別に確認できるようにします。
function speechErrorMessage(error) {
  const messages = {
    "not-allowed": "マイクの使用が拒否されました。Chromeのアドレスバー左側のサイト設定で、マイクを「許可」にしてください。",
    "service-not-allowed": "音声認識サービスが許可されていません。Chromeの設定や組織のネットワーク制限を確認してください。",
    "audio-capture": "マイクが見つからないか、他のアプリが使用中です。Windowsの入力デバイスを確認してください。",
    "network": "音声認識サービスに接続できません。インターネット接続や校内ネットワークの制限を確認してください。",
    "no-speech": "音声を検出できませんでした。マイクに近づいて、もう一度お試しください。",
    "language-not-supported": "日本語の音声認識が利用できません。",
    "phrases-not-supported": "この音声認識サービスは文脈ヒントに対応していません。最新版のmain.jsに置き換えて再読み込みしてください。",
    "aborted": "音声入力を停止しました。"
  };
  return messages[error] || `音声認識エラー：${error}`;
}

// 文脈ヒントは使用せず、発話ごとに新しい認識セッションを作ります。
// onspeechendでstop()を呼び、前の番号と次の番号が同じ認識結果に連結されるのを防ぎます。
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
    // 終了済みセッションから遅れて届くイベントを無効化します。
    activeSessionId += 1;
    if (pauseRestartTimer !== null) {
      window.clearTimeout(pauseRestartTimer);
      pauseRestartTimer = null;
    }
    setListeningUi(false);
    if (message) voiceStatus.textContent = message;
  }

  function isTimeLikeTranscript(transcript) {
    const text = transcript.normalize("NFKC").replace(/[\s　]/g, "");
    // 「18時」のように末尾だけ「時」が付いた候補も、数字の誤認識として正規化します。
    // 「18時25分」「18時25」も後段で18・25の番号列として取り出します。
    return /時/.test(text);
  }

  function formatAttendanceTranscript(chosen) {
    // Chromeが「18時」「18時25分」と返しても、画面には番号だけを表示します。
    // 番号として確定できない候補だけ、原因確認のため元の認識文字列を表示します。
    if (chosen?.valid?.length) return chosen.valid.join("、");
    return chosen?.transcript || "（認識結果なし）";
  }

  function chooseAttendanceNumbers(result) {
    let best = null;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (let index = 0; index < result.length; index += 1) {
      const alternative = result[index];
      const transcript = (alternative?.transcript || "").trim();
      if (!transcript) continue;

      const timeLike = isTimeLikeTranscript(transcript);
      // 「18時25」「18時25分」のような誤変換は、番号2つの区切りとして扱います。
      const parsed = timeLike
        ? extractNumbersFromTimeLikeTranscript(transcript)
        : extractAttendanceNumbers(transcript);
      const valid = parsed.filter((number) => Number.isInteger(number) && number >= 1 && number <= classSize);
      const invalidCount = parsed.length - valid.length;
      const confidence = Number(alternative.confidence) || 0;
      // 時刻表記でも1〜40の2つの番号に分解できた候補は、捨てずに評価します。
      const score = valid.length * 100 - invalidCount * 40 - (timeLike && parsed.length === 0 ? 500 : 0) + confidence * 10;

      if (score > bestScore) {
        bestScore = score;
        best = { transcript, parsed, valid, timeLike };
      }
    }

    return best;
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
    let stopRequestedForUtterance = false;
    let receivedFinalInSession = false;
    let appliedInSession = new Set();

    // 確定結果を待つ間、短時間安定した途中結果を先に黄色へ反映します。
    // 最終結果が異なれば、このセッションで仮反映した番号だけを戻します。
    const INTERIM_STABLE_MS = 90;
    let interimCommitTimer = null;
    let interimCandidateNumber = null;
    let provisionalNumber = null;
    let provisionalPreviousStatus = null;

    function clearInterimCommitTimer() {
      if (interimCommitTimer !== null) {
        window.clearTimeout(interimCommitTimer);
        interimCommitTimer = null;
      }
    }

    function refreshNumber(number) {
      const button = numberGrid.querySelector(`[data-number="${number}"]`);
      if (button) updateButton(button, number);
      updateSummary();
    }

    function rollbackProvisionalNumber() {
      if (provisionalNumber === null) return;
      const number = provisionalNumber;
      // 仮反映後に手動操作されていた場合は、その操作を上書きしません。
      if (statuses[number] === "○") {
        statuses[number] = provisionalPreviousStatus;
        refreshNumber(number);
      }
      provisionalNumber = null;
      provisionalPreviousStatus = null;
    }

    function commitProvisionalNumber() {
      provisionalNumber = null;
      provisionalPreviousStatus = null;
    }

    function applyProvisionalNumber(number) {
      if (!Number.isInteger(number) || number < 1 || number > classSize) return;
      if (provisionalNumber === number) return;
      if (provisionalNumber !== null) rollbackProvisionalNumber();

      provisionalNumber = number;
      provisionalPreviousStatus = statuses[number];
      statuses[number] = "○";
      refreshNumber(number);
      voiceStatus.textContent = `${number}番を先に反映しました。確認中…`;
    }

    function scheduleInterimNumber(result) {
      const candidate = chooseAttendanceNumbers(result);
      // 途中結果が「単独の番号」として読めるときだけ先行反映します。
      if (!candidate || candidate.valid.length !== 1) {
        clearInterimCommitTimer();
        interimCandidateNumber = null;
        return;
      }

      const number = candidate.valid[0];
      if (interimCandidateNumber === number || provisionalNumber === number) return;

      clearInterimCommitTimer();
      interimCandidateNumber = number;
      interimCommitTimer = window.setTimeout(() => {
        interimCommitTimer = null;
        if (sessionId !== activeSessionId || !isListening || userStoppedRecognition) return;
        if (interimCandidateNumber !== number) return;
        applyProvisionalNumber(number);
      }, INTERIM_STABLE_MS);
    }

    recognition = session;
    session.lang = "ja-JP";
    session.continuous = false;
    session.interimResults = true;
    session.maxAlternatives = 8;

    session.onstart = () => {
      if (sessionId !== activeSessionId) return;
      recognitionRunning = true;
      lastSpeechError = "";
      setListeningUi(true);
      voiceStatus.textContent = lastRecognitionMessage
        ? `${lastRecognitionMessage} 次の番号をどうぞ。`
        : `聞き取り中です。1〜${classSize}の番号を1つずつ読み上げてください。番号の間を少し空けてください。`;
    };

    session.onaudiostart = () => {
      if (sessionId !== activeSessionId) return;
      // 音声取得開始。認識結果がまだない場合だけ案内を更新します。
      if (!lastRecognitionMessage) voiceStatus.textContent = "マイクから音声を受け取っています…";
    };

    session.onspeechstart = () => {
      if (sessionId !== activeSessionId) return;
      voiceStatus.textContent = "声を検出しました。番号を聞き取っています…";
    };

    session.onresult = (event) => {
      if (sessionId !== activeSessionId) return;

      const finalNumbers = [];
      const transcriptMessages = [];
      const rejectedMessages = [];
      let hasFinalResult = false;

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result || result.length === 0) continue;

        if (!result.isFinal) {
          const interim = (result[0]?.transcript || "").trim();
          if (interim) {
            const interimChoice = chooseAttendanceNumbers(result);
            if (interimChoice?.valid?.length) {
              voiceStatus.textContent = `聞き取り中：「${interimChoice.valid.join("、")}」`;
            } else {
              voiceStatus.textContent = "聞き取り中（1〜40の番号を判定しています）";
            }
            scheduleInterimNumber(result);
          }
          continue;
        }

        hasFinalResult = true;
        receivedFinalInSession = true;
        clearInterimCommitTimer();
        interimCandidateNumber = null;
        const chosen = chooseAttendanceNumbers(result);

        if (!chosen || chosen.valid.length === 0) {
          // 最終結果が番号として確定しなかった場合、仮反映だけを取り消します。
          rollbackProvisionalNumber();
          const raw = chosen?.transcript || result[0]?.transcript || "（認識結果なし）";
          const reason = chosen?.timeLike
            ? `番号として確定できませんでした：「${raw}」`
            : `番号として処理できませんでした：「${raw}」`;
          rejectedMessages.push(reason);
          continue;
        }

        // 最終結果に仮反映番号が含まれていれば確定。異なる番号なら仮反映だけ戻します。
        if (provisionalNumber !== null) {
          if (chosen.valid.includes(provisionalNumber)) commitProvisionalNumber();
          else rollbackProvisionalNumber();
        }

        transcriptMessages.push(formatAttendanceTranscript(chosen));
        for (const number of chosen.valid) {
          if (!appliedInSession.has(number)) {
            statuses[number] = "○";
            appliedInSession.add(number);
            finalNumbers.push(number);
          }
        }
      }

      if (hasFinalResult) {
        // 確定した番号は通常の状態として保存し、後続の認識結果から戻さない。
        for (const number of finalNumbers) {
          const button = numberGrid.querySelector(`[data-number="${number}"]`);
          if (button) updateButton(button, number);
        }
        updateSummary();

        if (finalNumbers.length > 0) {
          const unique = [...new Set(finalNumbers)];
          lastRecognitionMessage = `聞き取り：「${transcriptMessages.join(" / ")}」／${unique.join("、")}番を黄色にしました。`;
          voiceStatus.textContent = `${lastRecognitionMessage} 次の番号をどうぞ。`;
        } else if (rejectedMessages.length > 0) {
          lastRecognitionMessage = rejectedMessages.join(" / ");
          voiceStatus.textContent = `${lastRecognitionMessage} 次の番号を少し間を空けて読み上げてください。`;
        }

        // 最終結果を受け取ったら、そのセッションを閉じて次の番号と分離します。
        requestSessionStop();
      }
    };

    function requestSessionStop() {
      if (stopRequestedForUtterance) return;
      stopRequestedForUtterance = true;
      if (sessionId !== activeSessionId) return;
      try {
        session.stop();
      } catch (error) {
        // すでに終了処理中なら無視します。onendで次のセッションへ進みます。
        if (error.name !== "InvalidStateError") console.warn("SpeechRecognition.stop() failed:", error);
      }
    }

    session.onspeechend = () => {
      if (sessionId !== activeSessionId || !isListening || userStoppedRecognition) return;
      // 発話終了を検出したら、90msの安定待ちを待たずに途中結果を先行反映します。
      if (interimCommitTimer !== null && interimCandidateNumber !== null) {
        clearInterimCommitTimer();
        applyProvisionalNumber(interimCandidateNumber);
      }
      voiceStatus.textContent = provisionalNumber !== null
        ? `${provisionalNumber}番を先に反映しました。認識を確定しています…`
        : "発話の終わりを検出しました。番号を確定しています…";
      // 発話終了を検出した時点で音声取得を止め、次の番号との連結を防ぎます。
      requestSessionStop();
    };

    session.onsoundend = () => {
      if (sessionId !== activeSessionId) return;
      // onspeechend後のstop()を待ちます。
    };

    session.onnomatch = () => {
      if (sessionId !== activeSessionId) return;
      voiceStatus.textContent = "声は検出しましたが、1〜40の番号として認識できませんでした。次の番号をどうぞ。";
    };

    session.onerror = (event) => {
      if (sessionId !== activeSessionId) return;
      const error = event.error || "unknown";
      if (error === "aborted" && (stopRequestedForUtterance || userStoppedRecognition)) return;
      if (error === "no-speech" && isListening && !userStoppedRecognition) {
        lastSpeechError = "";
        return;
      }
      lastSpeechError = error;
      voiceStatus.textContent = speechErrorMessage(error);
      console.error("SpeechRecognition error:", error, event.message || "");
    };

    session.onend = () => {
      if (sessionId !== activeSessionId) return;
      recognitionRunning = false;
      clearInterimCommitTimer();
      if (recognition === session) recognition = null;

      // 確定イベントが返らなかった場合でも、安定していた途中結果は残します。
      // 次のセッションの結果で、この番号を取り消すことはありません。
      if (provisionalNumber !== null) commitProvisionalNumber();

      if (!isListening || userStoppedRecognition) {
        finishListening(lastSpeechError && lastSpeechError !== "aborted"
          ? speechErrorMessage(lastSpeechError)
          : "音声入力を停止しました。");
        return;
      }

      if (lastSpeechError && !["no-speech", "aborted"].includes(lastSpeechError)) {
        finishListening(speechErrorMessage(lastSpeechError));
        return;
      }

      if (pauseRestartTimer !== null) window.clearTimeout(pauseRestartTimer);
      pauseRestartTimer = window.setTimeout(() => {
        pauseRestartTimer = null;
        if (isListening && !userStoppedRecognition && !recognitionRunning) {
          startRecognitionSession();
        }
      }, RESTART_DELAY_MS);

      if (!receivedFinalInSession && !lastRecognitionMessage) {
        voiceStatus.textContent = "番号を確認できませんでした。次の番号を読み上げてください。";
      }
    };

    try {
      session.start();
    } catch (error) {
      finishListening(`音声認識を開始できませんでした（${error.name}）。少し待ってから再度押してください。`);
      console.error("SpeechRecognition.start() failed:", error);
    }
  }

  voiceButton.addEventListener("click", () => {
    if (isListening) {
      isListening = false;
      userStoppedRecognition = true;
      if (pauseRestartTimer !== null) {
        window.clearTimeout(pauseRestartTimer);
        pauseRestartTimer = null;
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
    lastSpeechError = "";
    lastRecognitionMessage = "";
    if (pauseRestartTimer !== null) {
      window.clearTimeout(pauseRestartTimer);
      pauseRestartTimer = null;
    }
    setListeningUi(true);
    voiceStatus.textContent = "音声認識を開始しています。1〜40の番号を1つずつ読み上げてください。";
    startRecognitionSession();
  });
}


function extractNumbersFromTimeLikeTranscript(transcript) {
  const text = transcript.normalize("NFKC").replace(/[\s　]/g, "");
  const match = text.match(/(\d{1,2}|[一二三四五六七八九十]{1,3})時(\d{1,2}|[一二三四五六七八九十]{1,3})(?:分)?(?!\d)/);
  if (match) {
    const left = /^\d+$/.test(match[1]) ? Number(match[1]) : parseKanjiNumber(match[1]);
    const right = /^\d+$/.test(match[2]) ? Number(match[2]) : parseKanjiNumber(match[2]);
    return [left, right].filter((number) => Number.isInteger(number) && number >= 1 && number <= 40);
  }

  // 「18時920分」のように後半が3桁以上で曖昧な場合は、前半だけを採用します。
  const first = text.match(/^(\d{1,2}|[一二三四五六七八九十]{1,3})時/);
  if (first) {
    const value = /^\d+$/.test(first[1]) ? Number(first[1]) : parseKanjiNumber(first[1]);
    return Number.isInteger(value) && value >= 1 && value <= 40 ? [value] : [];
  }
  return [];
}

function extractAttendanceNumbers(transcript) {
  const normalized = transcript
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[、。，,.・;；:：!！?？\s\n\r\t]+/g, " ")
    .replace(/番|ばん/g, " ")
    .trim();
  if (!normalized || /時.*分/.test(normalized)) return [];

  const results = [];
  for (let token of normalized.split(/\s+/)) {
    if (!token) continue;

    // 単独の「18時」などは18番の誤認識として扱います。
    // 「18時920分」のような時刻全体は上で除外しているため、無理に分割しません。
    if (/^\d{1,2}[時分秒]$/.test(token)) token = token.slice(0, -1);
    else if (/[時分秒]$/.test(token)) {
      const base = token.slice(0, -1);
      const kanjiCandidate = parseKanjiNumber(base);
      const kanaCandidate = parseKanaNumberSequence(base);
      const possible = kanjiCandidate !== null ? [kanjiCandidate] : kanaCandidate;
      if (Array.isArray(possible) && possible.length === 1 && possible[0] >= 1 && possible[0] <= classSize) {
        token = base;
      }
    }

    // アラビア数字（例：1、12、25）
    if (/^\d+$/.test(token)) {
      const value = Number(token);

      // 1～50人の学級では、1桁または2桁の値は通常1人分の番号として扱います。
      // ただし、Chromeが「10、11、12」を「101112」のように区切りなしで返す場合が
      // あるため、学級人数を超える数字列は、成立する番号の組み合わせに分割します。
      if (Number.isSafeInteger(value) && value >= 1 && value <= classSize) {
        results.push(value);
      } else if (Number.isSafeInteger(value)) {
        const separateNumbers = splitConcatenatedAttendanceDigits(token);
        if (separateNumbers.length > 0) {
          results.push(...separateNumbers);
        } else {
          // 分割できない値は、無理に別の番号に変えず、元の値を残して
          // 後段の「設定人数外」表示で確認できるようにします。
          results.push(value);
        }
      }
      continue;
    }

    // 漢数字（例：一、二、十一、二十五）
    const kanjiValue = parseKanjiNumber(token);
    if (kanjiValue !== null) {
      // 「一二三」のように漢数字が連続し、1つの番号としては学級人数を
      // 超える場合も、1、2、3の連続読みとして扱います。
      const kanjiDigitMap = { "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
      if (kanjiValue > classSize && /^[一二三四五六七八九]+$/.test(token)) {
        results.push(...[...token].map((character) => kanjiDigitMap[character]));
      } else {
        results.push(kanjiValue);
      }
      continue;
    }

    // ひらがな（例：いち、に、さん／じゅうに／にじゅうご）
    results.push(...parseKanaNumberSequence(token));
  }
  return [...new Set(results)];
}


// Chromeが複数の出席番号を連結した数字列として返した場合に分割します。
// 例：1011 → 10、11 ／ 101112 → 10、11、12 ／ 123 → 1、2、3
function splitConcatenatedAttendanceDigits(token) {
  if (!/^\d{3,}$/.test(token)) return [];

  // 従来から使っている「1、2、3」の認識を維持します。
  // 3桁・0なしの数字列は、各桁が出席番号として有効なら1桁ずつに分割します。
  if (token.length === 3 && /^[1-9]{3}$/.test(token)) {
    const digits = [...token].map(Number);
    if (digits.every((number) => number >= 1 && number <= classSize)) return digits;
  }

  // それ以外は、左から1桁または2桁ずつ切り出し、
  // 学級人数内の番号だけで構成できる分割を探します。
  // 最も少ない個数で分割できる候補を優先し、同数なら2桁番号を優先します。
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
  const digitMap = { "零": 0, "〇": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
  if ([...value].every((character) => character in digitMap)) {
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

  const digits = [];
  let position = 0;
  while (position < value.length) {
    const match = readings.find(([reading]) => value.startsWith(reading, position));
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
    classSizeInput.setCustomValidity("1〜40の整数を入力してください。");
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
