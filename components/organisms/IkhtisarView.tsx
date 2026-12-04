'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { PillarId } from '@/types/dashboard';
import { PendidikanDetailView } from './PendidikanDetailView';
import { KesehatanDetailView } from './KesehatanDetailView';
import { BencanaDetailView } from './BencanaDetailView';
import { KemiskinanDetailView } from './KemiskinanDetailView';
import { DynamicPillarDetailView } from './DynamicPillarDetailView';
import {
  GraduationCap,
  HeartPulse,
  ShieldAlert,
  TrendingDown,
  Layers,
  ChevronDown,
  Calendar,
} from 'lucide-react';
import { ExecutivePdfButton } from '@/components/molecules/ExecutivePdfButton';
import { AVAILABLE_YEARS, PeriodYear } from '@/data/pillarAgregatData';

interface IkhtisarViewProps {
  initialPillar?: PillarId;
  onBackToLanding: () => void;
  onSwitchToProfilWilayah: () => void;
  onPillarChange?: (pillarId: PillarId) => void;
}

interface PillarTabItem {
  id: PillarId;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  activeBg: string;
  inactiveIconColor: string;
  brandColor: string;
}

interface ApiPillarRecord {
  id: string;
  name: string;
  description?: string;
  order?: number;
}

const BUILTIN_PILLAR_STYLES: Record<string, Omit<PillarTabItem, 'id' | 'label' | 'description'>> = {
  pendidikan: {
    icon: GraduationCap,
    activeBg: 'bg-blue-600 text-white shadow-sm',
    inactiveIconColor: 'text-blue-600',
    brandColor: '#2563eb',
  },
  kesehatan: {
    icon: HeartPulse,
    activeBg: 'bg-emerald-600 text-white shadow-sm',
    inactiveIconColor: 'text-emerald-600',
    brandColor: '#059669',
  },
  bencana: {
    icon: ShieldAlert,
    activeBg: 'bg-pillar-bencana text-white shadow-sm',
    inactiveIconColor: 'text-pillar-bencana',
    brandColor: '#7a4b27',
  },
  kemiskinan: {
    icon: TrendingDown,
    activeBg: 'bg-rose-600 text-white shadow-sm',
    inactiveIconColor: 'text-rose-600',
    brandColor: '#e11d48',
  },
};

const DEFAULT_CUSTOM_STYLE: Omit<PillarTabItem, 'id' | 'label' | 'description'> = {
  icon: Layers,
  activeBg: 'bg-indigo-600 text-white shadow-sm',
  inactiveIconColor: 'text-indigo-600',
  brandColor: '#4f46e5',
};

const FALLBACK_PILLAR_TABS: PillarTabItem[] = [
  { id: 'pendidikan', label: 'Pendidikan', ...BUILTIN_PILLAR_STYLES.pendidikan },
  { id: 'kesehatan', label: 'Kesehatan', ...BUILTIN_PILLAR_STYLES.kesehatan },
  { id: 'bencana', label: 'Kebencanaan', ...BUILTIN_PILLAR_STYLES.bencana },
  { id: 'kemiskinan', label: 'Penurunan Kemiskinan', ...BUILTIN_PILLAR_STYLES.kemiskinan },
];

