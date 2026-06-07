import React, { useState } from 'react';
import { useActionPlan } from '../hooks/useActionPlan';
import { DEPARTMENTS } from '../utils/dataUtils';
import LoginModal from './LoginModal';

const STATUS_OPTIONS = ['open', 'in-progress', 'done'];

const STATUS_LABELS = { open: '🔴 Open', 'in-progress': '🟡 In Progress', done: '🟢 Done' };

const EMPTY_FORM = { issue: '', action: '', responsible: '', deadline: '', status: 'open' };

function EditableCell({ value, onChange, type = 'text', placeholder }) {
  return (
    <input
      className="ap-cell-input"
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  );
}

function StatusSelect({ value, onChange }) {
  return (
    <select className={`ap-status-select ap-status--${value}`} value={value} onChange={(e) => onChange(e.target.value)}>
      {STATUS_OPTIONS.map((s) => (
        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
      ))}
    </select>
  );
}

export default function ActionPlanTable({ bu, dept, onDeptChange, showSelector, visibleDepts = DEPARTMENTS }) {
  const { items, loading, error, addItem, updateItem, deleteItem } = useActionPlan(bu, dept);
  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState({});
  const [newRow, setNewRow] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const triggerWithLogin = (action) => {
    setPendingAction(() => action);
    setLoginModalOpen(true);
  };

  const startEdit = (item) => {
    setEditId(item.id);
    setEditData({ ...item });
  };

  const cancelEdit = () => { setEditId(null); setEditData({}); };

  const saveEdit = async () => {
    setSaving(true);
    try { await updateItem(editId, editData); cancelEdit(); }
    catch (e) { alert('Save failed: ' + e.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this action?')) return;
    await deleteItem(id);
  };

  const startNewRow = () => setNewRow({ ...EMPTY_FORM });

  const saveNewRow = async () => {
    if (!newRow.issue.trim()) return alert('Issue is required');
    setSaving(true);
    try { await addItem(newRow); setNewRow(null); }
    catch (e) { alert('Add failed: ' + e.message); }
    finally { setSaving(false); }
  };

  const field = (key) => ({
    value: editData[key] ?? '',
    onChange: (v) => setEditData((p) => ({ ...p, [key]: v })),
  });

  return (
    <section className="action-plan-section">
      <div className="action-plan-header">
        <div className="ap-header-main">
          <div className="ap-title-area">
            <h2 className="action-plan-title">Action Plan</h2>
            <p className="action-plan-subtitle">{bu} · {dept}</p>
          </div>
          
          {showSelector && (
            <div className="ap-dept-selector">
              <label className="ap-selector-label">View Department:</label>
              <select 
                className="ap-selector-select" 
                value={dept} 
                onChange={(e) => onDeptChange(e.target.value)}
              >
                <option value="All Departments">All Departments</option>
                {visibleDepts.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          )}
        </div>
        <button 
          id="ap-add-btn" 
          className="btn btn--primary" 
          onClick={() => triggerWithLogin(startNewRow)} 
          disabled={!!newRow || dept === 'All Departments'}
          style={dept === 'All Departments' ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
          title={dept === 'All Departments' ? 'Select a specific department to add actions' : ''}
        >
          + Add Action
        </button>
      </div>

      {error && <div className="ap-error">⚠ Could not load action plans: {error}</div>}

      <div className="ap-table-wrapper">
        <table className="ap-table">
          <thead>
            <tr>
              <th>Issue</th>
              <th>Action</th>
              <th>Responsible</th>
              <th>Deadline</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="ap-loading">Loading…</td></tr>
            )}

            {!loading && items.length === 0 && !newRow && (
              <tr>
                <td colSpan={6} className="ap-empty">
                  No action items yet. Click <strong>+ Add Action</strong> to begin.
                </td>
              </tr>
            )}

            {items.map((item) =>
              editId === item.id ? (
                <tr key={item.id} className="ap-row ap-row--editing">
                  <td><EditableCell {...field('issue')} placeholder="Describe the issue" /></td>
                  <td><EditableCell {...field('action')} placeholder="Action to take" /></td>
                  <td><EditableCell {...field('responsible')} placeholder="Name" /></td>
                  <td><EditableCell {...field('deadline')} type="date" /></td>
                  <td><StatusSelect value={editData.status} onChange={(v) => setEditData((p) => ({ ...p, status: v }))} /></td>
                  <td className="ap-actions">
                    <button className="btn btn--sm btn--success" onClick={saveEdit} disabled={saving}>✓ Save</button>
                    <button className="btn btn--sm btn--ghost" onClick={cancelEdit}>✕</button>
                  </td>
                </tr>
              ) : (
                <tr key={item.id} className="ap-row">
                  <td className="ap-cell-issue">
                    {dept === 'All Departments' && item.currentDept && item.currentDept !== 'All Departments' 
                      ? <span style={{ color: 'var(--text-muted)', marginRight: '6px' }}>[{item.currentDept}]</span> 
                      : null}
                    {item.issue || '—'}
                  </td>
                  <td>{item.action || '—'}</td>
                  <td>{item.responsible || '—'}</td>
                  <td>{item.deadline || '—'}</td>
                  <td>
                    <span className={`ap-status-badge ap-status--${item.status}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                  </td>
                  <td className="ap-actions">
                    <button className="btn btn--sm btn--ghost" onClick={() => startEdit(item)}>✏ Edit</button>
                    <button className="btn btn--sm btn--danger" onClick={() => handleDelete(item.id)}>🗑</button>
                  </td>
                </tr>
              )
            )}

            {newRow && (
              <tr className="ap-row ap-row--new">
                <td><EditableCell value={newRow.issue} onChange={(v) => setNewRow((p) => ({ ...p, issue: v }))} placeholder="Describe the issue" /></td>
                <td><EditableCell value={newRow.action} onChange={(v) => setNewRow((p) => ({ ...p, action: v }))} placeholder="Action to take" /></td>
                <td><EditableCell value={newRow.responsible} onChange={(v) => setNewRow((p) => ({ ...p, responsible: v }))} placeholder="Name" /></td>
                <td><EditableCell value={newRow.deadline} onChange={(v) => setNewRow((p) => ({ ...p, deadline: v }))} type="date" /></td>
                <td><StatusSelect value={newRow.status} onChange={(v) => setNewRow((p) => ({ ...p, status: v }))} /></td>
                <td className="ap-actions">
                  <button className="btn btn--sm btn--success" onClick={saveNewRow} disabled={saving}>✓ Add</button>
                  <button className="btn btn--sm btn--ghost" onClick={() => setNewRow(null)}>✕</button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => { setLoginModalOpen(false); setPendingAction(null); }}
        onSuccess={() => { if (pendingAction) pendingAction(); }}
      />
    </section>
  );
}
