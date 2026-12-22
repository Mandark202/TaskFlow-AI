import React, { useEffect, useRef, useState } from 'react';
import { Bot, KeyRound, Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { aiService } from '../services/aiService';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui';
import { cn } from '../lib/utils';
import type { CoachMessage } from '../types';

const SUGGESTED_PROMPTS = [
  'Which 3 tasks should I focus on first today?',
  'How can I stop procrastinating on my overdue tasks?',
  'Estimate if my workload today is realistic.',
  'Suggest a deep-work schedule using 50-minute blocks.',
];

export function AICoachPage() {
  const { addToast } = useToast();
  const [configured, setConfigured] = useState(false);
  const [provider, setProvider] = useState('none');
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await aiService.coachHistory();
        setConfigured(res.ai_configured);
        setProvider(res.provider);
        setMessages(res.messages);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text = input) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput('');
    try {
      const res = await aiService.coachChat(trimmed);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
    } catch (err) {
      addToast('error', 'AI Coach unavailable', err instanceof Error ? err.message : undefined);
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col gap-4 animate-fade-in">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            AI Productivity Coach
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Grounded directly in your real tasks, deadlines, and reschedule history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'font-mono-tech rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase',
              configured
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-500'
            )}
          >
            {configured ? `${provider} live` : 'key required'}
          </span>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await aiService.clearCoachHistory();
                setMessages([]);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {!loading && !configured && (
        <div className="tf-card border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <KeyRound className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--text-secondary)] space-y-1">
            <p className="font-semibold text-[var(--text)]">Connect a real AI API key to activate Coach</p>
            <p>
              TaskFlow AI never returns fake canned responses. Add either{' '}
              <code className="font-mono-tech text-[var(--accent-2)]">GEMINI_API_KEY</code> or{' '}
              <code className="font-mono-tech text-[var(--accent-2)]">OPENAI_API_KEY</code> to{' '}
              <code className="font-mono-tech">backend/.env</code> and restart the backend server.
            </p>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="tf-card flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center space-y-4">
            <div className="tf-brand-orb flex h-12 w-12 items-center justify-center rounded-2xl text-white">
              <Bot className="h-6 w-6" />
            </div>
            <p className="text-sm text-[var(--text-muted)] max-w-sm">
              Ask about your priorities, deadlines, focus schedule, or how to overcome procrastination.
            </p>
            <div className="flex flex-wrap justify-center gap-2 max-w-xl">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={!configured}
                  onClick={() => sendMessage(p)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] disabled:opacity-50 cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                'flex',
                m.role === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              <div
                className={cn(
                  'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap',
                  m.role === 'user'
                    ? 'tf-brand-orb text-white'
                    : 'border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]'
                )}
              >
                {m.role === 'assistant' && (
                  <span className="mb-1 inline-flex items-center gap-1 font-mono-tech text-[9px] uppercase tracking-wider text-[var(--accent-2)]">
                    <Sparkles className="h-3 w-3" /> TaskFlow AI ({m.provider})
                  </span>
                )}
                <div>{m.content}</div>
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!configured || sending}
          placeholder={configured ? 'Ask your AI Productivity Coach...' : 'Add GEMINI_API_KEY or OPENAI_API_KEY to backend/.env first'}
          className="tf-input h-11 flex-1 px-4 text-sm disabled:opacity-60"
        />
        <Button type="submit" size="lg" disabled={!configured || sending || !input.trim()}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send
        </Button>
      </form>
    </div>
  );
}
