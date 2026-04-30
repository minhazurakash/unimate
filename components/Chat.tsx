"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STORAGE_KEY = "unimate-chat-v1";

const createSessionId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};

function loadPersisted(): { sessionId: string; messages: ChatMessage[] } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const sessionId = (parsed as { sessionId?: unknown }).sessionId;
    const messages = (parsed as { messages?: unknown }).messages;
    if (typeof sessionId !== "string" || !Array.isArray(messages)) return null;
    const cleaned: ChatMessage[] = messages
      .filter(
        (m): m is ChatMessage =>
          !!m &&
          typeof m === "object" &&
          (m as ChatMessage).role !== undefined &&
          (m as ChatMessage).content !== undefined &&
          ((m as ChatMessage).role === "user" || (m as ChatMessage).role === "assistant") &&
          typeof (m as ChatMessage).content === "string"
      )
      .map((m) => ({ role: m.role, content: m.content }));
    return { sessionId, messages: cleaned };
  } catch {
    return null;
  }
}

function savePersisted(sessionId: string, messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, messages }));
  } catch {
    // Quota exceeded — still allow chat without persistence
  }
}

type ChatProps = {
  /**
   * Optional large background context; sent when non-empty so the server pins it per session.
   * Wire this later to files, CMS, etc. Omit or pass "" to rely on conversation only.
   */
  initialBackgroundContext?: string;
};

export default function Chat({ initialBackgroundContext = "" }: ChatProps) {
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);
  const contextPinnedRef = useRef(false);

  useEffect(() => {
    const persisted = loadPersisted();
    if (persisted) {
      setSessionId(persisted.sessionId);
      setMessages(persisted.messages);
      return;
    }
    const id = createSessionId();
    setSessionId(id);
    savePersisted(id, []);
  }, []);

  useEffect(() => {
    if (sessionId) savePersisted(sessionId, messages);
  }, [sessionId, messages]);

  useEffect(() => {
    contextPinnedRef.current = false;
  }, [initialBackgroundContext]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  const sendMessage = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading || !sessionId) return;

    const priorTranscript = messages;

    setInput("");
    setError("");
    setIsLoading(true);
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    const shouldSendContext =
      initialBackgroundContext.trim().length > 0 && !contextPinnedRef.current;
    if (shouldSendContext) {
      contextPinnedRef.current = true;
    }

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          sessionId,
          history: priorTranscript,
          ...(shouldSendContext ? { context: initialBackgroundContext.trim() } : {}),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok) {
        throw new Error(data?.error || "Request failed");
      }

      const reply = typeof data?.reply === "string" ? data.reply : "";
      if (!reply) {
        throw new Error(data?.error || "Empty response");
      }

      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setMessages((prev) => prev.slice(0, -1));
      if (shouldSendContext) {
        contextPinnedRef.current = false;
      }
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, sessionId, initialBackgroundContext, messages]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  const startFresh = () => {
    const id = createSessionId();
    contextPinnedRef.current = false;
    setSessionId(id);
    setMessages([]);
    setError("");
    savePersisted(id, []);
  };

  const shell =
    "mx-auto flex w-full min-h-0 max-w-xl flex-col md:max-w-2xl";

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[radial-gradient(120%_80%_at_50%_-20%,rgba(99,102,241,0.12),transparent),linear-gradient(180deg,#f8fafc_0%,#f1f5f9_100%)] text-slate-900">
      <header
        className="sticky top-0 z-40 shrink-0 border-b border-slate-300 bg-white/85 shadow-[inset_0_-1px_0_rgba(15,23,42,0.06)] backdrop-blur-xl supports-[backdrop-filter]:bg-white/72"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      >
        <div className={`${shell} border-x border-slate-300 px-4 pb-3`}>
          <div className="flex items-center gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div
                aria-hidden
                className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-semibold text-white shadow-md shadow-indigo-500/25"
              >
                U
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-semibold tracking-tight text-slate-900">
                  Unimate
                </h1>
                <p className="truncate text-[13px] text-slate-500">
                  Listen · advise · unwind
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={startFresh}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.98]"
            >
              New chat
            </button>
          </div>
        </div>
      </header>

      <div className={`${shell} min-h-0 flex-1 border-x border-slate-300 bg-white/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]`}>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-b border-slate-300 px-4 py-3 [scrollbar-gutter:stable]"
          aria-label="Messages"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-2 pt-10 pb-6 text-center sm:pt-14">
              <div className="mb-4 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-left text-sm leading-relaxed text-slate-600 shadow-sm">
                <p className="font-medium text-slate-800">Hey — what&apos;s on your mind?</p>
                <p className="mt-1.5 text-slate-600">
                  I&apos;m here to listen and help you think it through.
                </p>
              </div>
              <div ref={endRef} />
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg, index) => (
                <div
                  key={`${msg.role}-${index}-${msg.content.slice(0, 24)}`}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[min(88%,32rem)] whitespace-pre-wrap rounded-[1.15rem] px-3.5 py-2.5 text-[15px] leading-relaxed tracking-[-0.01em] ${
                      msg.role === "user"
                        ? "rounded-br-md bg-slate-900 text-white shadow-md shadow-slate-900/15"
                        : "rounded-bl-md border border-slate-200 bg-white text-slate-800 shadow-sm"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isLoading ? (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-[1.15rem] rounded-bl-md border border-slate-200 bg-white px-3.5 py-2.5 text-[15px] text-slate-500 shadow-sm">
                    <span
                      className="inline-flex size-2 animate-pulse rounded-full bg-indigo-400"
                      aria-hidden
                    />
                    Thinking…
                  </div>
                </div>
              ) : null}

              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-300 bg-white/95 backdrop-blur-md">
          <form
            onSubmit={onSubmit}
            className="px-4 pt-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            {error ? (
              <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
                {error}
              </p>
            ) : null}
            <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white p-1.5 shadow-inner">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Message…"
                disabled={isLoading}
                rows={1}
                className="max-h-40 min-h-11 flex-1 resize-y rounded-lg border-0 bg-transparent px-2.5 py-2.5 text-[15px] text-slate-900 outline-none ring-0 transition placeholder:text-slate-400 focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="h-11 shrink-0 cursor-pointer rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
              >
                Send
              </button>
            </div>
          </form>

          <footer className="border-t border-slate-300 bg-slate-100/90 px-4 py-2.5">
            <p className="text-center text-[11px] uppercase tracking-[0.12em] text-slate-500">
              Built by <span className="font-semibold tracking-normal text-slate-700">Akash</span>
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
