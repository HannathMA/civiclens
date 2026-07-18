/**
 * CivicLens AI Service — powered entirely by Google Gemini
 *
 * Models used:
 *   gemini-2.0-flash   → image vision, audio transcription, text classification,
 *                         safety tips, fake-report scoring
 *   text-embedding-004 → semantic embeddings for duplicate detection
 *
 * All features fall back to rule-based logic when GEMINI_API_KEY is not set.
 */

const fs   = require('fs');
const path = require('path');

// ── Gemini SDK init ────────────────────────────────────────
let genAI   = null;
let model   = null;   // gemini-2.0-flash
let embModel = null;  // text-embedding-004

function getGenAI() {
  if (genAI) return genAI;
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  genAI    = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  model    = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  embModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
  return genAI;
}

const GEMINI_ENABLED = () => !!process.env.GEMINI_API_KEY;

// ── Category list ──────────────────────────────────────────
const CATEGORIES = [
  'water_leakage', 'fire', 'road_accident', 'electrical_hazard',
  'building_damage', 'flooding', 'waste_overflow', 'pothole',
  'tree_fall', 'other',
];

// Authority routing map
const CATEGORY_AUTHORITY = {
  water_leakage:     'water_authority',
  fire:              'fire_force',
  road_accident:     'police',
  electrical_hazard: 'kseb',
  building_damage:   'pwd',
  flooding:          'fire_force',
  waste_overflow:    'water_authority',
  pothole:           'pwd',
  tree_fall:         'pwd',
  other:             'police',
};

// Safety tips per category
const SAFETY_TIPS_FALLBACK = {
  fire:              ['Evacuate the area immediately', 'Call 101 for Fire Force', 'Do not re-enter until cleared'],
  electrical_hazard: ['Do not touch wires or poles', 'Keep others away from the area', 'Call KSEB emergency: 1912'],
  flooding:          ['Move to higher ground', 'Avoid walking in floodwater', 'Stay away from drains and culverts'],
  road_accident:     ['Call 112 for emergency services', 'Do not move injured persons', 'Secure the scene'],
  building_damage:   ['Evacuate immediately', 'Call Kerala Fire Force: 101', 'Do not re-enter structure'],
  default:           ['Keep a safe distance', 'Alert nearby residents', 'Wait for authorities'],
};

// ── Utility: file → base64 ─────────────────────────────────
function fileToBase64(filePath) {
  const buf = fs.readFileSync(filePath);
  return buf.toString('base64');
}

function guessMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.png': 'image/png',  '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.webm': 'audio/webm', '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
  };
  return map[ext] || 'application/octet-stream';
}

// ── 1. Image Classification via Gemini Vision ──────────────
async function classifyImage(imagePath) {
  if (!GEMINI_ENABLED()) return classifyImageFallback(imagePath);

  try {
    getGenAI();
    const base64 = fileToBase64(imagePath);
    const mime   = guessMime(imagePath);

    const prompt = `You are a civic hazard classification AI for Kerala, India.
Analyze this image and classify it into ONE of these categories:
${CATEGORIES.join(', ')}

Also assess the severity (low / medium / high / critical) based on visible danger to life or property.
Provide safety tips if the situation is dangerous.

Respond ONLY with valid JSON in this exact format:
{
  "category": "<category>",
  "confidence": <0.0 to 1.0>,
  "severity": "<low|medium|high|critical>",
  "description": "<one-sentence summary of what you see>",
  "safetyTips": ["<tip1>", "<tip2>", "<tip3>"]
}`;

    const result = await model.generateContent([
      { inlineData: { mimeType: mime, data: base64 } },
      prompt,
    ]);

    const text = result.response.text().trim();
    const json = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);

    return {
      category:    CATEGORIES.includes(json.category) ? json.category : 'other',
      confidence:  Math.min(1, Math.max(0, parseFloat(json.confidence) || 0.8)),
      severity:    ['low','medium','high','critical'].includes(json.severity) ? json.severity : 'medium',
      description: json.description || null,
      safetyTips:  Array.isArray(json.safetyTips) ? json.safetyTips.slice(0, 5) : [],
      provider:    'gemini-vision',
    };
  } catch (err) {
    console.error('[Gemini Vision] Error:', err.message);
    return classifyImageFallback(imagePath);
  }
}

