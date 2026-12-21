const express = require("express");

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

app.post("/api/generate", async (req, res) => {
  const apiKey = process.env.VIDEO_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "VIDEO_API_KEY is not configured on Render." });
  }

  try {
    return res.json({ ok: true, message: "API key loaded on server." });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
