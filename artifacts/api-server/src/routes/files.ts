import { Router } from "express";
import { UploadFileBody } from "@workspace/api-zod";

const router = Router();

router.post("/files/upload", async (req, res) => {
  try {
    const parsed = UploadFileBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const { name, mimeType, size, dataUrl } = parsed.data;

    // For now, store the file info (in production, would upload to object storage)
    const id = `file_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    res.json({
      id,
      name,
      type: mimeType,
      size,
      url: dataUrl,
      extractedText: null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to upload file");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
