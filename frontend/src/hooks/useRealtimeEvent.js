import { useEffect, useRef } from 'react';
import realtime from '../services/realtime';

/**
 * Subscribe to one or more backend WebSocket events using a stable callback ref.
 */
export function useRealtimeEvents(events, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  const eventKey = Array.isArray(events) ? events.join('|') : events;

  useEffect(() => {
    const eventList = eventKey.split('|').filter(Boolean);
    if (eventList.length === 0) return undefined;

    const unsubscribe = realtime.on(eventList, (data, msg) => {
      handlerRef.current?.(data, msg);
    });

    return unsubscribe;
  }, [eventKey]);
}
