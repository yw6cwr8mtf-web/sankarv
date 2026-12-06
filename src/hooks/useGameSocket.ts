import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CaseTheme,
  ClientEvent,
  RoomPublicState,
  ServerEvent,
} from '../shared/types';

const STORAGE_KEY = 'crime_dossier_session_v1';

interface SavedSession {
  roomCode: string;
  playerId: string;
  reconnectToken: string;
}

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pendingQueueRef = useRef<ClientEvent[]>([]);

  const [roomState, setRoomState] = useState<RoomPublicState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const connect = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setErrorMessage(null);

      // Flush any queued messages
      while (pendingQueueRef.current.length > 0) {
        const next = pendingQueueRef.current.shift();
        if (next) ws.send(JSON.stringify(next));
      }

      // Attempt session reconnect if stored and no active room
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as SavedSession;
          if (saved.roomCode && saved.playerId && saved.reconnectToken) {
            ws.send(
              JSON.stringify({
                type: 'room:reconnect',
                roomCode: saved.roomCode,
                playerId: saved.playerId,
                reconnectToken: saved.reconnectToken,
              } satisfies ClientEvent)
            );
          }
        }
      } catch {
        // Ignore storage parsing errors
      }
    };

    ws.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as ServerEvent;
        if (event.type === 'session:joined') {
          setPlayerId(event.playerId);
          setRoomState(event.state);
          setErrorMessage(null);
          try {
            sessionStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                roomCode: event.roomCode,
                playerId: event.playerId,
                reconnectToken: event.reconnectToken,
              } satisfies SavedSession)
            );
          } catch {
            // Ignore storage errors
          }
        } else if (event.type === 'room:state') {
          setRoomState(event.state);
          if (event.state.error) {
            setErrorMessage(event.state.error);
          }
        } else if (event.type === 'error') {
          setErrorMessage(event.message);
          // If reconnect failed cleanly, clear stale session
          if (
            event.message.includes('انتهت صلاحية الجلسة') ||
            event.message.includes('تعذر استعادة جلستك')
          ) {
            try {
              sessionStorage.removeItem(STORAGE_KEY);
            } catch {
              // Ignore
            }
          }
        }
      } catch {
        // Ignore malformed server payload
      }
    };

    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, 1500);
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendEvent = useCallback(
    (event: ClientEvent) => {
      setErrorMessage(null);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(event));
      } else {
        pendingQueueRef.current.push(event);
        connect();
      }
    },
    [connect]
  );

  const createRoom = useCallback(
    (playerName: string, theme: CaseTheme = 'random') => {
      sendEvent({ type: 'room:create', playerName, theme });
    },
    [sendEvent]
  );

  const joinRoom = useCallback(
    (roomCode: string, playerName: string) => {
      sendEvent({ type: 'room:join', roomCode, playerName });
    },
    [sendEvent]
  );

  const leaveRoom = useCallback(() => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setRoomState(null);
    setPlayerId(null);
    setErrorMessage(null);
    if (wsRef.current) {
      wsRef.current.close();
    }
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    roomState,
    playerId,
    connected,
    errorMessage,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    sendEvent,
  };
}
