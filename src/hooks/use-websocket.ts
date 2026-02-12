"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export type WsEvent =
    | { type: "connected"; session_id: string; file_loaded: boolean; file_name: string | null }
    | { type: "status"; content: string }
    | { type: "tool_call"; tool: string; args: Record<string, unknown> }
    | { type: "tool_result"; tool: string; result: Record<string, unknown> }
    | { type: "response"; content: string }
    | { type: "error"; content: string };

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export function useWebSocket(baseUrl: string) {
    const [status, setStatus] = useState<ConnectionStatus>("disconnected");
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [fileLoaded, setFileLoaded] = useState(false);
    const [fileName, setFileName] = useState<string | null>(null);
    const [events, setEvents] = useState<WsEvent[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);

    const connect = useCallback(
        (sid: string) => {
            if (wsRef.current) {
                wsRef.current.close();
            }

            setStatus("connecting");
            setSessionId(sid);
            setEvents([]);

            const ws = new WebSocket(`${baseUrl}/ws/${sid}`);
            wsRef.current = ws;

            ws.onopen = () => {
                setStatus("connected");
            };

            ws.onmessage = (event) => {
                const data: WsEvent = JSON.parse(event.data);

                if (data.type === "connected") {
                    setFileLoaded(data.file_loaded);
                    setFileName(data.file_name);
                }

                if (data.type === "status" || data.type === "tool_call") {
                    setIsProcessing(true);
                }

                if (data.type === "response" || data.type === "error") {
                    setIsProcessing(false);
                }

                setEvents((prev) => [...prev, data]);
            };

            ws.onclose = () => {
                setStatus("disconnected");
                setIsProcessing(false);
            };

            ws.onerror = () => {
                setStatus("disconnected");
                setIsProcessing(false);
            };
        },
        [baseUrl]
    );

    const sendMessage = useCallback((message: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            setIsProcessing(true);
            wsRef.current.send(JSON.stringify({ message }));
        }
    }, []);

    const disconnect = useCallback(() => {
        wsRef.current?.close();
        wsRef.current = null;
        setStatus("disconnected");
        setSessionId(null);
        setFileLoaded(false);
        setFileName(null);
        setEvents([]);
    }, []);

    useEffect(() => {
        return () => {
            wsRef.current?.close();
        };
    }, []);

    return {
        status,
        sessionId,
        fileLoaded,
        fileName,
        events,
        isProcessing,
        connect,
        sendMessage,
        disconnect,
        setEvents,
        setFileLoaded,
        setFileName,
    };
}
