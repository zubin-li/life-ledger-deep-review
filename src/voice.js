// Web-standard base64 (no node:buffer), so the same file also runs as a Pages Function.
function base64Of(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text);
}

const TRANSCRIPTION_MODEL = "@cf/openai/whisper-large-v3-turbo";
const REFINEMENT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_RECORDING_SECONDS = 10 * 60;
const DAILY_RECORDING_SECONDS = 20 * 60;
const DAILY_REQUESTS = 3;
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
]);

class VoiceRequestError extends Error {
  constructor(message, status = 400, code = "VOICE_REQUEST_INVALID") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function normalizedLanguage(value) {
  return ["zh", "en", "de"].includes(value) ? value : "en";
}

function contentTypeBase(value) {
  return String(value || "").toLowerCase().split(";", 1)[0].trim();
}

function normalizeVoiceContext(value) {
  let candidates = value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      candidates = Array.isArray(parsed) ? parsed : value.split(/[\n,;|]/);
    } catch {
      candidates = value.split(/[\n,;|]/);
    }
  }
  if (!Array.isArray(candidates)) return [];

  const unique = [];
  let totalLength = 0;
  for (const item of candidates) {
    const term = String(item || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 64);
    if (!term || unique.some(existing => existing.toLocaleLowerCase() === term.toLocaleLowerCase())) continue;
    if (totalLength + term.length > 600 || unique.length >= 16) break;
    unique.push(term);
    totalLength += term.length;
  }
  return unique;
}

function validateVoiceForm(form) {
  const audio = form.get("audio");
  if (!(audio instanceof File)) throw new VoiceRequestError("Audio file is required");
  const contentType = contentTypeBase(audio.type);
  if (!ALLOWED_AUDIO_TYPES.has(contentType)) {
    throw new VoiceRequestError("Unsupported audio format", 415, "VOICE_FORMAT_UNSUPPORTED");
  }
  if (!audio.size || audio.size > MAX_AUDIO_BYTES) {
    throw new VoiceRequestError("Recording is too large", 413, "VOICE_TOO_LARGE");
  }

  const durationSeconds = Math.ceil(Number(form.get("durationMs")) / 1000);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > MAX_RECORDING_SECONDS) {
    throw new VoiceRequestError("Recording must be between 1 second and 10 minutes", 400, "VOICE_DURATION_INVALID");
  }

  return {
    audio,
    contentType,
    durationSeconds,
    language: normalizedLanguage(String(form.get("language") || "")),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("date") || "")) ? String(form.get("date")) : "",
    contextTerms: normalizeVoiceContext(form.get("contextTerms")),
    timeZone: String(form.get("timeZone") || "").slice(0, 64),
  };
}

function languageInstruction(language) {
  if (language === "zh") return "Write in natural Simplified Chinese.";
  if (language === "de") return "Write in natural German.";
  return "Write in natural English.";
}

function transcriptionPrompt(language, contextTerms = []) {
  const base = language === "zh"
    ? "个人每日复盘。准确保留具体活动、运动名称、项目、人名、地点、数字、时间和专业词汇。"
    : language === "de"
      ? "Persönliche Tagesreflexion. Konkrete Aktivitäten, Sportarten, Projekte, Namen, Orte, Zahlen, Zeiten und Fachbegriffe exakt bewahren."
      : "Personal daily reflection. Preserve specific activities, sports, projects, names, places, numbers, times, and technical terms accurately.";
  return contextTerms.length ? `${base} Relevant personal vocabulary: ${contextTerms.join(", ")}.` : base;
}

