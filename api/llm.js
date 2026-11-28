// Vercel serverless function: server-side proxy to Gemini so the API key never reaches the browser.
// The browser runs the tool loop (tools execute against the live records in the page);
// this function only forwards one generateContent call at a time.
// Env: GEMINI_API_KEY (required), GEMINI_MODEL (optional, default gemini-2.5-flash).

const MAX_BYTES = 400000;

// Gemini expects OpenAPI-style upper-case type names.
function fixSchema(s) {
  if (!s || typeof s !== "object") return s;
  if (Array.isArray(s)) return s.map(fixSchema);
  const o = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === "type" && typeof v === "string") o.type = v.toUpperCase();
    else if (k === "additionalProperties" || k === "$schema") continue;
    else o[k] = fixSchema(v);
  }
  return o;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "GEMINI_API_KEY is not set on the server." });
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const raw = JSON.stringify(body);
  if (raw.length > MAX_BYTES) return res.status(413).json({ error: "Request too large." });
  // Forward only the fields the client is allowed to set.
  const payload = {
    systemInstruction: body.systemInstruction,
    contents: Array.isArray(body.contents) ? body.contents.slice(-40) : [],
    tools: Array.isArray(body.tools) ? body.tools.map((t) => ({ functionDeclarations: (t.functionDeclarations || []).map((f) => ({ name: f.name, description: f.description, parameters: f.parameters ? fixSchema(f.parameters) : undefined })) })) : undefined,
    generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
  };
  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").replace(/[^a-z0-9.\-]/gi, "");
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
    });
    const text = await r.text();
    res.status(r.status).setHeader("content-type", "application/json").send(text);
  } catch (e) {
    res.status(502).json({ error: "Upstream model request failed." });
  }
};
