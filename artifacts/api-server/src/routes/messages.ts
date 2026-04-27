import { Router } from "express";
import { eq, asc, and } from "drizzle-orm";
import { db, conversations, messages } from "@workspace/db";
import { CreateMessageBody, UpdateMessageBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { requireAuth, getUserId } from "../middlewares/requireAuth";

const router = Router();

async function autoGenerateTitle(convId: number, userMessage: string, aiResponse: string): Promise<void> {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 20,
      messages: [
        {
          role: "system",
          content: "Generate a short, descriptive title (3-6 words) for this conversation. Return ONLY the title text, no quotes or punctuation.",
        },
        {
          role: "user",
          content: `User: ${userMessage.slice(0, 300)}\nAI: ${aiResponse.slice(0, 300)}`,
        },
      ],
      stream: false,
    });
    const title = completion.choices[0]?.message?.content?.trim();
    if (title) {
      await db.update(conversations).set({ title }).where(eq(conversations.id, convId));
    }
  } catch {
    // Non-critical, ignore title generation failures
  }
}

router.get("/conversations/:id/messages", requireAuth, async (req, res) => {
  try {
    const convId = parseInt(req.params.id);
    if (isNaN(convId)) return res.status(400).json({ error: "Invalid ID" });

    const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
    if (!conv) return res.status(404).json({ error: "Not found" });

    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, convId))
      .orderBy(asc(messages.createdAt));

    res.json({ messages: msgs });
  } catch (err) {
    req.log.error({ err }, "Failed to list messages");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/conversations/:id/messages", requireAuth, async (req, res) => {
  try {
    const convId = parseInt(req.params.id);
    if (isNaN(convId)) return res.status(400).json({ error: "Invalid ID" });

    const parsed = CreateMessageBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input", details: parsed.error.issues });
    }

    const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
    if (!conv) return res.status(404).json({ error: "Not found" });

    const { content, stream: doStream } = parsed.data;

    // Save user message
    const [userMsg] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        role: "user",
        content,
        attachments: [],
      })
      .returning();

    // Build history for context
    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, convId))
      .orderBy(asc(messages.createdAt));

    const chatMessages: { role: "user" | "assistant" | "system"; content: string }[] = [];

    // Get global settings system prompt or conversation-level override
    if (conv.systemPrompt) {
      chatMessages.push({ role: "system", content: conv.systemPrompt });
    }

    for (const msg of history) {
      if (msg.role === "user" || msg.role === "assistant") {
        chatMessages.push({ role: msg.role as "user" | "assistant", content: msg.content });
      }
    }

    const isFirstMessage = conv.messageCount === 0;

    // Handle /imagine image generation
    if (content.trim().startsWith("/imagine ")) {
      const prompt = content.trim().slice("/imagine ".length).trim();
      try {
        const imgBuffer = await generateImageBuffer(prompt, "1024x1024");
        const base64 = imgBuffer.toString("base64");
        const imageDataUrl = `data:image/png;base64,${base64}`;

        const [aiMsg] = await db.insert(messages).values({
          conversationId: convId,
          role: "assistant",
          content: imageDataUrl,
          attachments: [{ type: "image", prompt }],
        }).returning();

        await db.update(conversations).set({
          messageCount: (conv.messageCount || 0) + 1,
          updatedAt: new Date(),
          ...(isFirstMessage ? { title: `Image: ${prompt.slice(0, 40)}` } : {}),
        }).where(eq(conversations.id, convId));

        return res.json({
          userMessage: userMsg,
          assistantMessage: aiMsg,
          type: "image",
          imageDataUrl,
          prompt,
        });
      } catch (imgErr: any) {
        return res.status(500).json({ error: "Image generation failed: " + (imgErr?.message || "Unknown error") });
      }
    }

    if (doStream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");

      let fullResponse = "";
      let tokensUsed = 0;

      try {
        const streamResp = await openai.chat.completions.create({
          model: conv.model || "gpt-4o-mini",
          max_completion_tokens: 8192,
          messages: chatMessages,
          stream: true,
          stream_options: { include_usage: true },
        });

        for await (const chunk of streamResp) {
          const c = chunk.choices[0]?.delta?.content;
          if (c) {
            fullResponse += c;
            res.write(`data: ${JSON.stringify({ content: c })}\n\n`);
          }
          if (chunk.usage) {
            tokensUsed = chunk.usage.completion_tokens || chunk.usage.total_tokens || 0;
          }
        }
      } catch (streamErr: any) {
        req.log.error({ err: streamErr }, "Streaming error");
        res.write(`data: ${JSON.stringify({ error: "AI model error: " + (streamErr?.message || "Unknown error") })}\n\n`);
        res.end();
        return;
      }

      // Save assistant message
      const [assistantMsg] = await db
        .insert(messages)
        .values({
          conversationId: convId,
          role: "assistant",
          content: fullResponse || "(no response)",
          model: conv.model,
          tokensUsed,
          attachments: [],
        })
        .returning();

      // Update conversation stats
      await db.update(conversations).set({
        messageCount: conv.messageCount + 2,
        totalTokens: conv.totalTokens + tokensUsed,
        lastMessageAt: new Date(),
        lastMessagePreview: fullResponse.slice(0, 120),
        updatedAt: new Date(),
      }).where(eq(conversations.id, convId));

      res.write(`data: ${JSON.stringify({ done: true, userMessage: userMsg, assistantMessage: assistantMsg })}\n\n`);
      res.end();

      // Auto-generate title after first exchange (async, non-blocking)
      if (isFirstMessage && fullResponse) {
        autoGenerateTitle(convId, content, fullResponse);
      }
    } else {
      // Non-streaming
      const completion = await openai.chat.completions.create({
        model: conv.model || "gpt-4o-mini",
        max_completion_tokens: 8192,
        messages: chatMessages,
        stream: false,
      });

      const aiContent = completion.choices[0]?.message?.content || "";
      const tokensUsed = completion.usage?.completion_tokens || 0;

      const [assistantMsg] = await db
        .insert(messages)
        .values({
          conversationId: convId,
          role: "assistant",
          content: aiContent,
          model: conv.model,
          tokensUsed,
          attachments: [],
        })
        .returning();

      await db.update(conversations).set({
        messageCount: conv.messageCount + 2,
        totalTokens: conv.totalTokens + tokensUsed,
        lastMessageAt: new Date(),
        lastMessagePreview: aiContent.slice(0, 120),
        updatedAt: new Date(),
      }).where(eq(conversations.id, convId));

      if (isFirstMessage && aiContent) {
        autoGenerateTitle(convId, content, aiContent);
      }

      res.json({ userMessage: userMsg, assistantMessage: assistantMsg });
    }
  } catch (err) {
    req.log.error({ err }, "Failed to create message");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/conversations/:id/messages/:messageId", requireAuth, async (req, res) => {
  try {
    const messageId = parseInt(req.params.messageId);
    if (isNaN(messageId)) return res.status(400).json({ error: "Invalid ID" });

    const parsed = UpdateMessageBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.content !== undefined) updates.content = parsed.data.content;
    if (parsed.data.feedback !== undefined) updates.feedback = parsed.data.feedback;

    const [updated] = await db
      .update(messages)
      .set(updates)
      .where(eq(messages.id, messageId))
      .returning();

    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update message");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/conversations/:id/regenerate", requireAuth, async (req, res) => {
  try {
    const convId = parseInt(req.params.id);
    if (isNaN(convId)) return res.status(400).json({ error: "Invalid ID" });

    const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
    if (!conv) return res.status(404).json({ error: "Not found" });

    // Get history, delete last assistant message if exists
    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, convId))
      .orderBy(asc(messages.createdAt));

    if (history.length > 0 && history[history.length - 1].role === "assistant") {
      await db.delete(messages).where(eq(messages.id, history[history.length - 1].id));
      history.pop();
    }

    const chatMessages: { role: "user" | "assistant" | "system"; content: string }[] = [];
    if (conv.systemPrompt) {
      chatMessages.push({ role: "system", content: conv.systemPrompt });
    }
    for (const msg of history) {
      if (msg.role === "user" || msg.role === "assistant") {
        chatMessages.push({ role: msg.role as "user" | "assistant", content: msg.content });
      }
    }

    const completion = await openai.chat.completions.create({
      model: conv.model || "gpt-4o-mini",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: false,
    });

    const aiContent = completion.choices[0]?.message?.content || "";
    const tokensUsed = completion.usage?.completion_tokens || 0;

    const [assistantMsg] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        role: "assistant",
        content: aiContent,
        model: conv.model,
        tokensUsed,
        attachments: [],
      })
      .returning();

    await db.update(conversations).set({
      lastMessagePreview: aiContent.slice(0, 120),
      totalTokens: conv.totalTokens + tokensUsed,
      updatedAt: new Date(),
    }).where(eq(conversations.id, convId));

    res.json(assistantMsg);
  } catch (err) {
    req.log.error({ err }, "Failed to regenerate");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
