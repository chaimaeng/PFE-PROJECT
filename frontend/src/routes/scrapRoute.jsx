/* eslint-disable react-refresh/only-export-components */
/**
 * scrapRoute.jsx
 * ===============
 * Drop this file into your existing routes folder.
 * Add ONE line to your existing router config — nothing else changes.
 */

import React, { Suspense, lazy } from "react";
import { Route } from "react-router-dom";

// Lazy-load so the scrap bundle is never loaded until the user navigates to it.
// This ensures zero impact on initial load time of other KPI pages.
const ScrapDashboard = lazy(
  () => import("../features/scrap/components/ScrapDashboard")
);

const ScrapFallback = () => (
  <div className="flex items-center justify-center min-h-screen bg-slate-50">
    <div className="text-slate-400 text-sm animate-pulse">Loading Scrap KPI…</div>
  </div>
);

// JSX element — use inside <Routes>
export const scrapRoute = (
  <Route
    path="/scrap"
    element={
      <Suspense fallback={<ScrapFallback />}>
        <ScrapDashboard />
      </Suspense>
    }
  />
);

// Object form — use inside createBrowserRouter([...])
export const scrapRouteObject = {
  path: "/scrap",
  element: (
    <Suspense fallback={<ScrapFallback />}>
      <ScrapDashboard />
    </Suspense>
  ),
};
