import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Layout } from "@/components/layout";
import {
  useGetSettings,
  useUpdateSettings,
  useListModels,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTheme } from "@/components/theme-provider";
import { Sun, Moon, Monitor, Save, Sliders, Bot, Layers } from "lucide-react";

const settingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  defaultModel: z.string(),
  fontSize: z.enum(["small", "medium", "large"]),
  streamingEnabled: z.boolean(),
  soundEnabled: z.boolean(),
  systemPrompt: z.string().optional(),
  showTokenCount: z.boolean(),
  showFollowUpSuggestions: z.boolean(),
  sendOnEnter: z.boolean(),
});

type SettingsValues = z.infer<typeof settingsSchema>;

export default function Settings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { setTheme } = useTheme();

  const { data: settings, isLoading } = useGetSettings();
  const { data: modelsData } = useListModels();
  const updateSettings = useUpdateSettings();

  const models = modelsData?.models ?? [];

  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      theme: "system",
      defaultModel: "gpt-5.4",
      fontSize: "medium",
      streamingEnabled: true,
      soundEnabled: false,
      systemPrompt: "",
      showTokenCount: true,
      showFollowUpSuggestions: true,
      sendOnEnter: true,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        theme: (settings.theme as "light" | "dark" | "system") || "system",
        defaultModel: settings.defaultModel || "gpt-5.4",
        fontSize: (settings.fontSize as "small" | "medium" | "large") || "medium",
        streamingEnabled: settings.streamingEnabled ?? true,
        soundEnabled: settings.soundEnabled ?? false,
        systemPrompt: settings.systemPrompt || "",
        showTokenCount: settings.showTokenCount ?? true,
        showFollowUpSuggestions: settings.showFollowUpSuggestions ?? true,
        sendOnEnter: settings.sendOnEnter ?? true,
      });
    }
  }, [settings, form]);

  const onSubmit = async (values: SettingsValues) => {
    try {
      await updateSettings.mutateAsync({
        body: {
          ...values,
          systemPrompt: values.systemPrompt || null,
        },
      });
      setTheme(values.theme);
      queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
      toast({ title: "Settings saved" });
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
  };

  const theme = form.watch("theme");

  if (isLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto px-6 py-8">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-xl font-bold text-foreground mb-1">Settings</h1>
            <p className="text-sm text-muted-foreground mb-8">Customize your AI chat experience</p>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              {/* Appearance */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Layers size={15} className="text-primary" />
                  <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Appearance</h2>
                </div>
                <div className="space-y-4 pl-5">
                  <div>
                    <Label className="text-sm text-foreground mb-2 block">Theme</Label>
                    <div className="flex gap-2">
                      {(["light", "dark", "system"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => form.setValue("theme", t)}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm transition-all ${
                            theme === t
                              ? "border-primary bg-primary/5 text-foreground"
                              : "border-border text-muted-foreground hover:border-primary/50"
                          }`}
                          data-testid={`button-theme-${t}`}
                        >
                          {t === "light" ? <Sun size={13} /> : t === "dark" ? <Moon size={13} /> : <Monitor size={13} />}
                          {t.charAt(0).toUpperCase() + t.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm text-foreground mb-2 block">Font Size</Label>
                    <Select
                      value={form.watch("fontSize")}
                      onValueChange={(v) => form.setValue("fontSize", v as "small" | "medium" | "large")}
                    >
                      <SelectTrigger className="w-40" data-testid="select-font-size">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="small">Small</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="large">Large</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>

              <div className="h-px bg-border" />

              {/* AI Behavior */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Bot size={15} className="text-primary" />
                  <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">AI Behavior</h2>
                </div>
                <div className="space-y-4 pl-5">
                  <div>
                    <Label className="text-sm text-foreground mb-2 block">Default Model</Label>
                    <Select
                      value={form.watch("defaultModel")}
                      onValueChange={(v) => form.setValue("defaultModel", v)}
                    >
                      <SelectTrigger className="w-52" data-testid="select-default-model">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {models.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-sm text-foreground mb-2 block">System Prompt</Label>
                    <Textarea
                      {...form.register("systemPrompt")}
                      placeholder="Optional default instructions for the AI..."
                      className="text-sm resize-none h-24"
                      data-testid="input-system-prompt"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Applied to all new conversations</p>
                  </div>
                </div>
              </section>

              <div className="h-px bg-border" />

              {/* Interface */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Sliders size={15} className="text-primary" />
                  <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Interface</h2>
                </div>
                <div className="space-y-4 pl-5">
                  {[
                    { key: "streamingEnabled" as const, label: "Streaming responses", desc: "Responses appear word-by-word" },
                    { key: "sendOnEnter" as const, label: "Send on Enter", desc: "Press Enter to send (Shift+Enter for new line)" },
                    { key: "showTokenCount" as const, label: "Show token count", desc: "Display token usage on messages" },
                    { key: "showFollowUpSuggestions" as const, label: "Follow-up suggestions", desc: "Show suggested questions after AI responses" },
                    { key: "soundEnabled" as const, label: "Sound effects", desc: "Play sounds for notifications" },
                  ].map(({ key, label, desc }) => (
                    <div key={key} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-foreground">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                      <Switch
                        checked={form.watch(key) as boolean}
                        onCheckedChange={(v) => form.setValue(key, v)}
                        data-testid={`switch-${key}`}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <Button
                type="submit"
                disabled={updateSettings.isPending}
                className="w-full gap-2"
                data-testid="button-save-settings"
              >
                <Save size={15} />
                {updateSettings.isPending ? "Saving..." : "Save Settings"}
              </Button>
            </form>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
