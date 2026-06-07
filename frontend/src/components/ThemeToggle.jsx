import React from 'react';

export default function ThemeToggle({ theme, toggleTheme }) {
  return (
    <button
      onClick={toggleTheme}
      className="theme-toggle"
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      <div className="theme-toggle-track">
        <div className={`theme-toggle-thumb theme-toggle-thumb--${theme}`}>
          {theme === 'dark' ? (
            <span className="theme-toggle-icon">🌙</span>
          ) : (
            <span className="theme-toggle-icon">☀️</span>
          )}
        </div>
      </div>
    </button>
  );
}
