const express = require("express");
const app = express();
app.use(express.json());
app.use(express.static(__dirname));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasVideoKey: Boolean(process.env.VIDEO_API_KEY),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post("/api/generate", async (req, res) => {
  const apiKey = process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API key is not configured on Render." });
  }

  return res.json({
    ok: true,
    message: "Backend connected. Wire provider API here.",
    prompt: req.body?.prompt || "",
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