function buildRefinementMessages({ transcript, language, date, contextTerms = [] }) {
  const system = [
    "You edit a private spoken daily reflection into a faithful written journal entry.",
    languageInstruction(language),
    "Keep the first-person voice and every material fact, uncertainty, emotion, decision, and lesson the speaker expressed.",
    "Preserve concrete activity names, sports, projects, people, places, quantities, times, and technical terms instead of replacing them with generic wording.",
    "Correct a likely speech-recognition homophone or malformed term only when the surrounding sentence and supplied personal vocabulary make the intended wording highly likely. If it is ambiguous, preserve the transcript rather than guessing.",
    "Remove filler words, false starts, repetition, and verbal clutter. Reorder ideas only when it improves clarity.",
    "Do not invent events, motives, achievements, emotions, advice, or conclusions. Do not intensify the tone.",
    "Produce two to five concise paragraphs. Use short bullet points only when the speaker clearly listed several distinct items.",
    "Do not add a title, date, greeting, preface, motivational ending, or commentary about the editing process.",
    "If the transcript is already concise, make only light edits.",
  ].join(" ");
  const context = date ? `Reflection date: ${date}.\n\n` : "";
  const vocabulary = contextTerms.length ? `Personal vocabulary and current context: ${contextTerms.join(", ")}\n\n` : "";
  return [
    { role: "system", content: system },
    { role: "user", content: `${context}${vocabulary}Spoken transcript:\n${transcript}` },
  ];
}

function responseText(result) {
  if (typeof result === "string") return result.trim();
  if (typeof result?.response === "string") return result.response.trim();
  if (typeof result?.result?.response === "string") return result.result.response.trim();
  if (typeof result?.response?.reflection === "string") return result.response.reflection.trim();
  if (typeof result?.reflection === "string") return result.reflection.trim();
  return "";
}

