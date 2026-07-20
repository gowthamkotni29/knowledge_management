// hooks/useWebSocket.ts

import { useRef, useState, useCallback, useEffect } from 'react';

type WSStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface WSMessage {
  type: 'answer' | 'status' | 'error';
  content: string;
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

  // ✅ Fix 1: Provide null as initial value with proper type
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [status, setStatus] = useState<WSStatus>('disconnected');
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setStatus('connecting');

    const ws = new WebSocket(url);

    ws.onopen = () => {
      console.log('WebSocket connected');
      setStatus('connected');
    };

    ws.onmessage = (event) => {
      try {
        const data: WSMessage = JSON.parse(event.data);
        setLastMessage(data);
      } catch {
        setLastMessage({ type: 'answer', content: event.data });
      }
    };

    ws.onerror = (event) => {
      console.error('WebSocket error:', event);
      setStatus('error');
    };

    ws.onclose = (event) => {
      console.log('WebSocket closed:', event.code, event.reason);
      setStatus('disconnected');
      wsRef.current = null;

      if (event.code !== 1000) {
        reconnectTimeout.current = setTimeout(() => {
          console.log('Attempting reconnect...');
          connect();
        }, 3000);
      }
    };

    wsRef.current = ws;
  }, [url]);

  const disconnect = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null; // ✅ Reset to null after clearing
    }
    if (wsRef.current) {
      wsRef.current.close(1000, 'User disconnected');
      wsRef.current = null;
    }
    setStatus('disconnected');
  }, []);

  const sendMessage = useCallback((query: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ query }));
    } else {
      console.error('WebSocket is not connected');
      setLastMessage({
        type: 'error',
        content: 'Not connected to server. Please reconnect.',
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
      if (wsRef.current) wsRef.current.close(1000);
    };
  }, []);

  return { status, connect, disconnect, sendMessage, lastMessage };
}