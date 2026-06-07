import React from 'react';
import pursuitLogo from '../assets/pursuit.png';
import { KPI_CONFIG, KPI_KEYS } from '../utils/formatters';
import { DEPT_GROUPS, DEPT_COLORS } from '../utils/dataUtils';
import { KPI_ICONS, SECTION_ICONS } from '../utils/icons';
import { LayoutDashboard } from 'lucide-react';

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
        <p className="sidebar-section-label">
          {React.createElement(SECTION_ICONS.businessUnit)}
          Business Unit
        </p>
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
        <p className="sidebar-section-label">
          {React.createElement(SECTION_ICONS.kpi)}
          KPI Analysis
        </p>
        <nav className="dept-nav">
          <button
            id="kpi-btn-overview"
            className={`dept-btn ${selectedKpi === 'overview' ? 'dept-btn--active' : ''}`}
            onClick={() => setSelectedKpi('overview')}
          >
            <LayoutDashboard />
            Overview
          </button>
          {KPI_KEYS.map((key) => {
            const cfg = KPI_CONFIG[key];
            const Icon = KPI_ICONS[key];
            return (
              <button
                key={key}
                id={`kpi-btn-${key}`}
                className={`dept-btn ${selectedKpi === key ? 'dept-btn--active' : ''}`}
                onClick={() => setSelectedKpi(key)}
              >
                {Icon ? (
                  <Icon style={{ color: cfg.color }} />
                ) : (
                  <div className="kpi-btn-dot" style={{ backgroundColor: cfg.color }} />
                )}
                {cfg.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-label">
          {React.createElement(SECTION_ICONS.department)}
          Department
        </p>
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
          <p className="sidebar-section-label">
            {React.createElement(SECTION_ICONS.workCenter)}
            Select Work Centers
          </p>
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
        <div className="sidebar-status-card">
          <div className="orb-cluster" aria-hidden="true">
            <span className="orb orb-1"></span>
            <span className="orb orb-2"></span>
            <span className="orb orb-3"></span>
          </div>
          <div className="status-card-body">
            <div className="status-card-row">
              <span className={`status-pulse ${isLive ? 'status-pulse--on' : ''}`}></span>
              <span className="status-card-title">{isLive ? 'System Online' : 'Offline'}</span>
            </div>
            <p className="status-card-label">Last refreshed</p>
            <p className="status-card-time">{lastUpdated ?? '—'}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