export const IkhtisarView: React.FC<IkhtisarViewProps> = ({
  initialPillar = 'pendidikan',
  onBackToLanding,
  onPillarChange,
}) => {
  const [apiPillars, setApiPillars] = useState<ApiPillarRecord[] | null>(null);
  const [activePillar, setActivePillar] = useState<PillarId>(initialPillar);
  const [selectedCategory, setSelectedCategory] = useState<string>('PKPN');
  const [selectedYear, setSelectedYear] = useState<PeriodYear>(2026);
  const [isDetailActive, setIsDetailActive] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadPillars = async () => {
      try {
        const res = await fetch(`/api/pillars?_t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (active && Array.isArray(json.data) && json.data.length > 0) {
            setApiPillars(json.data);
          }
        }
      } catch {
        // Keep fallback pillar list on network failure
      }
    };
    loadPillars();
    return () => {
      active = false;
    };
  }, []);

  const pillarTabs: PillarTabItem[] = useMemo(() => {
    if (!apiPillars || apiPillars.length === 0) return FALLBACK_PILLAR_TABS;
    return apiPillars.map((p) => {
      const style = BUILTIN_PILLAR_STYLES[p.id] || DEFAULT_CUSTOM_STYLE;
      return {
        id: p.id,
        label: p.name,
        description: p.description,
        ...style,
      };
    });
  }, [apiPillars]);

  // Ensure active pillar always points to an existing pillar tab
  useEffect(() => {
    if (pillarTabs.length > 0 && !pillarTabs.some((t) => t.id === activePillar)) {
      setActivePillar(pillarTabs[0].id);
    }
  }, [pillarTabs, activePillar]);

  const activePillarTab = pillarTabs.find((t) => t.id === activePillar) || pillarTabs[0];

  const handleTabChange = (pillarId: PillarId) => {
    setActivePillar(pillarId);
    setIsDetailActive(false);
    onPillarChange?.(pillarId);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIndex = (index + 1) % pillarTabs.length;
      handleTabChange(pillarTabs[nextIndex].id);
      const nextTabEl = document.getElementById(`tab-${pillarTabs[nextIndex].id}`);
      nextTabEl?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIndex = (index - 1 + pillarTabs.length) % pillarTabs.length;
      handleTabChange(pillarTabs[prevIndex].id);
      const prevTabEl = document.getElementById(`tab-${pillarTabs[prevIndex].id}`);
      prevTabEl?.focus();
    }
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-150">
      {!isDetailActive && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-tight">
                  Ikhtisar {pillarTabs.length} Pilar Prioritas PMK
                </h2>
                <p className="text-sm text-slate-500 font-normal">
                  Pemantauan kinerja target dan realisasi
                </p>
              </div>
            </div>

            <div className="self-end sm:self-auto shrink-0">
              <ExecutivePdfButton
                currentPillar={activePillar}
                currentPillarLabel={activePillarTab?.label}
                totalPillars={pillarTabs.length}
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <nav
              role="tablist"
              aria-label="Pilih Tab Pilar"
              className="flex items-center gap-2.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden max-w-full"
            >
              {pillarTabs.map((tab, index) => {
                const isActive = activePillar === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    tabIndex={isActive ? 0 : -1}
                    aria-selected={isActive}
                    aria-controls={`panel-${tab.id}`}
                    onClick={() => handleTabChange(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    style={
                      isActive
                        ? { backgroundColor: tab.brandColor, color: '#ffffff', borderColor: tab.brandColor }
                        : undefined
                    }
                    className={`min-h-[44px] h-[44px] inline-flex items-center gap-2.5 px-4.5 sm:px-5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 focus-visible:outline-hidden ${
                      isActive
                        ? `${tab.activeBg} font-bold shadow-2xs`
                        : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 border border-slate-200/90 shadow-2xs'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive ? 'text-white' : tab.inactiveIconColor
                      }`}
                      style={!isActive ? { color: tab.brandColor } : { color: '#ffffff' }}
                    />
                    <span
                      className={isActive ? 'text-white' : 'text-slate-800'}
                      style={isActive ? { color: '#ffffff' } : undefined}
                    >
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Filter Tahun di sisi kanan ujung (space-between dengan pilihan pilar) */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <label
                htmlFor="ikhtisar-filter-tahun"
                className="text-xs font-semibold text-slate-500 whitespace-nowrap"
              >
                Tahun:
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 shrink-0" />
                <select
                  id="ikhtisar-filter-tahun"
                  aria-label="Filter Tahun Indikator"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value) as PeriodYear)}
                  className="h-[44px] appearance-none pl-9 pr-9 bg-slate-50 hover:bg-white text-slate-800 border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        id={`panel-${activePillar}`}
        role="tabpanel"
        aria-labelledby={`tab-${activePillar}`}
        className="w-full focus-visible:outline-hidden"
      >
        {activePillar === 'pendidikan' ? (
          <PendidikanDetailView
            onBackToHome={onBackToLanding}
            category={selectedCategory}
            selectedYear={selectedYear}
            onCategoryChange={setSelectedCategory}
            onDetailOpenChange={setIsDetailActive}
          />
        ) : activePillar === 'kesehatan' ? (
          <KesehatanDetailView
            onBackToHome={onBackToLanding}
            category={selectedCategory}
            selectedYear={selectedYear}
            onCategoryChange={setSelectedCategory}
            onDetailOpenChange={setIsDetailActive}
          />
        ) : activePillar === 'bencana' ? (
          <BencanaDetailView
            onBackToHome={onBackToLanding}
            category={selectedCategory}
            selectedYear={selectedYear}
            onCategoryChange={setSelectedCategory}
            onDetailOpenChange={setIsDetailActive}
          />
        ) : activePillar === 'kemiskinan' ? (
          <KemiskinanDetailView
            onBackToHome={onBackToLanding}
            category={selectedCategory}
            selectedYear={selectedYear}
            onCategoryChange={setSelectedCategory}
            onDetailOpenChange={setIsDetailActive}
          />
        ) : (
          <DynamicPillarDetailView
            pillarId={activePillar}
            pillarName={activePillarTab?.label || activePillar}
            pillarDescription={activePillarTab?.description}
            category={selectedCategory}
            selectedYear={selectedYear}
            onCategoryChange={setSelectedCategory}
            onDetailOpenChange={setIsDetailActive}
          />
        )}
      </div>
    </div>
  );
};
