const path = require("path");
const fs = require("fs");
const express = require("express");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

const APINEX_BASE_URL = "https://api.apinex.bond/v1";
const ALLOWED_DURATIONS = [8, 10, 15, 20, 30, 60, 120];
const DEFAULT_MODEL = "deepseek-v4.1-flash-1017-uncensored";

function normalizeDuration(input) {
  const num = Number(input);
  return ALLOWED_DURATIONS.includes(num) ? num : 8;
}

function buildScenePlan(durationSeconds) {
  if (durationSeconds === 8) return [{ scene: 1, start: 0, end: 8, sec: 8 }];
  if (durationSeconds === 10) return [{ scene: 1, start: 0, end: 10, sec: 10 }];
  if (durationSeconds === 15) {
    return [
      { scene: 1, start: 0, end: 8, sec: 8 },
      { scene: 2, start: 8, end: 15, sec: 7 },
    ];
  }
  if (durationSeconds === 20) {
    return [
      { scene: 1, start: 0, end: 10, sec: 10 },
      { scene: 2, start: 10, end: 20, sec: 10 },
    ];
  }
  if (durationSeconds === 30) {
    return [
      { scene: 1, start: 0, end: 10, sec: 10 },
      { scene: 2, start: 10, end: 20, sec: 10 },
      { scene: 3, start: 20, end: 30, sec: 10 },
    ];
  }

  const chunk = 15;
  const plan = [];
  let cursor = 0;
  let idx = 1;
  while (cursor < durationSeconds) {
    const sec = Math.min(chunk, durationSeconds - cursor);
    plan.push({ scene: idx, start: cursor, end: cursor + sec, sec });
    cursor += sec;
    idx += 1;
  }
  return plan;
}

function getApiKey() {
  return process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY || "";
}

app.get("/", (req, res) => {
  const indexPath = path.join(__dirname, "index.html");
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  return res.status(200).send("KH-Content-Video-Creater server is running.");
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasVideoKey: Boolean(process.env.VIDEO_API_KEY),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    allowedDurations: ALLOWED_DURATIONS,
  });
});

app.post("/api/script", async (req, res) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(500).json({ error: "API key is not configured on Render." });
  }

  const idea = String(req.body?.idea || "").trim();
  if (!idea) {
    return res.status(400).json({ error: "Idea is required." });
  }

  const duration = normalizeDuration(req.body?.duration);
  const style = String(req.body?.style || "Cinematic Realistic").trim();
  const model = String(req.body?.model || DEFAULT_MODEL).trim();
  const plan = buildScenePlan(duration);
  const planText = plan
    .map((p) => `Scene ${p.scene}: ${p.start}s–${p.end}s (${p.sec}s)`)
    .join(", ");

  const systemPrompt = [
    "You are a bilingual Myanmar and English short-form 9:16 video script director.",
    `Total duration: ${duration}s (allowed: 8, 10, 15, 20, 30, 60, 120s). Style: ${style}.`,
    `Breakdown: ${planText}.`,
    "For each scene include: Time Range, Character Consistency Lock, English Visual Prompt, Camera Movement, and Myanmar Subtitle/Dialogue.",
  ].join(" ");

  try {
    const response = await fetch(`${APINEX_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: idea },
        ],
      }),
    });

    const rawText = await response.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      return res.status(response.status || 502).json({
        error: rawText || "Invalid JSON response from APInex.",
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || data?.message || "APInex script request failed.",
      });
    }

    const scriptText = data?.choices?.[0]?.message?.content || data?.output_text || "";
    return res.json({
      ok: true,
      model,
      duration,
      scenes: plan.length,
      plan,
      script: scriptText,
    });
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Network error calling APInex." });
  }
});

app.post("/api/generate", async (req, res) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(500).json({ error: "API key is not configured on Render." });
  }

  return res.json({
    ok: true,
    duration: normalizeDuration(req.body?.duration),
    message: "Video provider is not wired yet. Use Prompt Studio (/api/script) for scripts.",
    prompt: String(req.body?.prompt || ""),
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
