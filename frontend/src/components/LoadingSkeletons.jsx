import React from 'react';

export function ChartSkeleton() {
  return (
    <div className="chart-card chart-card--skeleton">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--chart" />
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="kpi-card kpi-card--skeleton">
      <div className="skeleton skeleton--small" />
      <div className="skeleton skeleton--value" />
      <div className="skeleton skeleton--tiny" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <>
      <div className="kpi-cards-grid">
        {Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
      <div className="charts-grid">
        {Array.from({ length: 5 }).map((_, i) => <ChartSkeleton key={i} />)}
      </div>
    </>
  );
}
