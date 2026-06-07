/**
 * Scrap KPI – React Query Hooks
 * ================================
 * All data-fetching hooks for the scrap dashboard.
 * Uses TanStack Query v5.
 */
import { useQuery } from "@tanstack/react-query";
import { scrapApi } from "../api/scrapApi";

// Query key factory — keeps all scrap cache keys in one place
export const scrapKeys = {
  all:             ["scrap"],
  filterOptions:   () => [...scrapKeys.all, "filter-options"],
  kpis:            (f) => [...scrapKeys.all, "kpis", f],
  trends:          (f) => [...scrapKeys.all, "trends", f],
  topDefects:      (f, s, l) => [...scrapKeys.all, "top-defects", f, s, l],
  pareto:          (f) => [...scrapKeys.all, "pareto", f],
  workcenters:     (f, l) => [...scrapKeys.all, "workcenters", f, l],
  operations:      (f, l) => [...scrapKeys.all, "operations", f, l],
  concentration:   (f, d) => [...scrapKeys.all, "concentration", f, d],
  improvement:     (f) => [...scrapKeys.all, "improvement", f],
  detail:          (f, p, ps, sc, sd) => [...scrapKeys.all, "detail", f, p, ps, sc, sd],
};

const STALE_5_MIN = 5 * 60 * 1000;

export function useScrapFilterOptions() {
  return useQuery({
    queryKey: scrapKeys.filterOptions(),
    queryFn: () => scrapApi.getFilterOptions(),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapKPIs(filters) {
  return useQuery({
    queryKey: scrapKeys.kpis(filters),
    queryFn: () => scrapApi.getKPIs(filters),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapTrends(filters) {
  return useQuery({
    queryKey: scrapKeys.trends(filters),
    queryFn: () => scrapApi.getTrends(filters),
    staleTime: STALE_5_MIN,
  });
}

export function useTopDefects(filters, sortBy = "cost", limit = 10) {
  return useQuery({
    queryKey: scrapKeys.topDefects(filters, sortBy, limit),
    queryFn: () => scrapApi.getTopDefects(filters, sortBy, limit),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapPareto(filters) {
  return useQuery({
    queryKey: scrapKeys.pareto(filters),
    queryFn: () => scrapApi.getPareto(filters),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapWorkcenters(filters, limit = 20) {
  return useQuery({
    queryKey: scrapKeys.workcenters(filters, limit),
    queryFn: () => scrapApi.getWorkcenters(filters, limit),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapOperations(filters, limit = 20) {
  return useQuery({
    queryKey: scrapKeys.operations(filters, limit),
    queryFn: () => scrapApi.getOperations(filters, limit),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapConcentration(filters, dimension) {
  return useQuery({
    queryKey: scrapKeys.concentration(filters, dimension),
    queryFn: () => scrapApi.getConcentration(filters, dimension),
    staleTime: STALE_5_MIN,
    enabled: !!dimension,
  });
}

export function useScrapImprovement(filters) {
  return useQuery({
    queryKey: scrapKeys.improvement(filters),
    queryFn: () => scrapApi.getImprovement(filters),
    staleTime: STALE_5_MIN,
  });
}

export function useScrapDetail(filters, page, pageSize, sortCol, sortDir) {
  return useQuery({
    queryKey: scrapKeys.detail(filters, page, pageSize, sortCol, sortDir),
    queryFn: () => scrapApi.getDetail(filters, page, pageSize, sortCol, sortDir),
    staleTime: STALE_5_MIN,
    placeholderData: (prev) => prev, // keep old data while fetching next page
  });
}
