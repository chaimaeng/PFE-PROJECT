import React from 'react';
import pursuitLogo from '../assets/pursuit.png';
import { KPI_CONFIG, KPI_KEYS } from '../utils/formatters';
import { DEPT_GROUPS, DEPT_COLORS } from '../utils/dataUtils';

export default function Sidebar({ 
  selectedBU, setSelectedBU, 
  selectedKpi, setSelectedKpi, 
  selectedDeptGroup, setSelectedDeptGroup,
  selectedWorkCenter, setSelectedWorkCenter,
  lastUpdated, isLive 
}) {
  let workCenters = DEPT_GROUPS[selectedDeptGroup] || [];
  
  // Per requirement: Hide Ceramic for BU1
  if (selectedBU === 'BU1') {
    workCenters = workCenters.filter(wc => wc !== 'Ceramic');
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <img src={pursuitLogo} alt="Company Logo" className="sidebar-logo-img" />
          <div className="live-badge">
            <span className={`live-dot ${isLive ? 'live-dot--active' : ''}`}></span>
            <span>{isLive ? 'Live' : 'Offline'}</span>
          </div>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-label">Business Unit</p>
        <div className="bu-toggle">
          {['BU1', 'BU2', 'Total'].map((bu) => (
            <button
              key={bu}
              id={`bu-btn-${bu}`}
              className={`bu-btn ${selectedBU === bu ? 'bu-btn--active' : ''}`}
              onClick={() => setSelectedBU(bu)}
            >
              {bu}
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-label">KPI Analysis</p>
        <nav className="dept-nav">
          {KPI_KEYS.map((key) => {
            const cfg = KPI_CONFIG[key];
            return (
              <button
                key={key}
                id={`kpi-btn-${key}`}
                className={`dept-btn ${selectedKpi === key ? 'dept-btn--active' : ''}`}
                onClick={() => setSelectedKpi(key)}
              >
                <div className="kpi-btn-dot" style={{ backgroundColor: cfg.color }} />
                {cfg.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-label">Department</p>
        <div className="dept-group-list">
          {['Casting 1', 'Casting 2', 'Machining'].map((group) => (
            <button
              key={group}
              id={`dept-group-btn-${group.replace(/\s+/g, '-').toLowerCase()}`}
              className={`dept-group-btn ${selectedDeptGroup === group ? 'dept-group-btn--active' : ''}`}
                data-group={group}
                onClick={() => {
                  setSelectedDeptGroup(group);
                }}
              >
              <span className="dept-group-indicator"></span>
              {group}
            </button>
          ))}
        </div>
      </div>

      {selectedKpi !== 'bt' && (selectedDeptGroup === 'Casting 1' || selectedDeptGroup === 'Casting 2' || selectedDeptGroup === 'Machining') && (
        <div className="sidebar-section">
          <p className="sidebar-section-label">Select Work Centers</p>
          <div className="dept-group-list">
            {workCenters.map((wc) => (
              <button
                key={wc}
                id={`wc-btn-${wc.replace(/\s+/g, '-').toLowerCase()}`}
                className={`dept-group-btn ${selectedWorkCenter === wc ? 'dept-group-btn--active' : ''}`}
                onClick={() => setSelectedWorkCenter(selectedWorkCenter === wc ? 'All' : wc)}
              >
                <span className="dept-group-indicator"></span>
                {wc}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sidebar-footer">
        <p className="sidebar-footer-label">Last refreshed</p>
        <p className="sidebar-footer-time">{lastUpdated ?? '—'}</p>
      </div>
    </aside>
  );
}
