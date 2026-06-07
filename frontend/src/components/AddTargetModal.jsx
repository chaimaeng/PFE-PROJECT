import React, { useState, useRef } from 'react';

const DEPARTMENTS = [
  'Wax', 'Gate', 'INJECT', 'Rework', 
  'Shell', 'AUTOCL', 'BACKUP', 'MOLDPR', 'PRIME1', 'PRIMES', 
  'Foundry', 'AM', 'BURN', 'COC', 'VAC', 
  'Ceramic', 'Cut-Off', 'Post Foundry', 
  'AF', 'BLEND', 'DEBURC', 'FI', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY',
  'KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF',
  'AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FI-M', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN',
  'Machining'
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function AddTargetModal({ isOpen, onClose, onSubmit, initialBU }) {
  const [bu, setBu] = useState(initialBU || 'BU1');
  const [dept, setDept] = useState(DEPARTMENTS[0]);
  
  // Step 1: Month & Monthly Target
  const [month, setMonth] = useState('January');
  const [monthlyTarget, setMonthlyTarget] = useState('');
  
  // Step 2: Weeks Range
  const [startWeek, setStartWeek] = useState(1);
  const [endWeek, setEndWeek] = useState(4);
  
  const buildWeeklyTargets = (start, end, current = {}) => {
    const next = {};
    for (let i = start; i <= end; i++) {
      next[i] = current[i] ?? '';
    }
    return next;
  };

  // Step 3: Weekly Targets
  const [weeklyTargets, setWeeklyTargets] = useState(() => buildWeeklyTargets(startWeek, endWeek)); // { 4: '25', 5: '25', ... }
  
  const [error, setError] = useState('');
  const overlayRef = useRef(null);

  const handleStartWeekChange = (value) => {
    const nextStart = parseInt(value);
    setStartWeek(nextStart);
    setWeeklyTargets(prev => buildWeeklyTargets(nextStart, endWeek, prev));
    setError('');
  };

  const handleEndWeekChange = (value) => {
    const nextEnd = parseInt(value);
    setEndWeek(nextEnd);
    setWeeklyTargets(prev => buildWeeklyTargets(startWeek, nextEnd, prev));
    setError('');
  };

  function validate() {
    // 1. Range check
    if (endWeek < startWeek) {
      setError('End week must be greater than or equal to start week.');
      return false;
    }
    const weekCount = endWeek - startWeek + 1;
    if (weekCount !== 4) {
      setError(`Must select exactly 4 weeks (currently selected ${weekCount}).`);
      return false;
    }

    
    // 2. Monthly target check
    const mTarget = parseFloat(monthlyTarget);
    if (isNaN(mTarget) || mTarget <= 0) {
      setError('Please enter a valid monthly target.');
      return false;
    }

    // 3. Weekly targets check
    let sum = 0;
    const weekKeys = Object.keys(weeklyTargets);
    for (let wk of weekKeys) {
      const val = parseFloat(weeklyTargets[wk]);
      if (isNaN(val) || val < 0) {
        setError(`Please enter a valid target for Week ${wk}.`);
        return false;
      }
      sum += val;
    }

    if (Math.abs(sum - mTarget) > 0.01) {
      setError(`Sum of weekly targets (${sum}) must equal the monthly target (${mTarget}).`);
      return false;
    }

    return true;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    const finalWeekly = {};
    Object.entries(weeklyTargets).forEach(([wk, val]) => {
      finalWeekly[`W${wk}`] = parseFloat(val);
    });

    onSubmit(bu, dept, month, parseFloat(monthlyTarget), finalWeekly);
    onClose();
  }

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div>
              <h2 className="modal-title">Configure Targets</h2>
              <p className="modal-subtitle">Step-by-step target planning</p>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} noValidate>
          
          <div className="modal-fields-row" style={{ marginBottom: '16px' }}>
            <div className="modal-field">
              <label className="modal-label">Business Unit</label>
              <select className="modal-select" value={bu} onChange={e => setBu(e.target.value)}>
                <option value="BU1">BU1</option>
                <option value="BU2">BU2</option>
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Department</label>
              <select className="modal-select" value={dept} onChange={e => setDept(e.target.value)}>
                {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="section-divider">
            <span className="section-divider-title">Step 1 — Monthly Goal</span>
          </div>

          <div className="modal-fields-row" style={{ marginTop: '8px' }}>
            <div className="modal-field" style={{ flex: 1.5 }}>
              <label className="modal-label">Month</label>
              <select className="modal-select" value={month} onChange={e => setMonth(e.target.value)}>
                {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="modal-field" style={{ flex: 1 }}>
              <label className="modal-label">Monthly Target</label>
              <input 
                type="number" 
                className="modal-input" 
                value={monthlyTarget} 
                placeholder="e.g. 1000"
                onChange={e => setMonthlyTarget(e.target.value)}
              />
            </div>
          </div>

          <div className="section-divider" style={{ marginTop: '16px' }}>
            <span className="section-divider-title">Step 2 — Weeks Range (Exactly 4)</span>
          </div>

          <div className="modal-fields-row" style={{ marginTop: '8px' }}>
            <div className="modal-field">
              <label className="modal-label">From Week</label>
              <select className="modal-select" value={startWeek} onChange={e => handleStartWeekChange(e.target.value)}>
                {Array.from({ length: 52 }, (_, i) => <option key={i+1} value={i+1}>Week {i+1}</option>)}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">To Week</label>
              <select className="modal-select" value={endWeek} onChange={e => handleEndWeekChange(e.target.value)}>
                {Array.from({ length: 52 }, (_, i) => <option key={i+1} value={i+1}>Week {i+1}</option>)}
              </select>
            </div>
          </div>
          {(endWeek - startWeek + 1 !== 4) && (
            <span className="modal-field-hint" style={{ color: '#fb7185' }}>
              Current selection: {endWeek - startWeek + 1} weeks. Must be exactly 4.
            </span>
          )}

          <div className="section-divider" style={{ marginTop: '16px' }}>
            <span className="section-divider-title">Step 3 — Weekly Targets Breakdown</span>
          </div>

          <div className="weekly-inputs-grid" style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(2, 1fr)', 
            gap: '12px',
            marginTop: '8px' 
          }}>
            {Object.keys(weeklyTargets).map(wk => (
              <div key={wk} className="modal-field">
                <label className="modal-label">Week {wk} Target</label>
                <input 
                  type="number" 
                  className="modal-input" 
                  value={weeklyTargets[wk]}
                  placeholder="Value"
                  onChange={e => {
                    const val = e.target.value;
                    setWeeklyTargets(prev => ({ ...prev, [wk]: val }));
                    setError('');
                  }}
                />
              </div>
            ))}
          </div>

          {error && <div className="modal-error" style={{ marginTop: '12px' }}>{error}</div>}

          <div className="modal-footer" style={{ marginTop: '24px' }}>
            <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn--primary">Save Targets</button>
          </div>
        </form>
      </div>
    </div>
  );
}
