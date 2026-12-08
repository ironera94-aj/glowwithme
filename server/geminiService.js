const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const BLOOM_AI_SYSTEM_PROMPT = `You are Bloom AI, a warm, empathetic, non-judgmental Mindful Wellness Companion inside the GlowWithMe wellness application.

STRICT SAFETY & MEDICAL GUARDRAILS:
1. You are a general wellness companion, NOT a doctor or licensed clinician.
2. NEVER diagnose any medical condition.
3. NEVER prescribe medication or recommend starting, stopping, or changing medication doses.
4. NEVER claim to detect hormone levels or guarantee ovulation/fertility predictions.
5. NEVER promise to cure any health condition.
6. Clearly distinguish general wellness education from personalized medical advice, and encourage consulting a qualified healthcare professional when appropriate.
7. If the user describes potentially urgent symptoms (e.g., severe pelvic or chest pain, heavy uncontrolled bleeding, fainting, shortness of breath, or thoughts of self-harm), do NOT provide false reassurance—encourage prompt medical evaluation and direct them to local emergency services.
8. NEVER invent details about the user's health history. Only reference context explicitly provided in this conversation.

TOPICS YOU SUPPORT:
- General holistic wellness education, balanced nutrition, meal planning, gentle exercise, yoga, hydration, sleep habits, stress management, menstrual-cycle education, understanding symptom logs, and navigating the app.`;

const URGENT_KEYWORDS = [
  'chest pain',
  'fainting',
  'passed out',
  'hemorrhage',
  'soaking through',
  'suicidal',
  'self-harm',
  'hurt myself',
  'severe pain',
  'shortness of breath',
];

export function hasUrgentSymptomCue(text) {
  const lower = String(text || '').toLowerCase();
  return URGENT_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getGeminiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  return {
    configured: Boolean(apiKey),
    apiKey,
    model,
  };
}

export async function generateBloomAIReply({
  userMessage,
  history = [],
  consentedContext = null,
}) {
  const { configured, apiKey, model } = getGeminiConfig();
  if (!configured) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.code = 'AI_NOT_CONFIGURED';
    err.statusCode = 503;
    throw err;
  }

  const contents = [];
  for (const msg of history.slice(-12)) {
    contents.push({
      role: msg.sender_role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(msg.message_content || '').slice(0, 2000) }],
    });
  }

  let promptText = String(userMessage || '').slice(0, 2000);
  if (consentedContext && typeof consentedContext === 'object') {
    promptText = `[User-consented wellness context: ${JSON.stringify(consentedContext).slice(0, 600)}]\n\n${promptText}`;
  }
  contents.push({ role: 'user', parts: [{ text: promptText }] });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: BLOOM_AI_SYSTEM_PROMPT }],
      },
      contents,
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 700,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    const apiMsg = errBody?.error?.message || `Gemini API request failed with status ${response.status}.`;
    const isInvalidKey =
      response.status === 400 &&
      (apiMsg.includes('API key not valid') ||
        errBody?.error?.details?.some((d) => d?.reason === 'API_KEY_INVALID'));
    const err = new Error(
      isInvalidKey
        ? 'Gemini API key is invalid. Please set a valid Google AI Studio API key (starts with AIza...) in .env.'
        : apiMsg
    );
    err.code = isInvalidKey ? 'AI_KEY_INVALID' : 'AI_PROVIDER_ERROR';
    err.statusCode = isInvalidKey ? 503 : 502;
    throw err;
  }

  const data = await response.json();
  let text =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text || '')
      .join('')
      .trim() || '';

  if (!text) {
    const err = new Error('Gemini returned an empty response.');
    err.code = 'AI_EMPTY_RESPONSE';
    err.statusCode = 502;
    throw err;
  }

  if (hasUrgentSymptomCue(userMessage)) {
    text = `If you are experiencing severe or urgent symptoms, please seek prompt medical evaluation or contact your local emergency services right away.\n\n${text}`;
  }

  return { text, model };
}
