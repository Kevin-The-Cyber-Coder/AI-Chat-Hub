import { Router } from "express";
import { db, conversations, messages } from "@workspace/db";
import { sql, desc, gte, count } from "drizzle-orm";

const router = Router();

router.get("/stats/usage", async (req, res) => {
  try {
    const [convStats] = await db
      .select({
        totalConversations: count(conversations.id),
        totalTokens: sql<number>`coalesce(sum(${conversations.totalTokens}), 0)`,
      })
      .from(conversations);

    const [msgStats] = await db
      .select({ totalMessages: count(messages.id) })
      .from(messages);

    const monthAgo = new Date();
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [monthlyTokens] = await db
      .select({ tokens: sql<number>`coalesce(sum(${conversations.totalTokens}), 0)` })
      .from(conversations)
      .where(gte(conversations.createdAt, monthAgo));

    const [weeklyConvs] = await db
      .select({ count: count(conversations.id) })
      .from(conversations)
      .where(gte(conversations.createdAt, weekAgo));

    const totalConversations = convStats.totalConversations;
    const totalMessages = msgStats.totalMessages;
    const avgMessages = totalConversations > 0 ? totalMessages / totalConversations : 0;

    // Find most used model
    const modelCounts = await db
      .select({ model: conversations.model, count: count(conversations.id) })
      .from(conversations)
      .groupBy(conversations.model)
      .orderBy(desc(count(conversations.id)))
      .limit(1);

    res.json({
      totalConversations,
      totalMessages,
      totalTokensUsed: Number(convStats.totalTokens),
      tokensThisMonth: Number(monthlyTokens.tokens),
      conversationsThisWeek: weeklyConvs.count,
      avgMessagesPerConversation: Math.round(avgMessages * 10) / 10,
      mostUsedModel: modelCounts[0]?.model || "gpt-5.4",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get usage stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/stats/recent-activity", async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const recent = await db
      .select()
      .from(conversations)
      .orderBy(desc(conversations.updatedAt))
      .limit(limit);

    const activities = recent.map((c) => ({
      conversationId: c.id.toString(),
      title: c.title,
      lastMessagePreview: c.lastMessagePreview || "",
      model: c.model,
      messageCount: c.messageCount,
      updatedAt: c.updatedAt,
    }));

    res.json({ activities });
  } catch (err) {
    req.log.error({ err }, "Failed to get recent activity");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/stats/model-usage", async (req, res) => {
  try {
    const modelCounts = await db
      .select({
        model: conversations.model,
        messageCount: sql<number>`coalesce(sum(${conversations.messageCount}), 0)`,
        tokenCount: sql<number>`coalesce(sum(${conversations.totalTokens}), 0)`,
        convCount: count(conversations.id),
      })
      .from(conversations)
      .groupBy(conversations.model);

    const totalMessages = modelCounts.reduce((a, b) => a + Number(b.messageCount), 0);

    const modelNames: Record<string, { name: string; provider: string }> = {
      "gpt-5.4": { name: "GPT-5.4", provider: "OpenAI" },
      "gpt-5.2": { name: "GPT-5.2", provider: "OpenAI" },
      "gpt-5-mini": { name: "GPT-5 Mini", provider: "OpenAI" },
      "gpt-5-nano": { name: "GPT-5 Nano", provider: "OpenAI" },
      "o4-mini": { name: "o4-mini", provider: "OpenAI" },
      "o3": { name: "o3", provider: "OpenAI" },
    };

    const models = modelCounts.map((m) => ({
      modelId: m.model,
      modelName: modelNames[m.model]?.name || m.model,
      provider: modelNames[m.model]?.provider || "OpenAI",
      messageCount: Number(m.messageCount),
      tokenCount: Number(m.tokenCount),
      percentage: totalMessages > 0 ? Math.round((Number(m.messageCount) / totalMessages) * 100) : 0,
    }));

    res.json({ models });
  } catch (err) {
    req.log.error({ err }, "Failed to get model usage");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
