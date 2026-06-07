import React from 'react';
import { CalendarClock, CalendarRange, CalendarDays } from 'lucide-react';

const OPTIONS = [
  { id: 'daily', label: 'Daily', Icon: CalendarClock },
  { id: 'weekly', label: 'Weekly', Icon: CalendarRange },
  { id: 'monthly', label: 'Monthly', Icon: CalendarDays },
];

export default function ViewToggle({ view, setView, kpiKey }) {
  const isMonthlyDisabled = kpiKey === 'delivery';
  const options = OPTIONS.filter((o) => !(o.id === 'monthly' && isMonthlyDisabled));
  const activeIndex = Math.max(0, options.findIndex((o) => o.id === view));

  return (
    <div
      className="seg-toggle"
      role="group"
      aria-label="Time view"
      style={{ '--seg-count': options.length, '--seg-index': activeIndex }}
    >
      <span className="seg-indicator" aria-hidden="true" />
      {options.map(({ id, label, Icon }) => (
        <button
          key={id}
          id={`toggle-${id}`}
          className={`seg-btn ${view === id ? 'seg-btn--active' : ''}`}
          onClick={() => setView(id)}
        >
          <Icon />
          <span className="seg-btn-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