// ── 2. Audio Transcription + Classification ────────────────
async function transcribeAndClassifyAudio(audioPath) {
  if (!GEMINI_ENABLED()) {
    return { transcript: null, category: 'other', confidence: 0.5, severity: 'medium', safetyTips: [] };
  }

  try {
    getGenAI();
    const base64 = fileToBase64(audioPath);
    const mime   = guessMime(audioPath);

    const prompt = `You are processing a voice report of a civic emergency in Kerala, India.
The caller may speak Malayalam, English, or Manglish (mixed).

1. Transcribe the audio accurately
2. Classify the emergency type into ONE of: ${CATEGORIES.join(', ')}
3. Assess severity: low / medium / high / critical
4. Extract safety tips if relevant

Respond ONLY with valid JSON:
{
  "transcript": "<full transcription>",
  "category": "<category>",
  "confidence": <0.0 to 1.0>,
  "severity": "<low|medium|high|critical>",
  "language": "<en|ml|mixed>",
  "safetyTips": ["<tip1>", "<tip2>"]
}`;

    const result = await model.generateContent([
      { inlineData: { mimeType: mime, data: base64 } },
      prompt,
    ]);

    const text = result.response.text().trim();
    const json = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);

    return {
      transcript: json.transcript || null,
      category:   CATEGORIES.includes(json.category) ? json.category : 'other',
      confidence: parseFloat(json.confidence) || 0.75,
      severity:   ['low','medium','high','critical'].includes(json.severity) ? json.severity : 'medium',
      language:   json.language || 'en',
      safetyTips: Array.isArray(json.safetyTips) ? json.safetyTips : [],
      provider:   'gemini-audio',
    };
  } catch (err) {
    console.error('[Gemini Audio] Error:', err.message);
    return { transcript: null, category: 'other', confidence: 0.5, severity: 'medium', safetyTips: [] };
  }
}

// ── 3. Text Classification ─────────────────────────────────
async function classifyText(description) {
  if (!GEMINI_ENABLED() || !description?.trim()) {
    return classifyTextFallback(description);
  }

  try {
    getGenAI();

    const prompt = `You are a civic hazard classifier for Kerala, India.
Classify this citizen report into ONE category: ${CATEGORIES.join(', ')}

Report: "${description}"

Respond ONLY with valid JSON:
{
  "category": "<category>",
  "confidence": <0.0 to 1.0>,
  "severity": "<low|medium|high|critical>",
  "safetyTips": ["<tip1>", "<tip2>"]
}`;

    const result = await model.generateContent(prompt);
    const text   = result.response.text().trim();
    const json   = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);

    return {
      category:   CATEGORIES.includes(json.category) ? json.category : 'other',
      confidence: parseFloat(json.confidence) || 0.8,
      severity:   ['low','medium','high','critical'].includes(json.severity) ? json.severity : 'medium',
      safetyTips: Array.isArray(json.safetyTips) ? json.safetyTips.slice(0, 5) : [],
      provider:   'gemini-text',
    };
  } catch (err) {
    console.error('[Gemini Text] Error:', err.message);
    return classifyTextFallback(description);
  }
}

// ── 4. Safety Tips Generation ──────────────────────────────
async function generateSafetyTips(category, severity) {
  if (!GEMINI_ENABLED()) {
    return SAFETY_TIPS_FALLBACK[category] || SAFETY_TIPS_FALLBACK.default;
  }

  try {
    getGenAI();

    const prompt = `A citizen in Kerala, India just reported a "${category.replace(/_/g, ' ')}" incident with ${severity} severity.
Generate 3–5 immediate safety tips for people near the scene.
Keep tips short, actionable, and specific to Kerala context.

Respond ONLY with a JSON array of strings:
["<tip1>", "<tip2>", "<tip3>"]`;

    const result = await model.generateContent(prompt);
    const text   = result.response.text().trim();
    const arr    = JSON.parse(text.match(/\[[\s\S]*\]/)[0]);
    return Array.isArray(arr) ? arr.slice(0, 5) : (SAFETY_TIPS_FALLBACK[category] || SAFETY_TIPS_FALLBACK.default);
  } catch {
    return SAFETY_TIPS_FALLBACK[category] || SAFETY_TIPS_FALLBACK.default;
  }
}

