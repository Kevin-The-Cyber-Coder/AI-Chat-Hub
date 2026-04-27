import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Layout } from "@/components/layout";
import {
  useGetConversation,
  useListMessages,
  useUpdateConversation,
  useDeleteConversation,
  useUpdateMessage,
  useRegenerateResponse,
  useListModels,
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  getGetConversationQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Send,
  Copy,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  ChevronDown,
  Pin,
  Trash2,
  Zap,
  Brain,
  Cpu,
  Check,
  User,
  Bot,
  Paperclip,
  Sparkles,
  Download,
} from "lucide-react";

interface Message {
  id: number;
  role: string;
  content: string;
  model?: string | null;
  tokensUsed?: number | null;
  feedback?: string | null;
  createdAt: Date;
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-muted-foreground"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Copy">
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

const MODEL_ICONS: Record<string, React.ReactNode> = {
  "o4-mini": <Brain size={12} />,
  "o3": <Brain size={12} />,
  "gpt-5-mini": <Zap size={12} />,
  "gpt-5-nano": <Zap size={12} />,
};

function getModelIcon(model: string) {
  return MODEL_ICONS[model] ?? <Cpu size={12} />;
}

export default function Chat() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [optimisticMessages, setOptimisticMessages] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: conv, isLoading: convLoading } = useGetConversation(id, {
    query: { enabled: !!id, queryKey: getGetConversationQueryKey(id) },
  });
  const { data: messagesData, isLoading: msgsLoading } = useListMessages(id, {
    query: { enabled: !!id, queryKey: getListMessagesQueryKey(id) },
  });
  const { data: modelsData } = useListModels();
  const updateConv = useUpdateConversation();
  const deleteConv = useDeleteConversation();
  const updateMsg = useUpdateMessage();
  const regenerate = useRegenerateResponse();

  const models = modelsData?.models ?? [];
  const dbMessages = messagesData?.messages ?? [];
  const allMessages = [...dbMessages, ...optimisticMessages];

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allMessages, streamingContent]);

  // Ref to latest handleSend for use in effects
  const handleSendRef = useRef<(text?: string) => void>(() => {});

  const handleSend = useCallback(async (messageText?: string) => {
    const content = (messageText ?? input).trim();
    if (!content || isStreaming || !id) return;

    setInput("");
    setIsStreaming(true);
    setStreamingContent("");

    const isImageGen = content.startsWith("/imagine ");

    const optimisticUser: Message = {
      id: Date.now(),
      role: "user",
      content,
      createdAt: new Date(),
    };
    setOptimisticMessages([optimisticUser]);

    try {
      const response = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, stream: !isImageGen }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.error || `HTTP ${response.status}`);
      }

      if (isImageGen) {
        // Non-streaming JSON response for image generation
        const data = await response.json();
        setOptimisticMessages([]);
        setStreamingContent("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(id) });
        return;
      }

      if (!response.body) throw new Error("No response body");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";
      let gotDone = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.error) {
                toast({ title: "AI Error", description: data.error, variant: "destructive" });
              }
              if (data.content) {
                fullContent += data.content;
                setStreamingContent(fullContent);
              }
              if (data.done) {
                gotDone = true;
                setOptimisticMessages([]);
                setStreamingContent("");
                queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(id) });
                queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
                queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(id) });
                setTimeout(() => {
                  queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(id) });
                  queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
                }, 3000);
              }
            } catch {}
          }
        }
      }

      if (!gotDone) {
        setOptimisticMessages([]);
        setStreamingContent("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      }
    } catch (err: any) {
      toast({ title: "Failed to send message", description: err?.message, variant: "destructive" });
      setOptimisticMessages([]);
      setStreamingContent("");
    } finally {
      setIsStreaming(false);
    }
  }, [input, isStreaming, id, queryClient, toast]);

  // Keep ref updated
  useEffect(() => {
    handleSendRef.current = handleSend;
  }, [handleSend]);

  // Handle prompt from URL
  useEffect(() => {
    const search = window.location.search;
    const urlParams = new URLSearchParams(search);
    const prompt = urlParams.get("prompt");
    if (prompt && id) {
      window.history.replaceState({}, "", window.location.pathname);
      const timer = setTimeout(() => handleSendRef.current(prompt), 200);
      return () => clearTimeout(timer);
    }
  }, [id]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFeedback = async (msgId: number, feedback: "positive" | "negative") => {
    try {
      await updateMsg.mutateAsync({ id, messageId: String(msgId), data: { feedback } });
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(id) });
    } catch {}
  };

  const handleRegenerate = async () => {
    try {
      await regenerate.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(id) });
    } catch {
      toast({ title: "Failed to regenerate", variant: "destructive" });
    }
  };

  const handleModelChange = async (modelId: string) => {
    try {
      await updateConv.mutateAsync({ id, data: { model: modelId } });
      queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(id) });
    } catch {}
  };

  const handlePin = async () => {
    if (!conv) return;
    await updateConv.mutateAsync({ id, data: { pinned: !conv.pinned } });
    queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
  };

  const handleDelete = async () => {
    await deleteConv.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
    setLocation("/");
  };

  if (convLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const currentModel = models.find((m) => m.id === conv?.model);

  return (
    <Layout>
      <div className="flex flex-col h-full">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-foreground truncate" data-testid="text-conv-title">
              {conv?.title || "New Conversation"}
            </h2>
            <p className="text-[10px] text-muted-foreground">
              {conv?.messageCount ?? 0} messages · {conv?.totalTokens ?? 0} tokens
            </p>
          </div>

          {/* Model selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7" data-testid="button-model-selector">
                {currentModel ? (
                  <>
                    {getModelIcon(currentModel.id)}
                    {currentModel.name}
                  </>
                ) : (
                  "Select model"
                )}
                <ChevronDown size={12} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {models.map((m) => (
                <DropdownMenuItem
                  key={m.id}
                  onClick={() => handleModelChange(m.id)}
                  className={cn("gap-2 text-xs", conv?.model === m.id && "bg-accent")}
                >
                  {getModelIcon(m.id)}
                  <div>
                    <p className="font-medium">{m.name}</p>
                    <p className="text-[10px] text-muted-foreground">{m.provider}</p>
                  </div>
                  {m.isReasoning && <span className="ml-auto text-[9px] bg-primary/10 text-primary px-1 rounded">Reasoning</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handlePin} title={conv?.pinned ? "Unpin" : "Pin"}>
            <Pin size={13} className={conv?.pinned ? "text-primary" : "text-muted-foreground"} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={handleDelete} title="Delete">
            <Trash2 size={13} />
          </Button>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 px-4 py-4">
          <div className="max-w-2xl mx-auto space-y-6">
            {msgsLoading && (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            {allMessages.length === 0 && !msgsLoading && (
              <div className="text-center py-12 text-muted-foreground">
                <Bot size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">Start the conversation</p>
              </div>
            )}

            <AnimatePresence>
              {allMessages.map((msg, i) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.02 }}
                  className={cn("flex gap-3", msg.role === "user" ? "flex-row-reverse" : "flex-row")}
                  data-testid={`message-${msg.id}`}
                >
                  <div className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                    msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  )}>
                    {msg.role === "user" ? <User size={13} /> : <Bot size={13} />}
                  </div>

                  <div className={cn("group flex-1 max-w-[85%]", msg.role === "user" && "flex flex-col items-end")}>
                    <div className={cn(
                      "rounded-2xl px-3.5 py-2.5 text-sm",
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-muted text-foreground rounded-bl-sm",
                      msg.role === "assistant" && msg.content.startsWith("data:image/") && "p-1.5"
                    )}>
                      {msg.role === "assistant" && msg.content.startsWith("data:image/") ? (
                        <div className="relative">
                          <img
                            src={msg.content}
                            alt="Generated image"
                            className="rounded-xl max-w-[320px] w-full object-cover"
                          />
                          <a
                            href={msg.content}
                            download="generated-image.png"
                            className="absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/70 rounded-lg text-white transition-colors"
                            title="Download image"
                          >
                            <Download size={13} />
                          </a>
                        </div>
                      ) : msg.role === "assistant" ? (
                        <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-pre:my-2 prose-pre:bg-background/50 prose-code:text-primary prose-code:bg-primary/10 prose-code:px-1 prose-code:rounded">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>

                    {/* Message actions */}
                    {msg.role === "assistant" && (
                      <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {msg.model && (
                          <span className="text-[10px] text-muted-foreground mr-1 flex items-center gap-0.5">
                            {getModelIcon(msg.model)}
                            {models.find((m) => m.id === msg.model)?.name ?? msg.model}
                          </span>
                        )}
                        {msg.tokensUsed && (
                          <span className="text-[10px] text-muted-foreground">{msg.tokensUsed}t</span>
                        )}
                        <CopyButton text={msg.content} />
                        <button
                          onClick={() => handleFeedback(msg.id, "positive")}
                          className={cn("p-1 rounded hover:bg-muted transition-colors", msg.feedback === "positive" ? "text-green-500" : "text-muted-foreground hover:text-foreground")}
                        >
                          <ThumbsUp size={12} />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg.id, "negative")}
                          className={cn("p-1 rounded hover:bg-muted transition-colors", msg.feedback === "negative" ? "text-red-500" : "text-muted-foreground hover:text-foreground")}
                        >
                          <ThumbsDown size={12} />
                        </button>
                        {i === allMessages.length - 1 && (
                          <button onClick={handleRegenerate} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Regenerate">
                            <RefreshCw size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Streaming */}
            {isStreaming && streamingContent && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 bg-muted text-muted-foreground">
                  <Bot size={13} />
                </div>
                <div className="bg-muted rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm flex-1 max-w-[85%]">
                  <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-code:text-primary prose-code:bg-primary/10 prose-code:px-1 prose-code:rounded">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingContent}</ReactMarkdown>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Typing indicator */}
            {isStreaming && !streamingContent && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 bg-muted text-muted-foreground">
                  <Bot size={13} />
                </div>
                <div className="bg-muted rounded-2xl rounded-bl-sm">
                  <TypingIndicator />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input area */}
        <div className="px-4 pb-4 pt-2 border-t border-border bg-background">
          <div className="max-w-2xl mx-auto">
            <div className="relative flex items-end gap-2 bg-muted rounded-2xl px-3 py-2">
              <button className="text-muted-foreground hover:text-foreground p-1 flex-shrink-0 mb-0.5" title="Attach file">
                <Paperclip size={16} />
              </button>
              <button
                className={cn(
                  "p-1 flex-shrink-0 mb-0.5 rounded transition-colors",
                  input.startsWith("/imagine ")
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                )}
                title="Generate image (prepends /imagine)"
                onClick={() => {
                  if (input.startsWith("/imagine ")) {
                    setInput(input.slice("/imagine ".length));
                  } else {
                    setInput("/imagine " + input);
                  }
                  textareaRef.current?.focus();
                }}
              >
                <Sparkles size={16} />
              </button>
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={input.startsWith("/imagine ") ? "Describe an image to generate..." : "Send a message... (or use /imagine for images)"}
                className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 resize-none min-h-[36px] max-h-[200px] text-sm p-0 placeholder:text-muted-foreground"
                rows={1}
                data-testid="input-message"
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleSend()}
                disabled={!input.trim() || isStreaming}
                className={cn(
                  "p-1.5 rounded-xl flex-shrink-0 mb-0.5 transition-colors",
                  input.trim() && !isStreaming
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted-foreground/20 text-muted-foreground cursor-not-allowed"
                )}
                data-testid="button-send"
              >
                <Send size={15} />
              </motion.button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              Press Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
}
