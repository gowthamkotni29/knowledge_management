// hooks/useWebSocket.ts

import { useRef, useState, useCallback, useEffect } from "react";

type WSStatus = "connecting" | "connected" | "disconnected" | "error";

interface WSMessage {
  type: "answer" | "status" | "error" | "sources" | "done";
  content: any;
}

interface UseWebSocketReturn {
  status: WSStatus;
  connect: () => void;
  disconnect: () => void;
  sendMessage: (query: string) => void;
  lastMessage: WSMessage | null;
}

export function useChatWebSocket(url: string): UseWebSocketReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [status, setStatus] = useState<WSStatus>("disconnected");
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setStatus("connecting");

    // ✅ Read JWT token
    const token = localStorage.getItem("access_token");

    console.log("Connecting to WebSocket with token:", token);

    if (!token) {
      console.error("Access token not found");
      setStatus("error");
      setLastMessage({
        type: "error",
        content: "Please login again.",
      });
      return;
    }

    // ✅ Send token as query parameter
    const ws = new WebSocket(
      `${url}?token=${encodeURIComponent(token)}`
    );

    ws.onopen = () => {
      console.log("WebSocket connected");
      setStatus("connected");
    };

    ws.onmessage = (event) => {
      try {
        const data: WSMessage = JSON.parse(event.data);
        setLastMessage(data);
      } catch {
        setLastMessage({
          type: "answer",
          content: event.data,
        });
      }
    };

    ws.onerror = (event) => {
      console.error("WebSocket error:", event);
      setStatus("error");
    };

    ws.onclose = (event) => {
      console.log("WebSocket closed:", event.code, event.reason);

      setStatus("disconnected");
      wsRef.current = null;

      // Don't reconnect if authentication failed
      if (event.code !== 1000 && event.code !== 1008) {
        reconnectTimeout.current = setTimeout(() => {
          console.log("Attempting reconnect...");
          connect();
        }, 3000);
      }
    };

    wsRef.current = ws;
  }, [url]);

  const disconnect = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close(1000, "User disconnected");
      wsRef.current = null;
    }

    setStatus("disconnected");
  }, []);

  const sendMessage = useCallback((query: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          query,
        })
      );
    } else {
      setLastMessage({
        type: "error",
        content: "WebSocket is not connected.",
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }

      if (wsRef.current) {
        wsRef.current.close(1000, "Component unmounted");
      }
    };
  }, []);

  return {
    status,
    connect,
    disconnect,
    sendMessage,
    lastMessage,
  };
}