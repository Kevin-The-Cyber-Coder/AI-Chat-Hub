import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { MessageSquare, Zap, Image as ImageIcon, Shield, ArrowRight, Star, Brain, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const FEATURES = [
  { icon: Brain, title: "Multi-Model AI", desc: "GPT-5.4, o4-mini, and more — switch models per conversation" },
  { icon: Zap, title: "Real-time Streaming", desc: "Responses stream word-by-word just like ChatGPT" },
  { icon: ImageIcon, title: "Image Generation", desc: "Create stunning images from text descriptions with DALL-E" },
  { icon: Shield, title: "Secure & Private", desc: "Your conversations are private and linked to your account" },
  { icon: Star, title: "Conversation History", desc: "Search, pin, organize chats into folders" },
  { icon: Sparkles, title: "Markdown & Code", desc: "Rich formatting with syntax-highlighted code blocks" },
];

export default function Landing() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <MessageSquare size={16} className="text-primary-foreground" />
            </div>
            <span className="font-bold text-lg">AI Chat</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setLocation("/sign-in")}>Sign In</Button>
            <Button size="sm" className="gap-1.5" onClick={() => setLocation("/sign-up")}>
              Get Started <ArrowRight size={14} />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-5xl mx-auto px-6">
        <div className="py-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 mb-6 text-sm text-primary font-medium">
              <Sparkles size={14} />
              Powered by the latest AI models
            </div>
            <h1 className="text-5xl font-bold tracking-tight text-foreground mb-5 leading-tight">
              Your AI assistant,<br />
              <span className="text-primary">supercharged</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-8 leading-relaxed">
              Chat with the world's most powerful AI models, generate images, get coding help, and much more — all in one beautiful app.
            </p>
            <div className="flex items-center justify-center gap-4">
              <Button size="lg" className="gap-2 text-base px-6" onClick={() => setLocation("/sign-up")}>
                Start for free <ArrowRight size={16} />
              </Button>
              <Button size="lg" variant="outline" className="gap-2 text-base px-6" onClick={() => setLocation("/sign-in")}>
                Sign in
              </Button>
            </div>
          </motion.div>

          {/* App preview mockup */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-16 relative"
          >
            <div className="rounded-2xl border border-border bg-card/50 backdrop-blur-sm p-4 max-w-2xl mx-auto shadow-2xl">
              <div className="flex items-center gap-2 mb-3 px-1">
                <div className="w-3 h-3 rounded-full bg-red-500/60" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
                <div className="w-3 h-3 rounded-full bg-green-500/60" />
                <div className="flex-1" />
                <div className="text-xs text-muted-foreground">ai-chat</div>
              </div>
              <div className="space-y-3">
                {[
                  { role: "user", text: "Explain quantum entanglement in simple terms" },
                  { role: "ai", text: "Quantum entanglement is like having two magic coins 🪙 — when you flip one and it lands heads, the other instantly lands tails, no matter how far apart they are. Einstein called it \"spooky action at a distance\"..." },
                  { role: "user", text: "Now generate an image of it" },
                  { role: "ai", text: "🎨 Generating image...", isImage: true },
                ].map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: msg.role === "user" ? 10 : -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.15 }}
                    className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                      {msg.role === "user" ? "U" : "AI"}
                    </div>
                    <div className={`rounded-xl px-3 py-2 text-xs max-w-[75%] leading-relaxed ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                      {msg.isImage ? (
                        <div className="w-28 h-16 bg-gradient-to-br from-violet-500/30 to-blue-500/30 rounded-lg flex items-center justify-center">
                          <ImageIcon size={20} className="text-primary/60" />
                        </div>
                      ) : msg.text}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Features grid */}
        <div className="py-16 border-t border-border/50">
          <h2 className="text-2xl font-bold text-center text-foreground mb-10">Everything you need</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.08 }}
                className="p-5 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                  <f.icon size={18} className="text-primary" />
                </div>
                <h3 className="font-semibold text-sm text-foreground mb-1">{f.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="py-16 text-center border-t border-border/50">
          <h2 className="text-2xl font-bold text-foreground mb-3">Ready to get started?</h2>
          <p className="text-muted-foreground mb-6 text-sm">Free to use. No credit card required.</p>
          <Button size="lg" className="gap-2" onClick={() => setLocation("/sign-up")}>
            Create your account <ArrowRight size={16} />
          </Button>
        </div>
      </main>
    </div>
  );
}
