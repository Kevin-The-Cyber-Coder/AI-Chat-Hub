import { Router } from "express";

const router = Router();

const AVAILABLE_MODELS = [
  {
    id: "gpt-5.4",
    name: "GPT-5.4",
    provider: "OpenAI",
    description: "Most capable general-purpose model",
    contextWindow: 128000,
    supportsVision: true,
    supportsStreaming: true,
    isReasoning: false,
    isFast: false,
  },
  {
    id: "gpt-5.2",
    name: "GPT-5.2",
    provider: "OpenAI",
    description: "Good for most tasks",
    contextWindow: 128000,
    supportsVision: true,
    supportsStreaming: true,
    isReasoning: false,
    isFast: false,
  },
  {
    id: "gpt-5-mini",
    name: "GPT-5 Mini",
    provider: "OpenAI",
    description: "Cost-effective for high-volume tasks",
    contextWindow: 128000,
    supportsVision: true,
    supportsStreaming: true,
    isReasoning: false,
    isFast: true,
  },
  {
    id: "gpt-5-nano",
    name: "GPT-5 Nano",
    provider: "OpenAI",
    description: "Fastest and cheapest",
    contextWindow: 128000,
    supportsVision: false,
    supportsStreaming: true,
    isReasoning: false,
    isFast: true,
  },
  {
    id: "o4-mini",
    name: "o4-mini",
    provider: "OpenAI",
    description: "Best thinking model for complex reasoning",
    contextWindow: 200000,
    supportsVision: true,
    supportsStreaming: true,
    isReasoning: true,
    isFast: false,
  },
  {
    id: "o3",
    name: "o3",
    provider: "OpenAI",
    description: "Thinking model, slower but more intelligent",
    contextWindow: 200000,
    supportsVision: true,
    supportsStreaming: true,
    isReasoning: true,
    isFast: false,
  },
];

router.get("/models", async (req, res) => {
  try {
    res.json({ models: AVAILABLE_MODELS });
  } catch (err) {
    req.log.error({ err }, "Failed to list models");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