// ── 5. Fake Report Scoring ─────────────────────────────────
async function scoreFakeReport({ description, transcript, category, severity, mediaCount, userTrustScore }) {
  if (!GEMINI_ENABLED()) {
    return scoreFakeReportFallback({ description, transcript, category, severity, mediaCount, userTrustScore });
  }

  try {
    getGenAI();

    const text = description || transcript || '';
    const prompt = `You are a fake report detection AI for a civic hazard platform in Kerala, India.
Analyze this report and estimate the probability that it is genuine (not fake, spam, or a prank).

Report details:
- Category: ${category || 'unknown'}
- Severity claimed: ${severity}
- Description: "${text.substring(0, 500)}"
- Has photos/audio: ${mediaCount > 0 ? 'yes (' + mediaCount + ' files)' : 'no'}
- Reporter trust score (historical): ${userTrustScore.toFixed(2)} (range 0–2, 1 = neutral)

Consider:
- Does the description match the category?
- Is the text coherent, specific, and plausible?
- Are there red flags (testing, jokes, gibberish)?
- Photos/audio increase credibility

Respond ONLY with valid JSON:
{
  "genuineScore": <0.0 to 1.0>,
  "flags": ["<reason if suspicious>"],
  "recommendation": "<keep|review|reject>"
}`;

    const result = await model.generateContent(prompt);
    const json   = JSON.parse(result.response.text().trim().match(/\{[\s\S]*\}/)[0]);

    return {
      genuineScore:   Math.min(1, Math.max(0, parseFloat(json.genuineScore) || 0.7)),
      flags:          Array.isArray(json.flags) ? json.flags : [],
      recommendation: ['keep','review','reject'].includes(json.recommendation) ? json.recommendation : 'keep',
      provider:       'gemini-fakescore',
    };
  } catch (err) {
    console.error('[Gemini FakeScore] Error:', err.message);
    return scoreFakeReportFallback({ description, transcript, category, severity, mediaCount, userTrustScore });
  }
}

// ── 6. Text Embeddings (for duplicate detection) ───────────
async function getTextEmbedding(text) {
  if (!GEMINI_ENABLED() || !text?.trim()) return null;

  try {
    getGenAI();
    const result = await embModel.embedContent(text.substring(0, 2000));
    return result.embedding.values; // float[]
  } catch (err) {
    console.error('[Gemini Embedding] Error:', err.message);
    return null;
  }
}

