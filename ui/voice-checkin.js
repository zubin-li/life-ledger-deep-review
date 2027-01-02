// Voice reflection (hosted edition): record up to ten minutes, send it to /api/voice-review for transcription and
// refinement, and add the draft to the day's reflection. Was public/voice-checkin.js. One controller (create) owns
// the recorder; the dialog (shell/Overlays.jsx) and the Quick record button (DailyToolCard.jsx) draw its snapshot.
import { useSyncExternalStore } from "react";

export const MAX_DURATION_MS = 10 * 60 * 1000;
const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/webm",
  "audio/ogg;codecs=opus",
];

const copy = {
  en: {
    button: "Quick record", unavailable: "Voice reflection is available for today and past days in the deployed Cloudflare app.",
    kicker: "VOICE REFLECTION", title: "Speak freely. Keep what matters.", close: "Close voice reflection",
    ready: "Ready when you are", readyHelp: "Up to 10 minutes. Your audio is discarded after processing.",
    record: "Start recording", recording: "Listening…", pause: "Pause", resume: "Resume", finish: "Finish & refine", cancel: "Cancel",
    paused: "Recording paused", pausedHelp: "Resume when you are ready, or refine what you already said.",
    transcribing: "Turning your voice into text", refining: "Shaping a clear daily reflection", processingHelp: "Keep this window open for a moment.",
    draftKicker: "YOUR DRAFT", draftTitle: "A clearer version of your day", transcript: "View original transcript",
    save: "Add to this day’s reflection", saving: "Saving…", retry: "Try again", again: "Record again",
    saved: "Voice reflection added", noMic: "Microphone access is unavailable. Check your browser permission and try again.",
    interrupted: "Recording paused because the app moved to the background.", genericError: "Voice reflection could not be completed. Your existing journal was not changed.",
    authError: "Your Cloudflare session needs attention. Reload the app and sign in again.", dailyLimit: "Today’s voice allowance has been reached. Try again tomorrow.",
    serviceUnavailable: "Voice processing is temporarily unavailable. Try again in a moment.",
    noSpeech: "No clear speech was found. Try again a little closer to the microphone.", unsupported: "This browser cannot record audio for Life Ledger.",
    tooQuiet: "Your voice is very quiet. Move a little closer to the microphone.",
    minutesLeft: "{minutes} min of today’s allowance remain", draftPlaceholder: "Your refined reflection will appear here.",
  },
  zh: {
    button: "快速记录", unavailable: "语音复盘可用于已部署 Cloudflare 版本中的今天和过去日期。",
    kicker: "语音复盘", title: "自在地说，留下真正重要的。", close: "关闭语音复盘",
    ready: "准备好就开始", readyHelp: "最长 10 分钟；处理完成后原始音频会立即删除。",
    record: "开始录音", recording: "正在聆听……", pause: "暂停", resume: "继续", finish: "结束并整理", cancel: "取消",
    paused: "录音已暂停", pausedHelp: "可以继续说，也可以直接整理已经记录的内容。",
    transcribing: "正在把语音转换成文字", refining: "正在整理成清晰的每日复盘", processingHelp: "请暂时保持此窗口打开。",
    draftKicker: "复盘草稿", draftTitle: "这一天，更清晰的表达", transcript: "查看原始转写",
    save: "添加到这一天的复盘", saving: "正在保存……", retry: "重试", again: "重新录制",
    saved: "语音复盘已添加", noMic: "无法使用麦克风，请检查浏览器权限后重试。",
    interrupted: "应用进入后台，录音已自动暂停。", genericError: "未能完成语音复盘，原有日记没有被修改。",
    authError: "Cloudflare 登录状态需要刷新，请重新载入并登录。", dailyLimit: "今天的免费语音额度已用完，请明天再试。",
    serviceUnavailable: "语音处理服务暂时不可用，请稍后重试。",
    noSpeech: "没有识别到清晰语音，请靠近麦克风后重试。", unsupported: "当前浏览器无法为 Life Ledger 录音。",
    tooQuiet: "声音有些轻，请稍微靠近麦克风。",
    minutesLeft: "今日还可使用约 {minutes} 分钟", draftPlaceholder: "整理后的复盘会显示在这里。",
  },
  de: {
    button: "Schnell aufnehmen", unavailable: "Die Sprachreflexion ist für heute und vergangene Tage in der Cloudflare-App verfügbar.",
    kicker: "SPRACHREFLEXION", title: "Sprich frei. Bewahre, was zählt.", close: "Sprachreflexion schließen",
    ready: "Beginne, wenn du bereit bist", readyHelp: "Bis zu 10 Minuten. Die Aufnahme wird nach der Verarbeitung gelöscht.",
    record: "Aufnahme starten", recording: "Ich höre zu …", pause: "Pause", resume: "Fortsetzen", finish: "Beenden & ordnen", cancel: "Abbrechen",
    paused: "Aufnahme pausiert", pausedHelp: "Sprich weiter oder ordne das bisher Gesagte.",
    transcribing: "Sprache wird in Text umgewandelt", refining: "Eine klare Tagesreflexion entsteht", processingHelp: "Lass dieses Fenster bitte kurz geöffnet.",
    draftKicker: "DEIN ENTWURF", draftTitle: "Dein Tag, klarer formuliert", transcript: "Originaltranskript anzeigen",
    save: "Zur Reflexion dieses Tages hinzufügen", saving: "Wird gespeichert …", retry: "Erneut versuchen", again: "Neu aufnehmen",
    saved: "Sprachreflexion hinzugefügt", noMic: "Das Mikrofon ist nicht verfügbar. Prüfe die Browserberechtigung.",
    interrupted: "Die Aufnahme wurde pausiert, weil die App in den Hintergrund wechselte.", genericError: "Die Sprachreflexion konnte nicht erstellt werden. Dein bestehender Eintrag blieb unverändert.",
    authError: "Deine Cloudflare-Sitzung muss erneuert werden. Lade die App neu und melde dich erneut an.", dailyLimit: "Das heutige Sprachkontingent ist erreicht. Versuche es morgen erneut.",
    serviceUnavailable: "Die Sprachverarbeitung ist vorübergehend nicht verfügbar. Versuche es gleich noch einmal.",
    noSpeech: "Es wurde keine klare Sprache erkannt. Sprich näher am Mikrofon und versuche es erneut.", unsupported: "Dieser Browser kann für Life Ledger kein Audio aufnehmen.",
    tooQuiet: "Deine Stimme ist sehr leise. Geh etwas näher ans Mikrofon.",
    minutesLeft: "Heute bleiben etwa {minutes} Minuten", draftPlaceholder: "Deine überarbeitete Reflexion erscheint hier.",
  },
};

