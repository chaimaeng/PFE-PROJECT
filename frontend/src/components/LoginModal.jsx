import React, { useState } from 'react';

export default function LoginModal({ isOpen, onClose, onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const handleSubmit = (e) => {
    e.preventDefault();
    if (username === 'Pursuit' && password === 'Production') {
      onSuccess();
      onClose();
    } else {
      setError('Invalid username or password');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div>
              <h2 className="modal-title">Authorized Access Only</h2>
              <p className="modal-subtitle">Please enter your credentials to proceed</p>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <div className="modal-field">
            <label className="modal-label">Username</label>
            <input
              autoFocus
              className="modal-input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              style={{ fontSize: '14px', padding: '10px 14px', letterSpacing: 'normal' }}
              required
            />
          </div>
          <div className="modal-field">
            <label className="modal-label">Password</label>
            <input
              className="modal-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              style={{ fontSize: '14px', padding: '10px 14px', letterSpacing: 'normal' }}
              required
            />
          </div>
          {error && <p className="modal-error" style={{ marginBottom: '16px' }}>{error}</p>}
          
          <div className="modal-footer" style={{ marginTop: '12px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn--ghost btn--sm" style={{ borderColor: 'var(--accent)', color: 'var(--accent-bright)' }}>Login</button>
          </div>
        </form>
      </div>
    </div>
  );
}
