import React, { useEffect, useCallback } from 'react';
import { useQueryClient, useIsFetching } from '@tanstack/react-query';

export default function RefreshButton() {
  const queryClient = useQueryClient();
  const fetchCount = useIsFetching({ queryKey: ['kpi'] });
  const isRefreshing = fetchCount > 0;

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    await queryClient.invalidateQueries({ queryKey: ['kpi'] });
  }, [queryClient, isRefreshing]);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl + R or F5
      if ((e.ctrlKey && e.key === 'r') || e.key === 'F5') {
        e.preventDefault();
        handleRefresh();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleRefresh]);

  return (
    <button 
      className={`btn-refresh ${isRefreshing ? 'btn-refresh--loading' : ''}`}
      onClick={handleRefresh}
      disabled={isRefreshing}
      title="Reload dashboard data (Ctrl+R or F5)"
    >
      <svg 
        className="refresh-icon" 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2.5" 
        strokeLinecap="round" 
        strokeLinejoin="round"
      >
        <path d="M21 2v6h-6" />
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
        <path d="M3 22v-6h6" />
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
      </svg>
      <span className="refresh-text">Refresh</span>
    </button>
  );
}
