import { Router } from "express";
import { eq, desc, ilike, and } from "drizzle-orm";
import { db, conversations, messages, folders } from "@workspace/db";
import {
  CreateConversationBody,
  UpdateConversationBody,
} from "@workspace/api-zod";
import { requireAuth, getUserId } from "../middlewares/requireAuth";

const router = Router();

router.get("/conversations", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req)!;
    const search = req.query.search as string | undefined;
    const folderId = req.query.folderId as string | undefined;
    const pinned = req.query.pinned as string | undefined;
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;

    const conditions: ReturnType<typeof eq>[] = [eq(conversations.userId, userId), eq(conversations.archived, false)];
    if (search) conditions.push(ilike(conversations.title, `%${search}%`));
    if (folderId) conditions.push(eq(conversations.folderId, parseInt(folderId)));
    if (pinned === "true") conditions.push(eq(conversations.pinned, true));

    const allConversations = await db
      .select()
      .from(conversations)
      .where(and(...conditions))
      .orderBy(desc(conversations.updatedAt))
      .limit(limit)
      .offset(offset);

    res.json({ conversations: allConversations, total: allConversations.length });
  } catch (err) {
    req.log.error({ err }, "Failed to list conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/conversations", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req)!;
    const parsed = CreateConversationBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input", details: parsed.error.issues });
    }
    const { title, model, folderId, systemPrompt } = parsed.data;

    const [conv] = await db
      .insert(conversations)
      .values({
        userId,
        title: title || "New Conversation",
        model: model || "gpt-5.4",
        folderId: folderId ? parseInt(folderId) : null,
        systemPrompt: systemPrompt || null,
      })
      .returning();

    if (folderId) {
      const [folder] = await db.select().from(folders).where(eq(folders.id, parseInt(folderId)));
      if (folder) {
        await db.update(folders).set({ conversationCount: folder.conversationCount + 1 }).where(eq(folders.id, parseInt(folderId)));
      }
    }

    res.status(201).json(conv);
  } catch (err) {
    req.log.error({ err }, "Failed to create conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/conversations/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req)!;
    const id = parseInt(req.params.id);
    const [conv] = await db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
    if (!conv) return res.status(404).json({ error: "Not found" });
    res.json(conv);
  } catch (err) {
    req.log.error({ err }, "Failed to get conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/conversations/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req)!;
    const id = parseInt(req.params.id);
    const parsed = UpdateConversationBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    const { title, model, folderId, pinned, archived, systemPrompt } = parsed.data;
    if (title !== undefined) updates.title = title;
    if (model !== undefined) updates.model = model;
    if (folderId !== undefined) updates.folderId = folderId ? parseInt(folderId) : null;
    if (pinned !== undefined) updates.pinned = pinned;
    if (archived !== undefined) updates.archived = archived;
    if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt;

    const [updated] = await db
      .update(conversations)
      .set(updates)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .returning();

    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/conversations/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req)!;
    const id = parseInt(req.params.id);
    const [conv] = await db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
    if (!conv) return res.status(404).json({ error: "Not found" });

    await db.delete(conversations).where(eq(conversations.id, id));

    if (conv.folderId) {
      const [folder] = await db.select().from(folders).where(eq(folders.id, conv.folderId));
      if (folder && folder.conversationCount > 0) {
        await db.update(folders).set({ conversationCount: folder.conversationCount - 1 }).where(eq(folders.id, conv.folderId));
      }
    }

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
