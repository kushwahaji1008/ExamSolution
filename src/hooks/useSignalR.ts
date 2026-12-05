import { useEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { createHubConnection } from '@/lib/signalr';

export type SignalRState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export function useSignalR(
  hubPath: '/hubs/notifications' | '/hubs/proctoring' | '/hubs/liveclass' | '/hubs/presence',
  enabled: boolean,
) {
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const [status, setStatus] = useState<SignalRState>('disconnected');
  const [connection, setConnection] = useState<signalR.HubConnection | null>(null);

  useEffect(() => {
    if (!enabled) {
      setStatus('disconnected');
      setConnection(null);
      return;
    }

    const conn = createHubConnection(hubPath);
    connectionRef.current = conn;
    setConnection(conn);
    setStatus('connecting');

    conn.onreconnecting(() => setStatus('reconnecting'));
    conn.onreconnected(() => setStatus('connected'));
    conn.onclose(() => setStatus('disconnected'));

    let cancelled = false;
    conn
      .start()
      .then(() => {
        if (!cancelled) setStatus('connected');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
      conn.stop().catch(() => undefined);
      connectionRef.current = null;
      setConnection(null);
    };
  }, [hubPath, enabled]);

  return { connection, status };
}
