import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { getApiBaseUrl } from '../utils/api';

const API_BASE = getApiBaseUrl();

let socket = null;
function getSocket() {
  if (!socket) {
    socket = io(API_BASE, { transports: ['websocket', 'polling'] });
  }
  return socket;
}

async function fetchKpi(bu, dept) {
  const url = dept
    ? `${API_BASE}/api/kpi/${encodeURIComponent(bu)}/${encodeURIComponent(dept)}`
    : bu
    ? `${API_BASE}/api/kpi/${encodeURIComponent(bu)}`
    : `${API_BASE}/api/kpi`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchMeta() {
  const res = await fetch(`${API_BASE}/api/kpi/meta`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function useKpiMeta() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const s = getSocket();
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ['kpi'] });
    };
    s.on('data:refresh', handler);
    return () => s.off('data:refresh', handler);
  }, [queryClient]);

  return useQuery({
    queryKey: ['kpi', 'meta'],
    queryFn: fetchMeta,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useKpiData(bu, dept) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const s = getSocket();
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ['kpi', bu, dept] });
    };
    s.on('data:refresh', handler);
    return () => s.off('data:refresh', handler);
  }, [queryClient, bu, dept]);

  return useQuery({
    queryKey: ['kpi', bu, dept],
    queryFn: () => fetchKpi(bu, dept),
    enabled: !!bu,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useSocketStatus() {
  const s = getSocket();
  return s.connected;
}