// Cosine similarity between two float arrays
function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot   += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ── 7. Master classify — picks best available input ────────
async function classifyReport({ imagePaths = [], audioPath, description, severity, mediaCount = 0, userTrustScore = 1.0 }) {
  let result = { category: 'other', confidence: 0.5, severity: severity || 'medium', safetyTips: [], provider: 'fallback' };

  // Priority: image > audio > text
  if (imagePaths.length > 0) {
    const imgResult = await classifyImage(imagePaths[0]);
    if (imgResult.confidence > result.confidence) {
      result = { ...result, ...imgResult };
    }
    // If multiple images, fuse confidence
    for (let i = 1; i < Math.min(imagePaths.length, 3); i++) {
      const r2 = await classifyImage(imagePaths[i]);
      if (r2.category === result.category) result.confidence = Math.min(1, result.confidence + 0.05);
    }
  }

  if (audioPath && result.confidence < 0.85) {
    const audioResult = await transcribeAndClassifyAudio(audioPath);
    if (audioResult.confidence > result.confidence) {
      result = {
        ...result,
        category:   audioResult.category,
        confidence: audioResult.confidence,
        transcript: audioResult.transcript,
        severity:   audioResult.severity || result.severity,
      };
    }
    if (!result.safetyTips?.length && audioResult.safetyTips?.length) {
      result.safetyTips = audioResult.safetyTips;
    }
  }

  if (description && result.confidence < 0.8) {
    const textResult = await classifyText(description);
    if (textResult.confidence > result.confidence) {
      result = {
        ...result,
        category:   textResult.category,
        confidence: textResult.confidence,
        severity:   textResult.severity || result.severity,
      };
    }
    if (!result.safetyTips?.length && textResult.safetyTips?.length) {
      result.safetyTips = textResult.safetyTips;
    }
  }

  // Generate safety tips if still missing (high/critical)
  if (!result.safetyTips?.length && ['high','critical'].includes(result.severity)) {
    result.safetyTips = await generateSafetyTips(result.category, result.severity);
  }

  // Fake score
  const fakeResult = await scoreFakeReport({
    description, transcript: result.transcript,
    category: result.category, severity: result.severity,
    mediaCount, userTrustScore,
  });
  result.genuineScore   = fakeResult.genuineScore;
  result.fakeFlags      = fakeResult.flags;
  result.fakeRecommendation = fakeResult.recommendation;

  // Authority type recommendation
  result.authorityType = CATEGORY_AUTHORITY[result.category] || 'police';

  return result;
}

// ── Fallback helpers (no Gemini key) ──────────────────────
function classifyImageFallback(imagePath) {
  // Return neutral classification
  return {
    category: 'other', confidence: 0.5, severity: 'medium',
    description: null, safetyTips: [], provider: 'mock',
  };
}

function classifyTextFallback(description) {
  if (!description) return { category: 'other', confidence: 0.5, severity: 'medium', safetyTips: [] };
  const d = description.toLowerCase();
  const rules = [
    { kw: ['fire','flame','burn','smoke','blazing'],            cat: 'fire',              sev: 'high' },
    { kw: ['water','pipe','burst','leak','flood','drain'],      cat: 'water_leakage',     sev: 'medium' },
    { kw: ['accident','crash','collision','injured','vehicle'], cat: 'road_accident',     sev: 'high' },
    { kw: ['electric','wire','cable','kseb','shock','spark'],   cat: 'electrical_hazard', sev: 'high' },
    { kw: ['building','collapse','crack','wall','roof'],        cat: 'building_damage',   sev: 'high' },
    { kw: ['flood','waterlog','overflow','swamp'],              cat: 'flooding',           sev: 'medium' },
    { kw: ['waste','garbage','sewage','smell','dump'],          cat: 'waste_overflow',    sev: 'low' },
    { kw: ['pothole','road','broken','damaged'],                cat: 'pothole',            sev: 'low' },
    { kw: ['tree','branch','fallen'],                           cat: 'tree_fall',          sev: 'medium' },
  ];
  for (const rule of rules) {
    if (rule.kw.some(k => d.includes(k))) {
      return { category: rule.cat, confidence: 0.7, severity: rule.sev, safetyTips: [], provider: 'keyword-fallback' };
    }
  }
  return { category: 'other', confidence: 0.5, severity: 'medium', safetyTips: [], provider: 'keyword-fallback' };
}

function scoreFakeReportFallback({ description, mediaCount, userTrustScore }) {
  const hasContent = !!(description?.trim());
  const baseScore  = hasContent ? 0.75 : 0.5;
  const mediaBonus = Math.min(0.2, mediaCount * 0.05);
  const trustAdj   = (userTrustScore - 1) * 0.1;
  return {
    genuineScore: Math.min(1, baseScore + mediaBonus + trustAdj),
    flags: [],
    recommendation: 'keep',
    provider: 'fallback',
  };
}

module.exports = {
  classifyReport,
  classifyImage,
  classifyText,
  transcribeAndClassifyAudio,
  generateSafetyTips,
  scoreFakeReport,
  getTextEmbedding,
  cosineSimilarity,
  CATEGORY_AUTHORITY,
  CATEGORIES,
};
