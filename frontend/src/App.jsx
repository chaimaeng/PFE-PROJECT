import React, { useState } from 'react';
import { useKpiData, useKpiMeta } from './hooks/useKpiData';
import { formatLastUpdated, KPI_CONFIG, KPI_KEYS } from './utils/formatters';
import { transformToSingleDeptData, DEPARTMENTS, getVisibleDepts, DEPT_GROUPS, getBtDistribution, getBtBreakdown, getBtEmployees, getBtEmployeeCount } from './utils/dataUtils';
import Sidebar from './components/Sidebar';
import KpiCard from './components/KpiCard';
import KpiChart from './components/KpiChart';
import KpiDonut from './components/KpiDonut';
import OverviewPage from './components/OverviewPage';
import ActionPlanTable from './components/ActionPlanTable';
import ViewToggle from './components/ViewToggle';
import ThemeToggle from './components/ThemeToggle';
import AddTargetModal from './components/AddTargetModal';
import LoginModal from './components/LoginModal';
import FullscreenToggle from './components/FullscreenToggle';
import RefreshButton from './components/RefreshButton';
import { DashboardSkeleton } from './components/LoadingSkeletons';
import { getApiBaseUrl } from './utils/api';
import { KPI_ICONS } from './utils/icons';
import DatePopover from './components/DatePopover';
import { Plus, AlertTriangle, Clock, PlaneTakeoff } from 'lucide-react';

