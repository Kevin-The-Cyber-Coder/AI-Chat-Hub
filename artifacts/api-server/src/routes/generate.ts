import { Router } from "express";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

router.post("/generate/image", requireAuth, async (req, res) => {
  try {
    const { prompt, size = "1024x1024", aspectRatio } = req.body;
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "prompt is required" });
    }

    // Map aspect ratios to supported sizes
    let imgSize: "1024x1024" | "512x512" | "256x256" = "1024x1024";
    if (size === "512x512") imgSize = "512x512";
    else if (size === "256x256") imgSize = "256x256";

    const buffer = await generateImageBuffer(prompt.slice(0, 1000), imgSize);
    const base64 = buffer.toString("base64");

    res.json({
      url: `data:image/png;base64,${base64}`,
      prompt,
      size: imgSize,
    });
  } catch (err: any) {
    req.log.error({ err }, "Failed to generate image");
    res.status(500).json({ error: err?.message || "Failed to generate image" });
  }
});

export default router;