export function chooseMimeType(MediaRecorderClass = globalThis.MediaRecorder) {
  if (!MediaRecorderClass) return "";
  if (typeof MediaRecorderClass.isTypeSupported !== "function") return "";
  return MIME_CANDIDATES.find(type => MediaRecorderClass.isTypeSupported(type)) || "";
}

export function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function appendReflection(existing, draft) {
  const before = String(existing || "").trim();
  const next = String(draft || "").trim();
  return before && next ? `${before}\n\n${next}` : before || next;
}

export function calculateInputLevel(samples) {
  if (!samples?.length) return 0;
  let energy = 0;
  for (const sample of samples) {
    const normalized = (Number(sample) - 128) / 128;
    energy += normalized * normalized;
  }
  return Math.min(1, Math.sqrt(energy / samples.length) * 4.5);
}

const BARS = [0, 0, 0, 0, 0];
const idle = { enabled: false, available: false, language: "en", phase: "ready", status: copy.en.ready, help: copy.en.readyHelp, hasBlob: false, primary: "record", pause: "pause", time: "00:00", progress: 0,
  error: "", draft: "", transcript: "", transcriptOpen: false, allowance: "", saving: false, metering: false, quiet: false, bars: BARS };
let view = idle;
const listeners = new Set();
const setView = patch => { view = { ...view, ...patch }; listeners.forEach(listener => listener()); };
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
export const useVoiceView = () => useSyncExternalStore(subscribe, () => view, () => view);
export const voiceText = (key, values = {}) => (copy[view.language]?.[key] || copy.en[key] || key)
  .replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
let actions = {};
export const voiceActions = () => actions;

