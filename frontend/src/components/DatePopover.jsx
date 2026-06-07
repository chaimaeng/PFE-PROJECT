import React, { useState, useRef, useEffect } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Clickable header date that opens a lightweight calendar popover.
 * Purely a UI widget — it does not filter dashboard data.
 */
export default function DatePopover({ today }) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const dateLabel = today.toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const sameMonth = month === today.getMonth() && year === today.getFullYear();
  const isToday = (d) => sameMonth && d === today.getDate();
  const isSelected = (d) =>
    selected &&
    d === selected.getDate() &&
    month === selected.getMonth() &&
    year === selected.getFullYear();

  const goMonth = (delta) => setViewDate(new Date(year, month + delta, 1));

  return (
    <div className="date-popover" ref={ref}>
      <button
        className="app-header-date"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <CalendarDays />
        <span>{dateLabel}</span>
        <ChevronDown className="cal-caret" />
      </button>

      {open && (
        <div className="calendar-pop" role="dialog" aria-label="Calendar">
          <div className="calendar-head">
            <button className="cal-nav" onClick={() => goMonth(-1)} aria-label="Previous month">
              <ChevronLeft />
            </button>
            <span className="cal-title">{MONTHS[month]} {year}</span>
            <button className="cal-nav" onClick={() => goMonth(1)} aria-label="Next month">
              <ChevronRight />
            </button>
          </div>

          <div className="calendar-grid calendar-weekdays">
            {WEEKDAYS.map((w) => <span key={w} className="cal-weekday">{w}</span>)}
          </div>

          <div className="calendar-grid">
            {cells.map((d, i) =>
              d === null ? (
                <span key={`e${i}`} className="cal-cell cal-cell--empty" />
              ) : (
                <button
                  key={d}
                  className={`cal-cell${isToday(d) ? ' cal-cell--today' : ''}${isSelected(d) ? ' cal-cell--selected' : ''}`}
                  onClick={() => setSelected(new Date(year, month, d))}
                >
                  {d}
                </button>
              )
            )}
          </div>

          <div className="calendar-foot">
            {selected && (
              <span className="cal-selected-label">
                {selected.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            )}
            <button
              className="cal-today-btn"
              onClick={() => {
                setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelected(null);
              }}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
