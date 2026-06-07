/**
 * icons.jsx — Centralized icon mapping (lucide-react).
 * Pure presentation layer: maps KPI keys & sidebar sections to icon components.
 */
import {
  Zap,
  Wrench,
  Truck,
  Recycle,
  UserX,
  BarChart3,
  Building2,
  Activity,
  Layers,
  SlidersHorizontal,
} from 'lucide-react';

// One icon per KPI — keeps the sidebar & cards instantly readable.
export const KPI_ICONS = {
  laborHours: Zap,
  bt: Wrench,
  delivery: Truck,
  scrap: Recycle,
  absenteeism: UserX,
  btFrequency: BarChart3,
};

// Icons for the sidebar section headers.
export const SECTION_ICONS = {
  businessUnit: Building2,
  kpi: Activity,
  department: Layers,
  workCenter: SlidersHorizontal,
};

// Vibrant accent palette — cards cycle through these so each tile gets its own color.
export const CARD_PALETTE = [
  '#6366F1', // indigo
  '#F97316', // orange
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#EC4899', // pink
  '#A855F7', // purple
  '#3B82F6', // blue
  '#F59E0B', // amber
  '#14B8A6', // teal
  '#EF4444', // red
];
