require("dotenv").config();

const { solveQuestion } = require("./services/ai-engine");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet());

// Allow requests from the Chrome extension and local development.
app.use(cors({
  origin(origin, callback) {
    const allowed =
      !origin ||
      /^chrome-extension:\/\/[a-p]{32}$/.test(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

    if (allowed) {
      return callback(null, true);
    }

    callback(new Error("Origin not allowed by CORS."));
  }
}));

app.use(express.json({ limit: "20kb" }));

// Limit API requests.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again later."
  }
});

app.use("/api/", apiLimiter);

// Backend health check.
app.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "CBS-quiz-backend",
    status: "running"
  });
});

// AI endpoint — provider integration will be added next.
app.post("/api/solve", async (req, res) => {
  const {
    question,
    options = [],
    type = "unknown",
    provider = "multi"
  } = req.body;

  if (typeof question !== "string" || question.trim().length < 8) {
    return res.status(400).json({
      success: false,
      error: "A valid question is required."
    });
  }

  if (
    !Array.isArray(options) ||
    options.length > 20 ||
    options.some(option => typeof option !== "string")
  ) {
    return res.status(400).json({
      success: false,
      error: "Invalid answer options."
    });
  }

  const allowedProviders = [
    "multi", "gemini", "openai", "openrouter", "groq"
  ];

  if (!allowedProviders.includes(provider)) {
    return res.status(400).json({
      success: false,
      error: "Unsupported AI provider."
    });
  }

  try {
    const result = await solveQuestion({
      question: question.trim(),
      options,
      type,
      provider
    });

    return res.json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error("AI engine error:", error.message);

    return res.status(502).json({
      success: false,
      error: error.message
    });
  }
});  

// Unknown routes.
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found."
  });
});

// Central error handler.
app.use((err, req, res, next) => {
  console.error("Backend error:", err.message);

  res.status(500).json({
    error: "An internal backend error occurred."
  });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`CBS-quiz-backend running at http://localhost:${PORT}`);
});
