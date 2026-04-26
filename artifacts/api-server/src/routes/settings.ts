import { Router } from "express";
import { db, settings } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";

const router = Router();

async function getOrCreateSettings() {
  const all = await db.select().from(settings).limit(1);
  if (all.length > 0) return all[0];
  const [created] = await db.insert(settings).values({}).returning();
  return created;
}

router.get("/settings", async (req, res) => {
  try {
    const s = await getOrCreateSettings();
    res.json(s);
  } catch (err) {
    req.log.error({ err }, "Failed to get settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/settings", async (req, res) => {
  try {
    const parsed = UpdateSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const existing = await getOrCreateSettings();
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    const data = parsed.data;
    if (data.theme !== undefined) updates.theme = data.theme;
    if (data.defaultModel !== undefined) updates.defaultModel = data.defaultModel;
    if (data.fontSize !== undefined) updates.fontSize = data.fontSize;
    if (data.streamingEnabled !== undefined) updates.streamingEnabled = data.streamingEnabled;
    if (data.soundEnabled !== undefined) updates.soundEnabled = data.soundEnabled;
    if (data.systemPrompt !== undefined) updates.systemPrompt = data.systemPrompt;
    if (data.showTokenCount !== undefined) updates.showTokenCount = data.showTokenCount;
    if (data.showFollowUpSuggestions !== undefined) updates.showFollowUpSuggestions = data.showFollowUpSuggestions;
    if (data.sendOnEnter !== undefined) updates.sendOnEnter = data.sendOnEnter;

    const [updated] = await db
      .update(settings)
      .set(updates)
      .where(eq(settings.id, existing.id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
