import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Sparkles, Check } from 'lucide-react';
import { Button, Modal } from '../ui';
import { aiService } from '../../services/aiService';
import { taskService } from '../../services/taskService';
import { useTasks } from '../../context/TaskContext';
import { useToast } from '../../context/ToastContext';
import type { VoiceParsedTask } from '../../types';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { triggerRefresh } = useTasks();
  const { addToast } = useToast();

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<VoiceParsedTask | null>(null);
  const [saving, setSaving] = useState(false);
  const [supported, setSupported] = useState(true);
  const recogRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    if (!open) {
      setListening(false);
      setTranscript('');
      setParsed(null);
      recogRef.current?.stop();
    }
  }, [open]);

  const toggleListen = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      addToast('warning', 'Voice API unsupported', 'You can still type your instruction below.');
      return;
    }

    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }

    const recog = new SR();
    recog.continuous = false;
    recog.interimResults = true;
    recog.lang = 'en-US';
    recog.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
      }
      setTranscript(text);
    };
    recog.onerror = () => {
      setListening(false);
      addToast('error', 'Microphone error', 'Check microphone permissions and try again.');
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    recog.start();
  };

  const handleParse = async () => {
    if (transcript.trim().length < 2) return;
    setParsing(true);
    try {
      const res = await aiService.parseVoice(transcript.trim());
      setParsed(res);
    } catch (err) {
      addToast('error', 'Parsing failed', err instanceof Error ? err.message : undefined);
    } finally {
      setParsing(false);
    }
  };

  const handleCreate = async () => {
    if (!parsed) return;
    setSaving(true);
    try {
      await taskService.create({
        title: parsed.title,
        description: parsed.description || null,
        category: parsed.category || 'Personal',
        priority: parsed.priority || 'medium',
        due_date: parsed.due_date || null,
        due_time: parsed.due_time || null,
        reminder_time: parsed.reminder_time || null,
      });
      addToast('success', 'Voice task created!', `"${parsed.title}" added.`);
      triggerRefresh();
      onClose();
    } catch (err) {
      addToast('error', 'Failed to create task', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Voice-to-Task"
      description='Speak naturally, e.g. "Urgent meeting with client tomorrow at 3 pm"'
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            onClick={toggleListen}
            className={`flex h-16 w-16 items-center justify-center rounded-full transition-all cursor-pointer ${
              listening
                ? 'bg-rose-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.6)] animate-pulse'
                : 'tf-brand-orb text-white hover:brightness-110'
            }`}
            aria-label={listening ? 'Stop listening' : 'Start voice input'}
          >
            {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
          <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            {listening ? 'Listening... tap to stop' : supported ? 'Tap microphone to speak' : 'Voice unsupported — type below'}
          </p>
        </div>

        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder='e.g., "Remind me to pay electricity bill tomorrow at 10 am high priority"'
          className="tf-input w-full px-3 py-2 text-sm resize-none"
        />

        <div className="flex justify-end">
          <Button onClick={handleParse} disabled={parsing || transcript.trim().length < 2}>
            {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Parse into Task
          </Button>
        </div>

        {parsed && (
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent-2)]">
                Parsed Preview ({parsed.mode})
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--text)]">{parsed.title}</p>
            <div className="flex flex-wrap gap-2 font-mono-tech text-[11px] text-[var(--text-secondary)]">
              <span className="rounded bg-[var(--surface-solid)] px-2 py-0.5 border border-[var(--border)]">
                {parsed.category}
              </span>
              <span className="rounded bg-[var(--surface-solid)] px-2 py-0.5 border border-[var(--border)] uppercase">
                {parsed.priority}
              </span>
              {parsed.due_date && (
                <span className="rounded bg-[var(--surface-solid)] px-2 py-0.5 border border-[var(--border)]">
                  {parsed.due_date}
                </span>
              )}
              {parsed.due_time && (
                <span className="rounded bg-[var(--surface-solid)] px-2 py-0.5 border border-[var(--border)]">
                  {parsed.due_time}
                </span>
              )}
            </div>
            <div className="flex justify-end pt-1">
              <Button size="sm" onClick={handleCreate} disabled={saving}>
                <Check className="h-4 w-4" />
                {saving ? 'Adding...' : 'Confirm & Save Task'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
