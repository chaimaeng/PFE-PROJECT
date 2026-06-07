import React from 'react';

export default function ViewToggle({ view, setView, kpiKey }) {
  const isMonthlyDisabled = kpiKey === 'delivery';

  return (
    <div className="view-toggle" role="group" aria-label="Time view">
      <button
        id="toggle-daily"
        className={`view-toggle-btn ${view === 'daily' ? 'view-toggle-btn--active' : ''}`}
        onClick={() => setView('daily')}
      >
        Daily
      </button>
      <button
        id="toggle-weekly"
        className={`view-toggle-btn ${view === 'weekly' ? 'view-toggle-btn--active' : ''}`}
        onClick={() => setView('weekly')}
      >
        Weekly
      </button>
      {!isMonthlyDisabled && (
        <button
          id="toggle-monthly"
          className={`view-toggle-btn ${view === 'monthly' ? 'view-toggle-btn--active' : ''}`}
          onClick={() => setView('monthly')}
        >
          Monthly
        </button>
      )}
    </div>
  );
}