function DashboardContent({ 
  bu, kpiKey, view, actionPlanTable, laborTargets, selectedDeptGroup, 
  visibleDepts, selectedWorkCenter,
  selectedBtDesc, setSelectedBtDesc,
  selectedBtSubDept, setSelectedBtSubDept,
  selectedBtEmployee, setSelectedBtEmployee 
}) {
  const { data: kpiRes, isLoading, isError } = useKpiData(bu);

  if (isLoading) return <DashboardSkeleton />;
  if (isError) return (
    <div className="error-state">
      <span className="error-icon"><AlertTriangle size={36} strokeWidth={1.8} /></span>
      <p>Unable to load data. Is the backend running?</p>
      <p className="error-hint">Start it with: <code>npm run dev</code> inside <code>/backend</code></p>
    </div>
  );

  const rawBuData = kpiRes?.data ?? {};

  return (
    <>
      <div className="section-head">
        Department Overview
        <span className="section-head-count">{visibleDepts.length}</span>
      </div>
      <div className="kpi-cards-grid">
        {visibleDepts.map((dept, i) => (
          <KpiCard
            key={dept}
            dept={dept}
            index={i}
            kpiKey={kpiKey}
            allData={rawBuData}
            view={view}
            laborTargets={laborTargets[bu]?.[dept]}
          />
        ))}
        {!['scrap', 'absenteeism'].includes(kpiKey) && (
          <KpiDonut depts={visibleDepts} allData={rawBuData} kpiKey={kpiKey} view={view} />
        )}
      </div>

      {!['scrap', 'absenteeism'].includes(kpiKey) && (
        <>
          <div className="section-head">Performance Trends</div>
          <div className="charts-grid charts-grid--main">
            {visibleDepts.map((dept) => (
              <KpiChart
                key={dept}
                kpiKey={kpiKey}
                data={transformToSingleDeptData(rawBuData, dept, kpiKey, view)}
                view={view}
                titleOverride={dept}
                laborTarget={kpiKey === 'laborHours' ? laborTargets[bu]?.[dept] : undefined}
              />
            ))}
          </div>
        </>
      )}

      {/* Drill Down Section - Only for Dept Groups Casting 1, 2, Machining */}
      {['Casting 1', 'Casting 2', 'Machining'].includes(selectedDeptGroup) && !['scrap', 'absenteeism'].includes(kpiKey) && (
        <div className="drill-down-section">
          {/* Histogram ONLY in BT view AND ONLY at Department level (All) */}
          {kpiKey === 'bt' && selectedWorkCenter === 'All' && (
            <div className="bt-drill-down-wrapper">
              <KpiChart
                kpiKey="btFrequency"
                data={getBtDistribution(rawBuData, selectedDeptGroup, bu)}
                view={view}
                titleOverride="BT Drill Down"
                onBarClick={(desc) => {
                  setSelectedBtDesc(prev => prev === desc ? null : desc);
                  setSelectedBtSubDept(null);
                  setSelectedBtEmployee(null);
                }}
              />

              {selectedBtDesc && (() => {
                const breakdownItems = getBtBreakdown(rawBuData, selectedDeptGroup, selectedBtDesc, bu);
                const totalCount = breakdownItems.reduce((sum, item) => sum + item.count, 0);
                
                if (selectedBtSubDept) {
                  const employees = getBtEmployees(rawBuData, selectedBtSubDept, selectedBtDesc);
                  return (
                    <div className="bt-breakdown-container">
                      <div className="bt-breakdown-header">
                        <button className="btn-back-minimal" onClick={() => setSelectedBtSubDept(null)}>← Back</button>
                        <h3 className="bt-breakdown-title">
                          {selectedBtSubDept} · <span className="bt-highlight">{selectedBtDesc}</span>
                        </h3>
                        <button className="btn-close-minimal" onClick={() => { setSelectedBtDesc(null); setSelectedBtSubDept(null); setSelectedBtEmployee(null); }}>✕</button>
                      </div>
                      <div className="bt-employee-list">
                        <div className="bt-employee-detail-box">
                          {selectedBtEmployee ? (
                            <div className="bt-detail-card">
                              <div className="bt-detail-name">{selectedBtEmployee}</div>
                              <div className="bt-detail-desc">{selectedBtDesc}</div>
                              <div className="bt-detail-stats">
                                Declarations: <strong>{getBtEmployeeCount(rawBuData, selectedBtSubDept, selectedBtDesc, selectedBtEmployee)}</strong>
                              </div>
                            </div>
                          ) : (
                            <p className="bt-detail-placeholder">Select an employee to see details</p>
                          )}
                        </div>

                        <p className="employee-list-label">Employees involved ({employees.length}):</p>
                        {employees.length > 0 ? (
                          <div className="employee-grid">
                            {employees.map((emp, idx) => (
                              <div 
                                key={idx} 
                                className={`employee-tag ${selectedBtEmployee === emp ? 'employee-tag--active' : ''}`}
                                onClick={() => setSelectedBtEmployee(emp)}
                              >
                                {emp}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="no-data-msg">No employee records found.</p>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="bt-breakdown-container">
                    <div className="bt-breakdown-header">
                      <h3 className="bt-breakdown-title">
                        BT Description: <span className="bt-highlight">{selectedBtDesc}</span>
                      </h3>
                      <button className="btn-close-minimal" onClick={() => { setSelectedBtDesc(null); setSelectedBtEmployee(null); }}>✕</button>
                    </div>
                    <table className="bt-breakdown-table">
                      <thead>
                        <tr>
                          <th>Sub-Department</th>
                          <th>Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {breakdownItems.map((item, idx) => (
                          <tr 
                            key={idx} 
                            className={item.count > 0 ? 'bt-clickable-row' : ''}
                            onClick={() => item.count > 0 && setSelectedBtSubDept(item.subArea)}
                          >
                            <td>
                              <div className="bt-row-content">
                                <span>{item.subArea}</span>
                                {item.count > 0 && <span className="bt-row-arrow">→</span>}
                              </div>
                            </td>
                            <td className="bt-count-cell">{item.count}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bt-table-footer">
                          <td><strong>Total</strong></td>
                          <td className="bt-count-cell"><strong>{totalCount}</strong></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}
          
          {/* Action Plan always in these groups, even when drilled into a Work Center */}
          {actionPlanTable}
        </div>
      )}
    </>
  );
}

export default function App() {
  const [selectedBU, setSelectedBU] = useState('BU1');
  const [selectedKpi, setSelectedKpi] = useState('overview');
  const [selectedDeptForAction, setSelectedDeptForAction] = useState('Wax');
  const [selectedDeptGroup, setSelectedDeptGroup] = useState('Casting 1');
  const [selectedWorkCenter, setSelectedWorkCenter] = useState('All');
  const [selectedBtDesc, setSelectedBtDesc] = useState(null);
  const [selectedBtSubDept, setSelectedBtSubDept] = useState(null);
  const [selectedBtEmployee, setSelectedBtEmployee] = useState(null);
  const [view, setView] = useState('weekly');

  // Earned Hours targets: { [bu]: { [dept]: { [weekKey]: hoursPerWeek } } }
  const [laborTargets, setLaborTargets] = useState(() => {
    try {
      const saved = localStorage.getItem('laborTargets_v4');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const triggerWithLogin = (action) => {
    setPendingAction(() => action);
    setLoginModalOpen(true);
  };

  const handleBuChange = (bu) => {
    setSelectedBU(bu);
  };

  const resetBtDrilldown = () => {
    setSelectedBtDesc(null);
    setSelectedBtSubDept(null);
    setSelectedBtEmployee(null);
  };

  const handleDeptGroupChange = (group) => {
    setSelectedDeptGroup(group);
    setSelectedWorkCenter('All');
    resetBtDrilldown();
  };

  const handleWorkCenterChange = (wc) => {
    setSelectedWorkCenter(wc);
    resetBtDrilldown();
  };

  const handleKpiChange = (kpi) => {
    setSelectedKpi(kpi);
    if (kpi === 'bt') {
      setSelectedWorkCenter('All');
      resetBtDrilldown();
    }
    if (kpi === 'delivery' && view === 'monthly') {
      setView('weekly');
    }
  };

  function handleSetTarget(bu, dept, month, monthlyTarget, weeklyTargets) {
    setLaborTargets(prev => {
      const updated = {
        ...prev,
        [bu]: {
          ...(prev[bu] || {}),
          [dept]: { 
            ...(prev[bu]?.[dept] || {}),
            monthly: { ...(prev[bu]?.[dept]?.monthly || {}), [month]: monthlyTarget },
            weekly: { ...(prev[bu]?.[dept]?.weekly || {}), ...weeklyTargets }
          },
        }
      };
      try { localStorage.setItem('laborTargets_v4', JSON.stringify(updated)); } catch (err) {
        console.warn('Failed to save labor targets', err);
      }
      return updated;
    });
  }

  const { data: metaRes } = useKpiMeta();
  const lastUpdated = formatLastUpdated(metaRes?.lastUpdated);

  const allVisibleDepts = getVisibleDepts(selectedKpi).filter(d => DEPT_GROUPS[selectedDeptGroup]?.includes(d));
  let visibleDepts = selectedWorkCenter === 'All' ? allVisibleDepts : allVisibleDepts.filter(d => d === selectedWorkCenter);

  // Per requirement: If Wax is selected as a Work Center, show its 3 sub-histograms instead
  if (selectedWorkCenter === 'Wax') {
    visibleDepts = ['Gate', 'INJECT', 'Rework'];
  }

  // Per requirement: If Shell is selected as a Work Center, show its 5 sub-histograms instead
  if (selectedWorkCenter === 'Shell') {
    visibleDepts = ['AUTOCL', 'BACKUP', 'MOLDPR', 'PRIME1', 'PRIMES'];
  }

  // Per requirement: If Foundry is selected as a Work Center, show its sub-histograms based on BU
  if (selectedWorkCenter === 'Foundry') {
    if (selectedBU === 'BU1') {
      visibleDepts = ['AM', 'BURN', 'COC', 'VAC'];
    } else {
      visibleDepts = ['BURN', 'COC', 'VAC'];
    }
  }
  
  // Per requirement: If Post Foundry is selected as a Work Center, show its sub-histograms based on BU
  if (selectedWorkCenter === 'Post Foundry') {
    const common = ['BLEND', 'DEBURC', 'FI', 'FI-M', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY'];
    if (selectedBU === 'BU1') {
      visibleDepts = ['AF', ...common];
    } else {
      visibleDepts = common;
    }
  }

  // Per requirement: If Cut-Off is selected as a Work Center, show its sub-histograms based on BU
  if (selectedWorkCenter === 'Cut-Off') {
    const common = ['KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF'];
    if (selectedBU === 'BU1') {
      visibleDepts = ['CUTOFF', 'GG', 'GRITSI', 'KNOCK', 'KOLENE'];
    } else {
      visibleDepts = common;
    }
  }

  // Per requirement: If Machining is selected as a Work Center, show its sub-histograms based on BU
  if (selectedWorkCenter === 'Machining') {
    if (selectedBU === 'BU1') {
      visibleDepts = ['AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN'];
    } else {
      visibleDepts = ['MILL', 'TURN', 'DEBURR', 'FV-MAC'];
    }
  }

  // Per requirement: Do not display Ceramic for BU1
  if (selectedBU === 'BU1') {
    visibleDepts = visibleDepts.filter(d => d !== 'Ceramic');
  }

  const actionDept = (() => {
    if (visibleDepts.length === 0) return selectedDeptForAction;
    if (selectedKpi === 'delivery' && selectedDeptForAction === 'Shell') {
      return 'Wax';
    }
    if (!visibleDepts.includes(selectedDeptForAction)) {
      return visibleDepts[0];
    }
    return selectedDeptForAction;
  })();

  // Live clock for the top bar
  const [now, setNow] = useState(() => new Date());
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Detect if socket is connected via backend health
  const [isLive, setIsLive] = useState(false);
  const apiBase = getApiBaseUrl();
  React.useEffect(() => {
    fetch(`${apiBase}/api/health`)
      .then((r) => r.ok && setIsLive(true))
      .catch(() => setIsLive(false));
    const interval = setInterval(() => {
      fetch(`${apiBase}/api/health`)
        .then((r) => r.ok && setIsLive(true))
        .catch(() => setIsLive(false));
    }, 15_000);
    return () => clearInterval(interval);
  }, [apiBase]);

  return (
    <div className="app-layout">
        <div className="aero-layer" aria-hidden="true">
          {/* dashed flight path + airport radar */}
          <svg className="aero-path" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" fill="none">
            <path className="aero-arc" d="M -40 720 C 360 660 700 470 1010 330 S 1360 170 1520 110" />
            <g className="aero-radar">
              <circle cx="430" cy="600" r="36" />
              <circle cx="430" cy="600" r="70" />
              <circle cx="430" cy="600" r="104" />
              <line x1="326" y1="600" x2="534" y2="600" />
              <line x1="430" y1="496" x2="430" y2="704" />
            </g>
          </svg>

          {/* second jet, riding the flight path */}
          <PlaneTakeoff strokeWidth={1.6} className="aero-plane-mini" />

          {/* hero jet + contrails */}
          <div className="aero-hero">
            <span className="aero-trail aero-trail-1" />
            <span className="aero-trail aero-trail-2" />
            <span className="aero-trail aero-trail-3" />
            <PlaneTakeoff strokeWidth={1.1} className="aero-plane" />
          </div>
        </div>
        <Sidebar
          selectedBU={selectedBU}
          setSelectedBU={handleBuChange}
          selectedKpi={selectedKpi}
          setSelectedKpi={handleKpiChange}
          selectedDeptGroup={selectedDeptGroup}
          setSelectedDeptGroup={handleDeptGroupChange}
          selectedWorkCenter={selectedWorkCenter}
          setSelectedWorkCenter={handleWorkCenterChange}
          lastUpdated={lastUpdated}
          isLive={isLive}
        />

      <main className="main-content">
        <header className="app-header">
          <div className="app-header-info">
            <h2 className="app-header-title">
              <span className="app-header-mark"><PlaneTakeoff /></span>
              Production Intelligence Hub
            </h2>
            <DatePopover today={now} />
          </div>
          <div className="app-header-clock">
            <Clock />
            <span>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </div>
        </header>

        {selectedKpi === 'overview' ? (
          <OverviewPage bu={selectedBU} onSelectKpi={handleKpiChange} />
        ) : (
        <>
        <header className="page-header">
          <div className="page-header-left">
            <h1 className="page-title">
              {KPI_ICONS[selectedKpi] && (
                <span
                  className="page-title-icon"
                  style={{ '--kpi-color': KPI_CONFIG[selectedKpi]?.color }}
                >
                  {React.createElement(KPI_ICONS[selectedKpi], { size: 22, strokeWidth: 2.2 })}
                </span>
              )}
              {KPI_CONFIG[selectedKpi]?.label}
              <span className="page-title-bu">{selectedBU}</span>
            </h1>
            <p className="page-subtitle">KPI's Overview</p>
          </div>
          <div className="header-actions">
            <RefreshButton />
            <ViewToggle view={view} setView={setView} kpiKey={selectedKpi} />
            {selectedKpi === 'laborHours' && (
              <button
                id="add-target-btn"
                className="btn btn--add-target"
                onClick={() => triggerWithLogin(() => setTargetModalOpen(true))}
                title="Set a weekly Earned Hours target per department"
              >
                <Plus size={16} strokeWidth={2.5} />
                Add Target
              </button>
            )}
            <FullscreenToggle />
          </div>
        </header>

        <DashboardContent
          bu={selectedBU}
          kpiKey={selectedKpi}
          view={view}
          laborTargets={laborTargets}
          selectedDeptGroup={selectedDeptGroup}
          visibleDepts={visibleDepts}
          selectedWorkCenter={selectedWorkCenter}
          selectedBtDesc={selectedBtDesc}
          setSelectedBtDesc={setSelectedBtDesc}
          selectedBtSubDept={selectedBtSubDept}
          setSelectedBtSubDept={setSelectedBtSubDept}
          selectedBtEmployee={selectedBtEmployee}
          setSelectedBtEmployee={setSelectedBtEmployee}
          actionPlanTable={
            <ActionPlanTable
              bu={selectedBU}
              dept={actionDept}
              onDeptChange={setSelectedDeptForAction}
              showSelector={selectedKpi !== 'bt'}
              visibleDepts={visibleDepts}
            />
          }
        />
        </>
        )}
      </main>

      <AddTargetModal
        key={`${selectedBU}-${targetModalOpen ? 'open' : 'closed'}`}
        isOpen={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        onSubmit={handleSetTarget}
        initialBU={selectedBU}
      />

      <LoginModal
        key={loginModalOpen ? 'open' : 'closed'}
        isOpen={loginModalOpen}
        onClose={() => { setLoginModalOpen(false); setPendingAction(null); }}
        onSuccess={() => { if (pendingAction) pendingAction(); }}
      />
    </div>
  );
}