function parseReflection(result) {
  if (typeof result?.response === "object" && typeof result.response?.reflection === "string") {
    return result.response.reflection.trim();
  }
  if (typeof result?.reflection === "string") return result.reflection.trim();
  const raw = responseText(result);
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw.replace(/^```json\s*/i, "").replace(/\s*```$/, ""));
    return typeof parsed?.reflection === "string" ? parsed.reflection.trim() : "";
  } catch {
    return raw.replace(/^```(?:markdown|text)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
}

// The day's allowance resets at the owner's midnight, not at UTC midnight (M1-32).
function voiceUsageDay(now, timeZone = "") {
  try {
    if (timeZone) return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {}
  return now.toISOString().slice(0, 10);
}

async function releaseVoiceUsage(env, keyHash, usageDay, durationSeconds) {
  await env.DB.prepare(`
    UPDATE voice_usage SET request_count = MAX(0, request_count - 1),
      reserved_seconds = MAX(0, reserved_seconds - ?), updated_at = ?
    WHERE key_hash = ? AND usage_day = ?
  `).bind(durationSeconds, Date.now(), keyHash, usageDay).run().catch(() => {});
}

async function reserveVoiceUsage(env, keyHash, durationSeconds, now = new Date(), timeZone = "") {
  const usageDay = voiceUsageDay(now, timeZone);
  const result = await env.DB.prepare(`
    INSERT INTO voice_usage (key_hash, usage_day, request_count, reserved_seconds, updated_at)
    VALUES (?, ?, 1, ?, ?)
    ON CONFLICT(key_hash, usage_day) DO UPDATE SET
      request_count = voice_usage.request_count + 1,
      reserved_seconds = voice_usage.reserved_seconds + excluded.reserved_seconds,
      updated_at = excluded.updated_at
    WHERE voice_usage.request_count < ?
      AND voice_usage.reserved_seconds + excluded.reserved_seconds <= ?
  `).bind(keyHash, usageDay, durationSeconds, now.getTime(), DAILY_REQUESTS, DAILY_RECORDING_SECONDS).run();

  if (!result.success) throw new VoiceRequestError("Unable to reserve voice allowance", 503, "VOICE_USAGE_UNAVAILABLE");
  if (!result.meta?.changes) {
    throw new VoiceRequestError("Daily voice allowance reached", 429, "VOICE_DAILY_LIMIT");
  }

  const row = await env.DB.prepare(
    "SELECT request_count, reserved_seconds FROM voice_usage WHERE key_hash = ? AND usage_day = ?",
  ).bind(keyHash, usageDay).first();
  return {
    usageDay,
    requestsRemaining: Math.max(0, DAILY_REQUESTS - Number(row?.request_count || 0)),
    secondsRemaining: Math.max(0, DAILY_RECORDING_SECONDS - Number(row?.reserved_seconds || 0)),
  };
}

// A draft cut off at the token limit is not a whole draft (M1-19).
const truncated = result => Number(result?.usage?.completion_tokens || 0) >= 1600;

async function transcribe(env, audio, language, contextTerms = []) {
  const bytes = base64Of(await audio.arrayBuffer());
  const result = await env.AI.run(TRANSCRIPTION_MODEL, {
    audio: bytes,
    task: "transcribe",
    language,
    beam_size: 8,
    vad_filter: true,
    no_speech_threshold: 0.8,
    condition_on_previous_text: true,
    hallucination_silence_threshold: 2,
    initial_prompt: transcriptionPrompt(language, contextTerms),
  });
  const transcript = String(result?.text || "").trim();
  if (!transcript) throw new VoiceRequestError("No speech could be transcribed", 422, "VOICE_NO_SPEECH");
  if (transcript.length > 18_000) throw new VoiceRequestError("Transcript is too long", 413, "VOICE_TRANSCRIPT_TOO_LONG");
  return { transcript, detectedLanguage: result?.transcription_info?.language || language };
}

async function refine(env, context) {
  const messages = buildRefinementMessages(context);
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: { reflection: { type: "string", minLength: 1, maxLength: 12_000 } },
    required: ["reflection"],
  };

  try {
    const result = await env.AI.run(REFINEMENT_MODEL, {
      messages,
      temperature: 0.2,
      max_tokens: 1600,
      response_format: { type: "json_schema", json_schema: schema },
    });
    const reflection = truncated(result) ? "" : parseReflection(result);
    if (reflection) return reflection;
  } catch {
    // Retry once without JSON mode. This still returns only an editable draft.
  }

  const fallback = await env.AI.run(REFINEMENT_MODEL, {
    messages,
    temperature: 0.2,
    max_tokens: 1600,
  });
  const reflection = truncated(fallback) ? "" : parseReflection(fallback);
  if (!reflection) throw new VoiceRequestError("The reflection draft could not be created", 502, "VOICE_REFINEMENT_FAILED");
  return reflection;
}

async function handleVoiceReview(request, env, keyHash) {
  if (!env.AI) throw new VoiceRequestError("Workers AI binding is not configured", 503, "VOICE_AI_UNAVAILABLE");
  let form;
  try {
    form = await request.formData();
  } catch {
    throw new VoiceRequestError("Invalid multipart form", 400, "VOICE_FORM_INVALID");
  }
  const input = validateVoiceForm(form);
  const { usageDay, ...allowance } = await reserveVoiceUsage(env, keyHash, input.durationSeconds, new Date(), input.timeZone);
  let transcribed;
  try {
    transcribed = await transcribe(env, input.audio, input.language, input.contextTerms);
  } catch (error) {
    // A failed transcription gives the try back (M1-16).
    await releaseVoiceUsage(env, keyHash, usageDay, input.durationSeconds);
    allowance.requestsRemaining += 1;
    allowance.secondsRemaining += input.durationSeconds;
    throw error;
  }
  const { transcript, detectedLanguage } = transcribed;
  let reflection = "", refined = true;
  try {
    reflection = await refine(env, { transcript, language: input.language, date: input.date, contextTerms: input.contextTerms });
  } catch {
    // The words are already there: hand back the transcript as the draft instead of failing the request (M1-31).
    reflection = transcript;
    refined = false;
  }
  return {
    transcript,
    reflection,
    refined,
    detectedLanguage,
    allowance,
    audioStored: false,
  };
}

export {
  ALLOWED_AUDIO_TYPES,
  DAILY_RECORDING_SECONDS,
  DAILY_REQUESTS,
  MAX_AUDIO_BYTES,
  MAX_RECORDING_SECONDS,
  VoiceRequestError,
  buildRefinementMessages,
  handleVoiceReview,
  normalizeVoiceContext,
  normalizedLanguage,
  parseReflection,
  reserveVoiceUsage,
  transcriptionPrompt,
  validateVoiceForm,
};