export function create(options) {
  const dialog = () => document.getElementById("voiceReflectionDialog");
  let stream = null;
  let recorder = null;
  let chunks = [];
  let blob = null;
  let timer = null;
  let recordedMs = 0;
  let segmentStartedAt = 0;
  let abortController = null;
  let currentContext = { date: "", isToday: false, disabled: true, terms: [] };
  let stoppedByCancel = false;
  let recordingRequest = 0;
  let requestingMic = false;
  let audioContext = null;
  let audioSource = null;
  let analyser = null;
  let levelSamples = null;
  let quietSince = 0;
  const t = voiceText;
  const phase = () => view.phase;
  setView({ ...idle, enabled: options.enabled !== false });

  function elapsed() {
    return recordedMs + (segmentStartedAt ? Date.now() - segmentStartedAt : 0);
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }

  function releaseMedia() {
    stopTimer();
    stream?.getTracks?.().forEach(track => track.stop());
    stream = null;
    audioSource?.disconnect?.();
    analyser?.disconnect?.();
    audioContext?.close?.().catch?.(() => {});
    audioSource = null;
    analyser = null;
    audioContext = null;
    levelSamples = null;
    quietSince = 0;
    setView({ metering: false, quiet: false, bars: BARS });
    recorder = null;
    segmentStartedAt = 0;
  }

  async function attachInputMeter(mediaStream) {
    const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioContext = new AudioContextClass();
      audioSource = audioContext.createMediaStreamSource(mediaStream);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      levelSamples = new Uint8Array(analyser.fftSize);
      audioSource.connect(analyser);
      if (audioContext.state === "suspended") await audioContext.resume();
      setView({ metering: true });
    } catch {
      audioSource = null;
      analyser = null;
      levelSamples = null;
      audioContext?.close?.().catch?.(() => {});
      audioContext = null;
    }
  }

  function discardAudio() {
    blob = null;
    chunks = [];
  }

  // Status and help lines are kept as text: a language switch re-words them only in the live phases.
  function setPhase(next) {
    const patch = { phase: next, error: "", hasBlob: Boolean(blob) };
    if (next === "ready") Object.assign(patch, { status: t("ready"), help: t("readyHelp"), time: "00:00", primary: "record" });
    else if (next === "recording") Object.assign(patch, { status: t("recording"), help: t("readyHelp"), primary: "finish", pause: "pause" });
    else if (next === "paused") Object.assign(patch, { status: t("paused"), help: t("pausedHelp"), pause: "resume" });
    else if (next === "transcribing") Object.assign(patch, { status: t("transcribing"), help: t("processingHelp") });
    else if (next === "refining") Object.assign(patch, { status: t("refining"), help: t("processingHelp") });
    setView(patch);
  }

  function errorMessage(error) {
    if (["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError"].includes(error?.name)) return t("noMic");
    if (error?.code === "VOICE_DAILY_LIMIT") return t("dailyLimit");
    if (error?.code === "VOICE_NO_SPEECH") return t("noSpeech");
    if (["VOICE_AI_UNAVAILABLE", "VOICE_USAGE_UNAVAILABLE", "VOICE_PROCESSING_FAILED"].includes(error?.code)) return t("serviceUnavailable");
    if (["VOICE_FORMAT_UNSUPPORTED", "VOICE_TOO_LARGE", "VOICE_DURATION_INVALID"].includes(error?.code)) return error.message;
    if (error?.status === 401 || error?.status === 403 || error?.status === 503) return t("authError");
    return t("genericError");
  }

  function showError(error, message = errorMessage(error)) {
    releaseMedia();
    setPhase("error");
    setView({ status: t("genericError"), help: "", error: message });
  }

  function updateTimer() {
    const value = elapsed();
    const patch = { time: formatDuration(value), progress: Math.min(1, value / MAX_DURATION_MS) };
    if (phase() === "recording" && analyser && levelSamples) {
      analyser.getByteTimeDomainData(levelSamples);
      const level = calculateInputLevel(levelSamples);
      const pattern = [0.62, 0.86, 1, 0.78, 0.55];
      patch.bars = pattern.map(weight => Math.round(4 + level * 18 * weight));
      if (level < 0.025) {
        quietSince ||= Date.now();
        if (Date.now() - quietSince >= 3000) Object.assign(patch, { help: t("tooQuiet"), quiet: true });
      } else {
        quietSince = 0;
        patch.quiet = false;
        if (view.help === t("tooQuiet")) patch.help = t("readyHelp");
      }
    }
    setView(patch);
    if (value >= MAX_DURATION_MS && phase() === "recording") finishRecording();
  }

  async function startRecording() {
    if (requestingMic || recorder) return;
    if (!globalThis.MediaRecorder || !navigator.mediaDevices?.getUserMedia) {
      showError({ name: "UnsupportedError" }, t("unsupported"));
      return;
    }
    discardAudio();
    recordedMs = 0;
    stoppedByCancel = false;
    requestingMic = true;
    const request = ++recordingRequest;
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (request !== recordingRequest) { acquired.getTracks().forEach(track => track.stop()); return; }
      stream = acquired;
      await attachInputMeter(stream);
      if (request !== recordingRequest) return;
      const mimeType = chooseMimeType();
      try { recorder = mimeType ? new globalThis.MediaRecorder(stream, { mimeType, audioBitsPerSecond: 96000 }) : new globalThis.MediaRecorder(stream); }
      catch { recorder = new globalThis.MediaRecorder(stream); }
      chunks = [];
      recorder.addEventListener("dataavailable", event => { if (request === recordingRequest && event.data?.size) chunks.push(event.data); });
      recorder.addEventListener("stop", () => {
        if (request !== recordingRequest) return;
        const type = recorder?.mimeType || mimeType || "audio/webm";
        releaseMedia();
        if (stoppedByCancel) { discardAudio(); return; }
        blob = new Blob(chunks, { type });
        processRecording();
      }, { once: true });
      recorder.start(1000);
      segmentStartedAt = Date.now();
      setPhase("recording");
      timer = setInterval(updateTimer, 250);
      updateTimer();
    } catch (error) {
      if (request === recordingRequest) showError(error);
    } finally {
      if (request === recordingRequest) requestingMic = false;
    }
  }

  function togglePause() {
    if (!recorder) return;
    if (recorder.state === "recording") {
      recordedMs += Date.now() - segmentStartedAt;
      segmentStartedAt = 0;
      recorder.pause();
      setPhase("paused");
    } else if (recorder.state === "paused") {
      recorder.resume();
      segmentStartedAt = Date.now();
      setPhase("recording");
    }
    updateTimer();
  }

  function finishRecording() {
    if (!recorder || recorder.state === "inactive") return;
    if (segmentStartedAt) recordedMs += Date.now() - segmentStartedAt;
    segmentStartedAt = 0;
    setPhase("transcribing");
    recorder.stop();
  }

  async function processRecording() {
    if (!blob?.size) { showError({ code: "VOICE_NO_SPEECH" }); return; }
    setPhase("transcribing");
    abortController = new AbortController();
    let refinementTimer = null;
    const form = new FormData();
    const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
    form.append("audio", blob, `reflection.${extension}`);
    form.append("durationMs", String(Math.max(1000, Math.min(recordedMs, MAX_DURATION_MS))));
    form.append("language", view.language);
    form.append("date", currentContext.date);
    form.append("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone || "");
    form.append("contextTerms", JSON.stringify(Array.isArray(currentContext.terms) ? currentContext.terms : []));
    try {
      refinementTimer = setTimeout(() => { if (phase() === "transcribing") setPhase("refining"); }, 900);
      const response = await fetch(options.endpoint || "/api/voice-review", {
        method: "POST", body: form, credentials: "same-origin", signal: abortController.signal,
        headers: { accept: "application/json" },
      });
      let payload = null;
      try { payload = await response.json(); } catch { payload = {}; }
      if (!response.ok) {
        const error = new Error(payload?.error || `HTTP ${response.status}`);
        error.code = payload?.code;
        error.status = response.status;
        throw error;
      }
      discardAudio();
      setView({
        draft: String(payload.reflection || "").trim(),
        transcript: String(payload.transcript || "").trim(),
        allowance: Number.isFinite(payload?.allowance?.secondsRemaining)
          ? t("minutesLeft", { minutes: Math.floor(payload.allowance.secondsRemaining / 60) }) : "",
      });
      setPhase("draft");
    } catch (error) {
      if (error?.name !== "AbortError") showError(error);
    } finally {
      clearTimeout(refinementTimer);
      abortController = null;
    }
  }

  function reset() {
    recordingRequest++;
    requestingMic = false;
    abortController?.abort();
    stoppedByCancel = true;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    releaseMedia();
    discardAudio();
    recordedMs = 0;
    setView({ draft: "", transcript: "", transcriptOpen: false, allowance: "", saving: false });
    setPhase("ready");
  }

  function close() {
    reset();
    dialog()?.close();
  }

  async function save() {
    const draft = view.draft.trim();
    if (!draft || view.saving) return;
    // A save that ends after the dialog was closed or opened again leaves that new session alone (#146).
    const request = recordingRequest;
    setView({ saving: true });
    try {
      await options.onSave?.({ date: currentContext.date, text: draft });
      options.onToast?.(t("saved"));
      if (request === recordingRequest) close();
    } catch (error) {
      if (request === recordingRequest) showError(error);
      else options.onToast?.(t("genericError"));
    } finally {
      if (request === recordingRequest) setView({ saving: false });
    }
  }

  function applyLanguage(nextLanguage) {
    setView({ language: copy[nextLanguage] ? nextLanguage : "en" });
    if (["ready", "recording", "paused", "transcribing", "refining"].includes(phase())) setPhase(phase());
  }

  function setContext(context) {
    // A new context replaces the old one; names from an earlier day are not sent along (M6-12).
    currentContext = { date: "", isToday: false, disabled: true, terms: [], ...context };
    setView({ available: options.enabled !== false && !currentContext.disabled });
  }

  function open() {
    if (!view.enabled || !view.available) return;
    reset();
    dialog()?.showModal();
  }

  actions = { primary: () => phase() === "ready" ? startRecording() : finishRecording(), togglePause, close, retry: processRecording, again: reset, save, open,
    setDraft: draft => setView({ draft }), setTranscriptOpen: transcriptOpen => setView({ transcriptOpen }) };
  if (!create.visibilityBound) {
    create.visibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden || view.phase !== "recording") return;
      actions.togglePause();
      setView({ help: voiceText("interrupted") });
    });
  }

  applyLanguage(options.language || "en");
  setContext(options.context || {});
  return { setLanguage: applyLanguage, setContext, reset, open };
}
