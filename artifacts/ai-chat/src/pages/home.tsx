import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Layout } from "@/components/layout";
import { useGetUsageStats, useGetRecentActivity, useListModels, useCreateConversation, getListConversationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Zap, Brain, Cpu, Clock, MessageSquare, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const SUGGESTED_PROMPTS = [
  "Explain quantum computing in simple terms",
  "Write a Python function to parse JSON and handle errors",
  "What are the key differences between REST and GraphQL?",
  "Help me draft a professional email to decline a meeting",
  "Summarize the top AI trends in 2026",
  "Debug this code: I'm getting a null pointer exception",
];

function formatNumber(n: number) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

function formatTime(date: string | Date) {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffH = diffMs / 3600000;
  if (diffH < 24) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffH < 48) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function Home() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedModel, setSelectedModel] = useState("gpt-5.4");

  const { data: stats } = useGetUsageStats();
  const { data: activityData } = useGetRecentActivity({ limit: 5 });
  const { data: modelsData } = useListModels();
  const createConv = useCreateConversation();

  const models = modelsData?.models ?? [];
  const activities = activityData?.activities ?? [];

  const handlePrompt = async (prompt: string) => {
    try {
      const conv = await createConv.mutateAsync({ data: { model: selectedModel, title: prompt.slice(0, 50) } });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      setLocation(`/chat/${conv.id}?prompt=${encodeURIComponent(prompt)}`);
    } catch {
      toast({ title: "Failed to start chat", variant: "destructive" });
    }
  };

  const handleNewChat = async () => {
    try {
      const conv = await createConv.mutateAsync({ data: { model: selectedModel } });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      setLocation(`/chat/${conv.id}`);
    } catch {
      toast({ title: "Failed to start chat", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-2xl"
        >
          {/* Greeting */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4"
            >
              <MessageSquare size={24} className="text-primary" />
            </motion.div>
            <h1 className="text-2xl font-bold text-foreground mb-1">How can I help?</h1>
            <p className="text-sm text-muted-foreground">Select a model and start a conversation</p>
          </div>

          {/* Model selector */}
          <div className="mb-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {models.slice(0, 6).map((model) => (
                <button
                  key={model.id}
                  onClick={() => setSelectedModel(model.id)}
                  data-testid={`model-card-${model.id}`}
                  className={cn(
                    "text-left p-3 rounded-xl border transition-all duration-200 text-sm",
                    selectedModel === model.id
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border bg-card hover:border-primary/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    {model.isReasoning ? (
                      <Brain size={13} className={selectedModel === model.id ? "text-primary" : "text-muted-foreground"} />
                    ) : model.isFast ? (
                      <Zap size={13} className={selectedModel === model.id ? "text-primary" : "text-muted-foreground"} />
                    ) : (
                      <Cpu size={13} className={selectedModel === model.id ? "text-primary" : "text-muted-foreground"} />
                    )}
                    <span className="font-medium text-xs">{model.name}</span>
                  </div>
                  <p className="text-[10px] leading-relaxed opacity-70">{model.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Start chat input area */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={handleNewChat}
            disabled={createConv.isPending}
            className="w-full py-3 px-4 rounded-xl border border-border bg-card hover:border-primary/50 text-muted-foreground hover:text-foreground text-sm text-left mb-6 transition-all duration-200 flex items-center justify-between group"
            data-testid="button-start-chat"
          >
            <span>Send a message...</span>
            <ArrowRight size={15} className="opacity-0 group-hover:opacity-100 transition-opacity" />
          </motion.button>

          {/* Suggested prompts */}
          <div className="mb-8">
            <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wider">Suggestions</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUGGESTED_PROMPTS.map((prompt, i) => (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  onClick={() => handlePrompt(prompt)}
                  className="text-left p-3 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-card/80 text-xs text-muted-foreground hover:text-foreground transition-all duration-200 line-clamp-2"
                  data-testid={`prompt-${i}`}
                >
                  {prompt}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Stats + Recent */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            {stats && (
              <>
                <div className="p-4 rounded-xl border border-border bg-card">
                  <p className="text-xs text-muted-foreground mb-1">Total conversations</p>
                  <p className="text-2xl font-bold text-foreground">{formatNumber(stats.totalConversations)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{stats.conversationsThisWeek} this week</p>
                </div>
                <div className="p-4 rounded-xl border border-border bg-card">
                  <p className="text-xs text-muted-foreground mb-1">Tokens used</p>
                  <p className="text-2xl font-bold text-foreground">{formatNumber(stats.totalTokensUsed)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatNumber(stats.tokensThisMonth)} this month</p>
                </div>
              </>
            )}
          </div>

          {/* Recent activity */}
          {activities.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Clock size={12} className="text-muted-foreground" />
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Recent</p>
              </div>
              <div className="space-y-1">
                {activities.map((a, i) => (
                  <motion.button
                    key={a.conversationId}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.05 }}
                    onClick={() => setLocation(`/chat/${a.conversationId}`)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/50 transition-colors text-left group"
                    data-testid={`recent-activity-${a.conversationId}`}
                  >
                    <MessageSquare size={13} className="text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
                      {a.lastMessagePreview && (
                        <p className="text-xs text-muted-foreground truncate">{a.lastMessagePreview}</p>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground flex-shrink-0">{formatTime(a.updatedAt)}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </Layout>
  );
}
