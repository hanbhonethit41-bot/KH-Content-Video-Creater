const express = require("express");
const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const APINEX_BASE_URL = "https://api.apinex.bond/v1";

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasVideoKey: Boolean(process.env.VIDEO_API_KEY),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post("/api/script", async (req, res) => {
  const apiKey = process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API key is not configured on Render." });
  }

  const idea = (req.body?.idea || "").trim();
  const scenes = Number(req.body?.scenes) || 4;
  const style = (req.body?.style || "Cinematic Realistic").trim();
  const model = (req.body?.model || "deepseek-v4.1-flash-1017-uncensored").trim();

  if (!idea) {
    return res.status(400).json({ error: "Idea is required." });
  }

  const systemPrompt = [
    "You are a bilingual Myanmar and English short-form 9:16 video script director.",
    `Create exactly ${scenes} scenes in style: ${style}.`,
    "For each scene, provide: Character Consistency Lock, Visual Scene Prompt (English), Camera Movement, Duration (seconds), and Myanmar Subtitle/Dialogue.",
    "Keep formatting clean and easy to copy into a video generator."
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
      return res.status(response.status || 502).json({ error: rawText || "Invalid JSON from APInex." });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || data?.message || "APInex script request failed.",
        details: data,
      });
    }

    const scriptText =
      data?.choices?.[0]?.message?.content ||
      data?.output_text ||
      "";

    return res.json({
      ok: true,
      model,
      script: scriptText,
    });
  } catch (err) {
    return res.status(502).json({ error: err.message || "Network error calling APInex." });
  }
});

app.post("/api/generate", async (req, res) => {
  const apiKey = process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API key is not configured on Render." });
  }

  return res.json({
    ok: true,
    message: "Backend connected. Wire video provider API here.",
    prompt: req.body?.prompt || "",
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
