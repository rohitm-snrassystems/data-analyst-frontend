"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useWebSocket, WsEvent } from "@/hooks/use-websocket";
import { FileUpload } from "@/components/file-upload";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://192.168.1.123:3000";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://192.168.1.123:3000";

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ─── Types ─────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: "user" | "agent";
  content: string;
  events?: WsEvent[];
  timestamp: Date;
}

// ─── Tool Event Components ─────────────────────────────

function ToolCallBubble({ event }: { event: WsEvent & { type: "tool_call" } }) {
  const [expanded, setExpanded] = useState(false);
  const isMemoryTool = event.tool === "save_memory" || event.tool === "recall_memory";
  const displayArg = event.args?.code ?? event.args?.text ?? event.args?.query;

  return (
    <div
      className="cursor-pointer group"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center gap-1.5 py-0.5">
        {isMemoryTool ? (
          <svg className="w-3 h-3 text-purple-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
          </svg>
        ) : (
          <svg className="w-3 h-3 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12h15m0 0l-6.75-6.75M19.5 12l-6.75 6.75" />
          </svg>
        )}
        <Badge variant="outline" className={`text-[10px] px-1.5 font-mono ${isMemoryTool
            ? "border-purple-500/30 text-purple-600 dark:text-purple-400"
            : "border-amber-500/30 text-amber-600 dark:text-amber-400"
          }`}>
          {event.tool === "save_memory" ? "💾 save_memory" : event.tool === "recall_memory" ? "🔍 recall_memory" : event.tool}
        </Badge>
        <svg className={`w-3 h-3 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </div>
      {expanded && displayArg != null && (
        <pre className={`mt-1 text-[11px] text-muted-foreground rounded-md px-2.5 py-1.5 overflow-x-auto font-mono leading-relaxed animate-in fade-in slide-in-from-top-1 duration-200 ${isMemoryTool ? "bg-purple-500/5 dark:bg-purple-500/10" : "bg-black/5 dark:bg-white/5"
          }`}>
          {String(displayArg as string)}
        </pre>
      )}
    </div>
  );
}

function ToolResultBubble({ event }: { event: WsEvent & { type: "tool_result" } }) {
  const [expanded, setExpanded] = useState(false);
  const hasError = "error" in event.result;
  const isMemoryTool = event.tool === "save_memory" || event.tool === "recall_memory";

  const renderResult = () => {
    if (hasError) return JSON.stringify(event.result.error, null, 2);

    // Memory save result
    if (event.tool === "save_memory" && event.result?.status === "saved") {
      return "✅ Memory saved successfully";
    }

    // Memory recall result
    if (event.tool === "recall_memory" && Array.isArray(event.result?.result)) {
      return (event.result.result as Array<{ text: string; relevance: number }>)
        .map((m, i) => `[${m.relevance}] ${m.text}`)
        .join("\n\n");
    }

    const raw = JSON.stringify(event.result?.result ?? event.result, null, 2);
    return raw?.slice(0, 800) || "";
  };

  return (
    <div
      className="cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center gap-1.5 py-0.5">
        {hasError ? (
          <svg className="w-3 h-3 text-destructive shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : isMemoryTool ? (
          <svg className="w-3 h-3 text-purple-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        ) : (
          <svg className="w-3 h-3 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        )}
        <Badge variant="outline" className={`text-[10px] px-1.5 font-mono ${hasError
            ? "border-destructive/30 text-destructive"
            : isMemoryTool
              ? "border-purple-500/30 text-purple-600 dark:text-purple-400"
              : "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
          }`}>
          {event.tool === "save_memory" ? "💾 saved" : event.tool === "recall_memory" ? "🔍 recalled" : `${event.tool} →`} {hasError ? "error" : isMemoryTool ? "" : "done"}
        </Badge>
        <svg className={`w-3 h-3 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </div>
      {expanded && (
        <pre className={`mt-1 text-[11px] text-muted-foreground rounded-md px-2.5 py-1.5 overflow-x-auto font-mono leading-relaxed max-h-48 animate-in fade-in slide-in-from-top-1 duration-200 ${isMemoryTool ? "bg-purple-500/5 dark:bg-purple-500/10" : "bg-black/5 dark:bg-white/5"
          }`}>
          {renderResult()}
        </pre>
      )}
    </div>
  );
}

function ThinkingIndicator({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="flex gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
      </div>
      <span className="text-xs text-muted-foreground">{text}</span>
    </div>
  );
}

// ─── Message Bubble ────────────────────────────────────

function MessageBubble({ message, pendingEvents, isLast }: { message: ChatMessage; pendingEvents?: WsEvent[]; isLast: boolean }) {
  const isUser = message.role === "user";
  const events = message.events || [];
  const allEvents = [...events, ...(pendingEvents || [])];
  const toolEvents = allEvents.filter((e) => e.type === "tool_call" || e.type === "tool_result");
  const statuses = allEvents.filter((e) => e.type === "status");
  const isThinking = isLast && !message.content && message.role === "agent";

  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      {/* Agent avatar */}
      {!isUser && (
        <div className="shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center mt-0.5 shadow-lg shadow-violet-500/20">
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
        </div>
      )}

      <div className={`max-w-[80%] ${isUser ? "" : "flex-1"}`}>
        {isUser ? (
          <div className="bg-primary text-primary-foreground rounded-2xl rounded-br-md px-4 py-2.5 text-sm shadow-sm">
            {message.content}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Tool events */}
            {toolEvents.length > 0 && (
              <Card className="border-muted bg-card/50 backdrop-blur-sm p-3 space-y-1 shadow-sm">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                  {toolEvents.every((e) => ["save_memory", "recall_memory"].includes(e.tool || ""))
                    ? "🧠 Memory Activity"
                    : "Tool Activity"}
                </p>
                {toolEvents.map((event, i) =>
                  event.type === "tool_call" ? (
                    <ToolCallBubble key={i} event={event as WsEvent & { type: "tool_call" }} />
                  ) : event.type === "tool_result" ? (
                    <ToolResultBubble key={i} event={event as WsEvent & { type: "tool_result" }} />
                  ) : null
                )}
              </Card>
            )}

            {/* Thinking */}
            {isThinking && statuses.length > 0 && (
              <ThinkingIndicator text={(statuses[statuses.length - 1] as { type: "status"; content: string }).content} />
            )}

            {/* Response */}
            {message.content && (
              <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                {message.content}
              </div>
            )}
          </div>
        )}
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center mt-0.5 shadow-lg shadow-sky-500/20">
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0" />
          </svg>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────

export default function Home() {
  const ws = useWebSocket(WS_URL);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingEvents, setPendingEvents] = useState<WsEvent[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastEventCount = useRef(0);
  const pendingRef = useRef<WsEvent[]>([]);

  // Process incoming WebSocket events into messages
  useEffect(() => {
    const newCount = ws.events.length;
    if (newCount <= lastEventCount.current) return;

    const newEvents = ws.events.slice(lastEventCount.current);
    lastEventCount.current = newCount;

    let currentPending = [...pendingRef.current];
    const newMessages: ChatMessage[] = [];

    for (const event of newEvents) {
      if (event.type === "connected") continue;

      if (event.type === "status" && event.content === "Thinking...") {
        currentPending = [event];
      } else if (event.type === "response" || event.type === "error") {
        const allEvents = [...currentPending, event];
        newMessages.push({
          id: uid(),
          role: "agent",
          content: event.content,
          events: allEvents,
          timestamp: new Date(),
        });
        currentPending = [];
      } else {
        currentPending.push(event);
      }
    }

    pendingRef.current = currentPending;
    setPendingEvents(currentPending);

    if (newMessages.length > 0) {
      setMessages((prev) => [...prev, ...newMessages]);
    }
  }, [ws.events]);

  // Auto-scroll to bottom
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pendingEvents]);

  const handleFileUploaded = useCallback(
    (sessionId: string, filename: string) => {
      ws.connect(sessionId);
      ws.setFileLoaded(true);
      ws.setFileName(filename);
    },
    [ws]
  );

  const handleSend = useCallback(() => {
    const msg = input.trim();
    if (!msg || ws.isProcessing) return;

    setMessages((prev) => [
      ...prev,
      {
        id: uid(),
        role: "user",
        content: msg,
        timestamp: new Date(),
      },
    ]);

    ws.sendMessage(msg);
    setInput("");
  }, [input, ws]);

  const handleNewSession = useCallback(() => {
    ws.disconnect();
    setMessages([]);
    setPendingEvents([]);
    lastEventCount.current = 0;
  }, [ws]);

  const showChat = ws.status === "connected" || ws.fileLoaded;

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* ── Header ─────────────────────────────────── */}
      <header className="shrink-0 border-b border-border/50 bg-card/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-semibold">Data Analyst Agent</h1>
              <p className="text-[11px] text-muted-foreground">AI-powered Excel & CSV analysis</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {ws.fileName && (
              <Badge variant="secondary" className="text-[11px] gap-1 max-w-[200px] truncate">
                <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                {ws.fileName}
              </Badge>
            )}
            <Badge
              variant={ws.status === "connected" ? "default" : "outline"}
              className={`text-[10px] ${ws.status === "connected" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : ""}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full mr-1 ${ws.status === "connected" ? "bg-emerald-500" : "bg-muted-foreground"}`} />
              {ws.status}
            </Badge>
            {ws.status === "connected" && (
              <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-600 dark:text-purple-400 gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
                </svg>
                Memory
              </Badge>
            )}
            {showChat && (
              <Button variant="ghost" size="sm" onClick={handleNewSession} className="text-xs h-7 px-2">
                New
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────── */}
      <div className="flex-1 overflow-hidden">
        {!showChat ? (
          /* Upload screen */
          <div className="h-full flex items-center justify-center p-4">
            <div className="w-full max-w-md space-y-6">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-600/20 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" />
                  </svg>
                </div>
                <h2 className="text-xl font-semibold">Upload your data</h2>
                <p className="text-sm text-muted-foreground">
                  Upload an Excel or CSV file to start analyzing with AI
                </p>
              </div>
              <FileUpload onFileUploaded={handleFileUploaded} apiUrl={API_URL} />
            </div>
          </div>
        ) : (
          /* Chat screen */
          <div className="h-full flex flex-col max-w-4xl mx-auto overflow-hidden">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4" ref={scrollRef}>
              <div className="py-6 space-y-6">
                {/* Welcome message */}
                {messages.length === 0 && pendingEvents.length === 0 && (
                  <div className="text-center py-12 space-y-3 animate-in fade-in duration-500">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-600/20 flex items-center justify-center mx-auto">
                      <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
                      </svg>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{ws.fileName}</span> is loaded. Ask me anything about your data!
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center mt-4">
                      {[
                        "Summarize the key insights",
                        "What are the column types?",
                        "Show the top 5 rows",
                        "What is the total sum?",
                      ].map((q) => (
                        <Button
                          key={q}
                          variant="outline"
                          size="sm"
                          className="text-xs h-7 rounded-full"
                          onClick={() => {
                            setInput(q);
                            inputRef.current?.focus();
                          }}
                        >
                          {q}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Messages */}
                {messages.map((msg, i) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    isLast={i === messages.length - 1 && pendingEvents.length === 0}
                  />
                ))}

                {/* Pending agent response */}
                {pendingEvents.length > 0 && (
                  <MessageBubble
                    message={{
                      id: "pending",
                      role: "agent",
                      content: "",
                      events: pendingEvents,
                      timestamp: new Date(),
                    }}
                    isLast={true}
                  />
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Input bar */}
            <div className="shrink-0 border-t border-border/50 bg-card/80 backdrop-blur-xl p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="max-w-3xl mx-auto flex gap-2"
              >
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={ws.isProcessing ? "Agent is thinking..." : "Ask about your data..."}
                  disabled={ws.isProcessing || ws.status !== "connected"}
                  className="flex-1 h-11 rounded-xl bg-background border-border/50 focus-visible:ring-primary/30"
                  autoFocus
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!input.trim() || ws.isProcessing || ws.status !== "connected"}
                  className="h-11 w-11 rounded-xl shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                  </svg>
                </Button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
