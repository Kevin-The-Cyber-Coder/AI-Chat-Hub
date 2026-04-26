import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, folders } from "@workspace/db";
import { CreateFolderBody, UpdateFolderBody } from "@workspace/api-zod";

const router = Router();

router.get("/folders", async (req, res) => {
  try {
    const all = await db.select().from(folders).orderBy(folders.name);
    res.json({ folders: all });
  } catch (err) {
    req.log.error({ err }, "Failed to list folders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/folders", async (req, res) => {
  try {
    const parsed = CreateFolderBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const [folder] = await db
      .insert(folders)
      .values({ name: parsed.data.name, color: parsed.data.color || null })
      .returning();
    res.status(201).json(folder);
  } catch (err) {
    req.log.error({ err }, "Failed to create folder");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/folders/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const parsed = UpdateFolderBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.color !== undefined) updates.color = parsed.data.color;

    const [updated] = await db
      .update(folders)
      .set(updates)
      .where(eq(folders.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update folder");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/folders/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(folders).where(eq(folders.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete folder");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
