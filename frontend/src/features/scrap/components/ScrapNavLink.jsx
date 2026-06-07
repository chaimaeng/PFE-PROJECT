/**
 * ScrapNavLink.jsx
 * =================
 * A single nav item component to add to your existing sidebar or top nav.
 * Uses NavLink from React Router for active-state styling.
 */

import React from "react";
import { NavLink } from "react-router-dom";

export const ScrapNavLink = () => (
  <NavLink
    to="/scrap"
    className={({ isActive }) =>
      [
        "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
        isActive
          ? "bg-blue-50 text-blue-700"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-800",
      ].join(" ")
    }
  >
    {/* Inline SVG icon — no external icon dependency required */}
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h18M3 12h18M3 18h18" />
      <circle cx="7" cy="6" r="1" fill="currentColor" />
      <circle cx="7" cy="18" r="1" fill="currentColor" />
    </svg>
    Scrap KPI
  </NavLink>
);
