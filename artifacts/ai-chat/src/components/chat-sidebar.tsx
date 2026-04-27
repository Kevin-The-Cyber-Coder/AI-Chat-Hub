import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  PlusCircle,
  Search,
  Settings,
  ChevronLeft,
  ChevronRight,
  Pin,
  Trash2,
  FolderOpen,
  MessageSquare,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UserButton } from "@clerk/react";
import {
  useListConversations,
  useCreateConversation,
  useDeleteConversation,
  useUpdateConversation,
  useListFolders,
  getListConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function formatTime(date: string | Date) {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffH = diffMs / 3600000;
  if (diffH < 24) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffH < 48) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

const MODEL_COLORS: Record<string, string> = {
  "gpt-5.4": "bg-emerald-500",
  "gpt-5.2": "bg-blue-500",
  "gpt-5-mini": "bg-cyan-500",
  "gpt-5-nano": "bg-sky-400",
  "o4-mini": "bg-violet-500",
  "o3": "bg-purple-600",
};

export function ChatSidebar() {
  const [, setLocation] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [location] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: convData } = useListConversations({ search: search || undefined });
  const { data: foldersData } = useListFolders();
  const createConv = useCreateConversation();
  const deleteConv = useDeleteConversation();
  const updateConv = useUpdateConversation();

  const conversations = convData?.conversations ?? [];
  const folders = foldersData?.folders ?? [];
  const pinned = conversations.filter((c) => c.pinned);
  const unpinned = conversations.filter((c) => !c.pinned);

  const activeId = location.startsWith("/chat/") ? location.split("/")[2] : null;

  const handleNewChat = useCallback(async () => {
    try {
      const conv = await createConv.mutateAsync({ data: { model: "gpt-5.4" } });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      setLocation(`/chat/${conv.id}`);
    } catch {
      toast({ title: "Failed to create conversation", variant: "destructive" });
    }
  }, [createConv, queryClient, setLocation, toast]);

  const handleDelete = useCallback(async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteConv.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      if (activeId === id) setLocation("/");
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  }, [deleteConv, queryClient, activeId, setLocation, toast]);

  const handlePin = useCallback(async (id: string, pinned: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await updateConv.mutateAsync({ id, data: { pinned: !pinned } });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
    } catch {
      toast({ title: "Failed to update", variant: "destructive" });
    }
  }, [updateConv, queryClient, toast]);

  if (collapsed) {
    return (
      <motion.div
        initial={{ width: 240 }}
        animate={{ width: 52 }}
        className="h-screen bg-sidebar border-r border-sidebar-border flex flex-col items-center py-3 gap-3 z-10"
      >
        <Button variant="ghost" size="icon" onClick={() => setCollapsed(false)} className="text-sidebar-foreground hover:bg-sidebar-accent">
          <ChevronRight size={18} />
        </Button>
        <Button variant="ghost" size="icon" onClick={handleNewChat} className="text-sidebar-foreground hover:bg-sidebar-accent">
          <PlusCircle size={18} />
        </Button>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" onClick={() => setLocation("/settings")} className="text-sidebar-foreground hover:bg-sidebar-accent">
          <Settings size={18} />
        </Button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ width: 52 }}
      animate={{ width: 260 }}
      className="h-screen bg-sidebar border-r border-sidebar-border flex flex-col z-10"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <MessageSquare size={14} className="text-primary-foreground" />
          </div>
          <span className="text-sm font-semibold text-sidebar-foreground">AI Chat</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setCollapsed(true)} className="text-sidebar-foreground hover:bg-sidebar-accent h-7 w-7">
          <ChevronLeft size={16} />
        </Button>
      </div>

      {/* New Chat */}
      <div className="px-3 py-2">
        <Button
          onClick={handleNewChat}
          className="w-full justify-start gap-2 bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90 text-sm h-8"
          disabled={createConv.isPending}
          data-testid="button-new-chat"
        >
          <PlusCircle size={15} />
          New Chat
        </Button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="pl-7 h-7 text-sm bg-sidebar-accent border-sidebar-border text-sidebar-foreground placeholder:text-muted-foreground"
            data-testid="input-search"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 px-3">
        {/* Pinned */}
        {pinned.length > 0 && (
          <div className="mb-3">
            <div className="flex items-center gap-1.5 mb-1.5 px-1">
              <Star size={11} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pinned</span>
            </div>
            {pinned.map((conv) => (
              <ConvItem
                key={conv.id}
                conv={conv}
                isActive={activeId === String(conv.id)}
                onSelect={() => setLocation(`/chat/${conv.id}`)}
                onDelete={(e) => handleDelete(String(conv.id), e)}
                onPin={(e) => handlePin(String(conv.id), conv.pinned, e)}
              />
            ))}
          </div>
        )}

        {/* Folders */}
        {folders.length > 0 && (
          <div className="mb-3">
            <div className="flex items-center gap-1.5 mb-1.5 px-1">
              <FolderOpen size={11} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Folders</span>
            </div>
            {folders.map((folder) => (
              <div key={folder.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-sidebar-accent cursor-pointer text-sm text-sidebar-foreground">
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: folder.color || "#6366f1" }} />
                <span className="truncate">{folder.name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{folder.conversationCount}</span>
              </div>
            ))}
          </div>
        )}

        {/* Recent */}
        <div>
          <div className="flex items-center gap-1.5 mb-1.5 px-1">
            <MessageSquare size={11} className="text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Recent</span>
          </div>
          {unpinned.length === 0 && !search && (
            <p className="text-xs text-muted-foreground px-2 py-4 text-center">No conversations yet</p>
          )}
          {unpinned.map((conv) => (
            <ConvItem
              key={conv.id}
              conv={conv}
              isActive={activeId === String(conv.id)}
              onSelect={() => setLocation(`/chat/${conv.id}`)}
              onDelete={(e) => handleDelete(String(conv.id), e)}
              onPin={(e) => handlePin(String(conv.id), conv.pinned, e)}
            />
          ))}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="px-3 py-2 border-t border-sidebar-border space-y-1">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent text-sm h-8"
          onClick={() => setLocation("/settings")}
          data-testid="link-settings"
        >
          <Settings size={15} />
          Settings
        </Button>
        <div className="flex items-center gap-2 px-2 py-1">
          <UserButton
            appearance={{
              elements: {
                avatarBox: "w-6 h-6",
                userButtonPopoverCard: "bg-slate-900 border border-slate-700",
                userButtonPopoverText: "text-white",
              },
            }}
          />
          <span className="text-xs text-muted-foreground">My Account</span>
        </div>
      </div>
    </motion.div>
  );
}

