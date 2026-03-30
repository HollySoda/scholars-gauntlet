const https = require("https");

const VALID_CODES = {
  "GAUNTLET-DEMO-0000": { used: false, buyer: "demo" },
  "GAUNTLET-A1B2-C3D4": { used: false, buyer: "" },
  "GAUNTLET-E5F6-G7H8": { used: false, buyer: "" },
  "GAUNTLET-I9J0-K1L2": { used: false, buyer: "" },
  "GAUNTLET-M3N4-O5P6": { used: false, buyer: "" },
  "GAUNTLET-Q7R8-S9T0": { used: false, buyer: "" },
  "GAUNTLET-U1V2-W3X4": { used: false, buyer: "" },
  "GAUNTLET-Y5Z6-A7B8": { used: false, buyer: "" },
  "GAUNTLET-C9D0-E1F2": { used: false, buyer: "" },
  "GAUNTLET-G3H4-I5J6": { used: false, buyer: "" },
};

const MAX_USES_PER_CODE = 50;
const usageTracker = {};

exports.handler = async function (event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };
  if (event.httpMethod !== "POST") return respond(405, { error: "Method not allowed" }, headers);

  let body;
  try { body = JSON.parse(event.body); } catch { return respond(400, { error: "Invalid request body" }, headers); }

  const { code, subject, topics, context } = body;
  const codeEntry = VALID_CODES[code?.toUpperCase()];
  if (!codeEntry) return respond(403, { error: "Invalid access code. Check your purchase confirmation email." }, headers);
  if (codeEntry.used) return respond(403, { error: "This access code has been revoked. Contact support." }, headers);
  const uses = usageTracker[code] || 0;
  if (uses >= MAX_USES_PER_CODE) return respond(403, { error: `Code has reached its limit (${MAX_USES_PER_CODE} grimoires).` }, headers);
  if (!subject || !topics || !Array.isArray(topics) || topics.length === 0) return respond(400, { error: "Subject and topics are required." }, headers);
  if (topics.length > 8) return respond(400, { error: "Maximum 8 topics allowed." }, headers);

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (!anthropicKey) return respond(500, { error: "Server configuration error. Contact support." }, headers);

  try {
    const aiResponse = await callAnthropic(anthropicKey, buildPrompt(subject, topics, context));
    usageTracker[code] = uses + 1;
    return { statusCode: 200, headers, body: JSON.stringify({ success: true, content: aiResponse, usesRemaining: MAX_USES_PER_CODE - (uses + 1) }) };
  } catch (err) {
    console.error("Anthropic API error:", err);
    return respond(500, { error: "The arcane forces faltered. Please try again." }, headers);
  }
};

function callAnthropic(apiKey, prompt) {
  return new Promise((resolve, reject) => {
    const requestBody = JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 6000, messages: [{ role: "user", content: prompt }] });
    const options = { hostname: "api.anthropic.com", path: "/v1/messages", method: "POST", headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Length": Buffer.byteLength(requestBody) } };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) return reject(new Error(parsed.error.message));
          resolve(parsed.content?.[0]?.text || "");
        } catch (e) { reject(e); }
      });
    });
    req.on("error", reject);
    req.write(requestBody);
    req.end();
  });
}

function buildPrompt(subject, topics, context) {
  return `You are generating comprehensive study content for a gamified study app called "The Scholar's Gauntlet".

Subject: ${subject}
Topics: ${topics.join(", ")}
${context ? `Additional context/notes: ${context}` : ""}

Return ONLY a valid JSON object (no markdown, no backticks, pure JSON):
{
  "topics": {
    "<topic name>": {
      "summary": "2-3 sentence overview of this topic",
      "keyConcepts": [
        { "term": "term name", "explanation": "clear 1-2 sentence explanation of this concept" }
      ],
      "focusPoints": ["specific thing to focus on", "another key thing to remember", "common mistake to avoid"],
      "flashcards": [
        { "front": "term or question", "back": "answer or definition" }
      ],
      "quiz": [
        { "question": "question text", "options": ["A) option", "B) option", "C) option", "D) option"], "correct": 0, "explanation": "why this answer is correct" }
      ],
      "matching": [
        { "term": "term", "definition": "matching definition" }
      ]
    }
  }
}

Requirements per topic:
- summary: 2-3 sentences
- keyConcepts: 4-6 key concepts with clear explanations
- focusPoints: 3-4 bullet points — what to focus on, what's commonly confused, exam tips
- flashcards: exactly 6 cards
- quiz: exactly 5 questions (correct is 0-indexed integer 0-3)
- matching: exactly 5 pairs

Make all content accurate and educational for ${subject}. Return ONLY valid JSON.`;
}

function respond(status, body, headers = { "Content-Type": "application/json" }) {
  return { statusCode: status, headers, body: JSON.stringify(body) };
}
