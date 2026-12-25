import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  RotateCcw,
  Info,
  Plus,
  Copy,
  Check,
  RefreshCw,
  Pencil,
  Trash2,
  MessageSquare,
  X,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { AssistantConversation, ChatMessage } from '../types/models';
import {
  aiService,
  createWelcomeConversation,
  loadAssistantThreads,
  saveAssistantThreads,
} from '../services/aiService';
import { generateId } from '../utils/dateUtils';

const SUGGESTED_PROMPTS = [
  'Analyse my productivity this week.',
  'Summarise my habits.',
  'How many hours did I study?',
  'Analyse my monthly expenses.',
  'Compare this month with last month.',
  'Which habits am I most consistent with?',
  'Help me plan tomorrow.',
  'Summarise my progress.',
];

export const AssistantPage: React.FC = () => {
  const { state, notify } = useLifeOS();
  const userId = state.user.id || 'local_user';
  const userName = state.user.name || 'User';

  const [threads, setThreads] = useState<AssistantConversation[]>(() =>
    loadAssistantThreads(userId, userName)
  );
  const [activeId, setActiveId] = useState<string>(() => threads[0]?.id ?? '');
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Reload user-scoped conversations if user signs in/out
  useEffect(() => {
    const loaded = loadAssistantThreads(userId, userName);
    setThreads(loaded);
    setActiveId(loaded[0]?.id ?? '');
  }, [userId, userName]);

  // Persist thread changes per user
  useEffect(() => {
    if (threads.length > 0) {
      saveAssistantThreads(userId, threads);
    }
  }, [userId, threads]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0],
    [threads, activeId]
  );

  const lastUserPrompt = useMemo(() => {
    if (!activeThread) return null;
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      if (activeThread.messages[i].role === 'user') {
        return activeThread.messages[i].content;
      }
    }
    return null;
  }, [activeThread]);

  const updateActiveThread = (updater: (thread: AssistantConversation) => AssistantConversation) => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? updater(t) : t))
    );
  };

  const sendPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || thinking || !activeThread) return;

    const nowIso = new Date().toISOString();
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: clean,
      timestamp: timeLabel,
    };

    const isDefaultTitle =
      activeThread.title === 'Life Overview & Insights' ||
      activeThread.title.startsWith('New Chat');
    const autoTitle = isDefaultTitle
      ? clean.slice(0, 34) + (clean.length > 34 ? '…' : '')
      : activeThread.title;

    updateActiveThread((t) => ({
      ...t,
      title: autoTitle,
      updatedAt: nowIso,
      messages: [...t.messages, userMsg],
    }));

    setInput('');
    setThinking(true);

    try {
      const reply = await aiService.ask(clean, state);
      const aiMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isLocalAnalysis: true,
      };
      updateActiveThread((t) => ({
        ...t,
        updatedAt: new Date().toISOString(),
        messages: [...t.messages, aiMsg],
      }));
    } finally {
      setThinking(false);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  const handleNewChat = () => {
    const next = createWelcomeConversation(
      userName,
      `New Chat (${threads.length + 1})`
    );
    setThreads((prev) => [next, ...prev]);
    setActiveId(next.id);
    setInput('');
  };

  const handleClearThread = () => {
    if (!activeThread) return;
    const fresh = createWelcomeConversation(userName, activeThread.title);
    updateActiveThread(() => ({
      ...fresh,
      id: activeThread.id,
      createdAt: activeThread.createdAt,
    }));
    notify('Conversation cleared', 'info');
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const replacement = createWelcomeConversation(userName);
        setActiveId(replacement.id);
        return [replacement];
      }
      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleStartRename = (thread: AssistantConversation) => {
    setRenamingId(thread.id);
    setRenameText(thread.title);
  };

  const handleSaveRename = (id: string) => {
    const clean = renameText.trim();
    if (clean) {
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, title: clean } : t)));
    }
    setRenamingId(null);
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      notify('Could not copy to clipboard', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <GlassCard padding="md" className="border-[#7C5CFA]/30 dark:border-[#9B7BFF]/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7C5CFA]/15 dark:bg-[#9B7BFF]/20 text-[#7C5CFA] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                LIFE OS Assistant
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {aiService.modeLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C5CFA] dark:bg-[#9B7BFF] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              New Chat
            </button>
            <button
              type="button"
              onClick={handleClearThread}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/8"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Thread
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-[#7C5CFA] dark:text-[#9B7BFF] shrink-0 mt-0.5" />
          <span>
            Local Browser Mode (Option A): All insights below are calculated in real time inside your
            browser from your live tasks, ABINOV BUILDS habits, study logs, workouts, and INR ledger—keeping
            your external AI cost strictly at ₹0 with zero external API keys.
          </span>
        </div>
      </GlassCard>

      {/* Multi-Conversation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Conversations History Sidebar */}
        <GlassCard padding="sm" className="lg:col-span-1 flex flex-col max-h-[560px]">
          <div className="flex items-center justify-between px-2 py-1.5 mb-2 border-b border-slate-200/60 dark:border-white/10">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Conversations ({threads.length})
            </span>
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Create new chat"
              className="p-1 rounded-lg text-slate-500 hover:text-[#7C5CFA] dark:text-slate-400 dark:hover:text-[#9B7BFF]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {threads.map((thread) => {
              const isSelected = thread.id === activeThread?.id;
              return (
                <div
                  key={thread.id}
                  className={`group rounded-xl p-2 transition-colors ${
                    isSelected
                      ? 'bg-[#7C5CFA]/12 dark:bg-[#9B7BFF]/18 border border-[#7C5CFA]/30 dark:border-[#9B7BFF]/30'
                      : 'hover:bg-slate-200/50 dark:hover:bg-white/6 border border-transparent'
                  }`}
                >
                  {renamingId === thread.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveRename(thread.id);
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => handleSaveRename(thread.id)}
                        className="flex-1 h-7 px-2 text-xs rounded-lg bg-white dark:bg-[#101827] border border-[#7C5CFA] text-slate-900 dark:text-white focus:outline-none"
                        autoFocus
                      />
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveId(thread.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#7C5CFA] dark:text-[#9B7BFF] shrink-0" />
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                          {thread.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartRename(thread)}
                          aria-label={`Rename ${thread.title}`}
                          className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteThread(thread.id)}
                          aria-label={`Delete ${thread.title}`}
                          className="p-1 rounded text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Active Chat Thread */}
        <div className="lg:col-span-3 space-y-4">
          {/* Suggested Prompts */}
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendPrompt(prompt)}
                disabled={thinking}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/65 dark:bg-white/6 border border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:border-[#7C5CFA]/60 dark:hover:border-[#9B7BFF]/60 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          <GlassCard padding="md" className="flex flex-col h-[470px]">
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {activeThread?.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-[#7C5CFA] dark:bg-[#9B7BFF] text-white dark:text-[#080D18] font-medium'
                        : 'bg-slate-200/60 dark:bg-white/7 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10'
                    }`}
                  >
                    {m.content}
                  </div>
                  <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-slate-400 font-mono-tabular">
                    <span>
                      {m.role === 'assistant' ? 'Local Analysis · ' : ''}
                      {m.timestamp}
                    </span>
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(m)}
                        aria-label="Copy response"
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#16A34A] dark:text-[#34D399]" />
                            <span className="text-[10px]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span className="text-[10px]">Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="flex items-start">
                  <div className="rounded-2xl px-4 py-3 text-xs text-slate-500 dark:text-slate-300 bg-slate-200/60 dark:bg-white/7">
                    Analyzing your LIFE OS records...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="mt-4 pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about your habits, study hours, tasks, or INR budget..."
                  className="w-full h-11 pl-4 pr-9 text-sm rounded-xl bg-white/75 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFA]/40 dark:focus:ring-[#9B7BFF]/40"
                />
                {input && (
                  <button
                    type="button"
                    onClick={() => setInput('')}
                    aria-label="Clear prompt input"
                    className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {lastUserPrompt && (
                <button
                  type="button"
                  onClick={() => sendPrompt(lastUserPrompt)}
                  disabled={thinking}
                  title="Retry last prompt"
                  aria-label="Retry last prompt"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/10 disabled:opacity-40 shrink-0"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                disabled={!input.trim() || thinking}
                aria-label="Send message"
                className="h-11 px-4 rounded-xl bg-[#7C5CFA] dark:bg-[#9B7BFF] text-white dark:text-[#080D18] text-xs font-semibold flex items-center gap-2 disabled:opacity-45 hover:opacity-90 transition-opacity shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