interface ConvItemProps {
  conv: {
    id: number;
    title: string;
    model: string;
    pinned: boolean;
    messageCount: number;
    updatedAt: Date;
    lastMessagePreview?: string | null;
  };
  isActive: boolean;
  onSelect: () => void;
  onDelete: (e: React.MouseEvent) => void;
  onPin: (e: React.MouseEvent) => void;
}

function ConvItem({ conv, isActive, onSelect, onDelete, onPin }: ConvItemProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className={cn(
        "group flex items-start gap-2 px-2 py-2 rounded-md cursor-pointer mb-0.5 relative",
        isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60 text-sidebar-foreground"
      )}
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-testid={`conv-item-${conv.id}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-xs font-medium truncate leading-tight">{conv.title}</p>
        </div>
        <p className="text-[10px] text-muted-foreground truncate mt-0.5">
          {conv.lastMessagePreview || `${conv.messageCount} messages`}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
          {formatTime(conv.updatedAt)}
        </span>
        <AnimatePresence>
          {hovered && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex gap-0.5"
            >
              <button
                onClick={onPin}
                className="p-0.5 rounded hover:bg-sidebar-border text-muted-foreground hover:text-foreground"
                title={conv.pinned ? "Unpin" : "Pin"}
              >
                <Pin size={10} className={conv.pinned ? "text-primary" : ""} />
              </button>
              <button
                onClick={onDelete}
                className="p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                title="Delete"
              >
                <Trash2 size={10} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
