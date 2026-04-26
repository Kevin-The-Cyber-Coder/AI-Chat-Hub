import { Router } from "express";
import { eq, desc, ilike, and, isNull } from "drizzle-orm";
import { db, conversations, messages, folders } from "@workspace/db";
import {
  CreateConversationBody,
  UpdateConversationBody,
} from "@workspace/api-zod";
import { z } from "zod/v4";

const router = Router();

router.get("/conversations", async (req, res) => {
  try {
    const search = req.query.search as string | undefined;
    const folderId = req.query.folderId as string | undefined;
    const pinned = req.query.pinned as string | undefined;
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;

    const conditions = [];
    if (search) conditions.push(ilike(conversations.title, `%${search}%`));
    if (folderId) conditions.push(eq(conversations.folderId, parseInt(folderId)));
    if (pinned === "true") conditions.push(eq(conversations.pinned, true));
    // By default only return non-archived conversations unless explicitly requested
    if (!req.query.includeArchived) conditions.push(eq(conversations.archived, false));

    const allConversations = await db
      .select()
      .from(conversations)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(conversations.updatedAt))
      .limit(limit)
      .offset(offset);

    res.json({ conversations: allConversations, total: allConversations.length });
  } catch (err) {
    req.log.error({ err }, "Failed to list conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/conversations", async (req, res) => {
  try {
    const parsed = CreateConversationBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const { title, model, folderId, systemPrompt } = parsed.data;

    const [conv] = await db
      .insert(conversations)
      .values({
        title: title || "New Conversation",
        model: model || "gpt-5.4",
        folderId: folderId ? parseInt(folderId) : null,
        systemPrompt: systemPrompt || null,
      })
      .returning();

    // Update folder conversation count if needed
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

router.get("/conversations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    if (!conv) return res.status(404).json({ error: "Not found" });
    res.json(conv);
  } catch (err) {
    req.log.error({ err }, "Failed to get conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/conversations/:id", async (req, res) => {
  try {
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
      .where(eq(conversations.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/conversations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    if (!conv) return res.status(404).json({ error: "Not found" });

    await db.delete(conversations).where(eq(conversations.id, id));
    
    // Update folder count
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
