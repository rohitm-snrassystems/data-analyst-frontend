"use client";

import { WsEvent } from "@/hooks/use-websocket";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface ChatMessagesProps {
    events: WsEvent[];
    isProcessing: boolean;
}

interface MessageGroup {
    userMessage: string;
    agentEvents: WsEvent[];
}

function groupEvents(events: WsEvent[]): { groups: MessageGroup[]; pendingAgent: WsEvent[] } {
    const groups: MessageGroup[] = [];
    let pendingAgent: WsEvent[] = [];
    let currentGroup: MessageGroup | null = null;

    for (const event of events) {
        if (event.type === "connected") continue;

        // We detect user messages by looking at patterns — since user messages
        // aren't in the event stream, we infer groups from status->response cycles
        if (event.type === "status" && event.content === "Thinking...") {
            if (currentGroup) {
                groups.push(currentGroup);
            }
            currentGroup = { userMessage: "", agentEvents: [event] };
        } else if (currentGroup) {
            currentGroup.agentEvents.push(event);
        } else {
            pendingAgent.push(event);
        }
    }

    if (currentGroup) {
        groups.push(currentGroup);
    }

    return { groups, pendingAgent };
}

function ToolCallEvent({ event }: { event: WsEvent & { type: "tool_call" } }) {
    return (
        <div className="flex items-start gap-2 py-1.5 animate-in fade-in slide-in-from-bottom-1 duration-300">
            <div className="mt-0.5">
                <svg className="w-3.5 h-3.5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17l-5.1-5.1m0 0L11.42 4.95m-5.1 5.1h13.83" />
                </svg>
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-500 px-1.5">
                        {event.tool}
                    </Badge>
                </div>
                {event.args?.code != null && (
                    <pre className="mt-1 text-[11px] text-muted-foreground bg-muted/50 rounded-md px-2.5 py-1.5 overflow-x-auto font-mono leading-relaxed">
                        {String(event.args.code as string)}
                    </pre>
                )}
            </div>
        </div>
    );
}

function ToolResultEvent({ event }: { event: WsEvent & { type: "tool_result" } }) {
    const hasError = "error" in event.result;
    const result = event.result;

    return (
        <div className="flex items-start gap-2 py-1.5 animate-in fade-in slide-in-from-bottom-1 duration-300">
            <div className="mt-0.5">
                {hasError ? (
                    <svg className="w-3.5 h-3.5 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                ) : (
                    <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                )}
            </div>
            <div className="flex-1 min-w-0">
                <Badge variant="outline" className={`text-[10px] px-1.5 ${hasError ? "border-destructive/30 text-destructive" : "border-emerald-500/30 text-emerald-500"}`}>
                    {event.tool} → {hasError ? "error" : "result"}
                </Badge>
                <pre className="mt-1 text-[11px] text-muted-foreground bg-muted/50 rounded-md px-2.5 py-1.5 overflow-x-auto font-mono leading-relaxed max-h-40">
                    {JSON.stringify(hasError ? result.error : result.result, null, 2)?.slice(0, 500)}
                </pre>
            </div>
        </div>
    );
}

function StatusEvent({ content }: { content: string }) {
    return (
        <div className="flex items-center gap-2 py-1 animate-in fade-in duration-200">
            <svg className="w-3.5 h-3.5 text-primary animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-xs text-muted-foreground">{content}</span>
        </div>
    );
}

function AgentResponse({ content }: { content: string }) {
    return (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap">
                {content}
            </div>
        </div>
    );
}

function AgentEventGroup({ events }: { events: WsEvent[] }) {
    const response = events.find((e) => e.type === "response");
    const toolEvents = events.filter((e) => e.type === "tool_call" || e.type === "tool_result");
    const statuses = events.filter((e) => e.type === "status");
    const errors = events.filter((e) => e.type === "error");
    const isThinking = !response && !errors.length;

    return (
        <div className="flex gap-3">
            {/* Avatar */}
            <div className="shrink-0 w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center mt-0.5 shadow-sm shadow-violet-500/20">
                <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
            </div>

            <div className="flex-1 min-w-0 space-y-2">
                {/* Tool calls (collapsible detail) */}
                {toolEvents.length > 0 && (
                    <Card className="border-muted bg-muted/20 p-3 space-y-1">
                        {toolEvents.map((event, i) =>
                            event.type === "tool_call" ? (
                                <ToolCallEvent key={i} event={event as WsEvent & { type: "tool_call" }} />
                            ) : (
                                <ToolResultEvent key={i} event={event as WsEvent & { type: "tool_result" }} />
                            )
                        )}
                    </Card>
                )}

                {/* Thinking indicator */}
                {isThinking && statuses.length > 0 && (
                    <StatusEvent content={statuses[statuses.length - 1].type === "status" ? (statuses[statuses.length - 1] as { type: "status"; content: string }).content : ""} />
                )}

                {/* Final response */}
                {response && response.type === "response" && (
                    <AgentResponse content={response.content} />
                )}

                {/* Errors */}
                {errors.map((err, i) =>
                    err.type === "error" ? (
                        <div key={i} className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
                            {err.content}
                        </div>
                    ) : null
                )}
            </div>
        </div>
    );
}

export function ChatMessages({ events, isProcessing }: ChatMessagesProps) {
    // Parse user messages from a parallel data source — since the ws events
    // don't contain the user messages, we'll receive them as props
    // For now, we just display agent event groups
    const { groups } = groupEvents(events);

    if (groups.length === 0 && !isProcessing) {
        return null;
    }

    return (
        <div className="space-y-6">
            {groups.map((group, i) => (
                <AgentEventGroup key={i} events={group.agentEvents} />
            ))}
        </div>
    );
}
