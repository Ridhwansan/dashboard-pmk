'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { ProgramDetailPageView } from './ProgramDetailPageView';
import {
  ProgramDetailData,
  KendalaDetailItem,
  MonthlyDataPoint,
  DataUpdateLogItem,
  getProgramDetailData,
} from '@/data/programDetailData';
import { useCmsCards } from '@/lib/useCmsCards';
import { resolveCardForYear } from '@/lib/resolveCardForYear';

interface DynamicPillarDetailViewProps {
  pillarId: string;
  pillarName: string;
  pillarDescription?: string;
  category?: string;
  selectedYear?: number;
  onCategoryChange?: (category: string) => void;
  onDetailOpenChange?: (isOpen: boolean) => void;
}

export const DynamicPillarDetailView: React.FC<DynamicPillarDetailViewProps> = ({
  pillarId,
  pillarName,
  pillarDescription,
  category = 'PKPN',
  selectedYear = 2026,
  onCategoryChange,
  onDetailOpenChange,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [activeKendalaId, setActiveKendalaId] = useState<string | number | undefined>(undefined);
  const [pinnedCardId, setPinnedCardId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedProgramId(null);
    setActiveKendalaId(undefined);
    setPinnedCardId(null);
  }, [pillarId]);

  useEffect(() => {
    if (!pinnedCardId) return;
    const handleClickOutside = () => setPinnedCardId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedCardId(null);
    };
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinnedCardId]);

  const handleSelectProgram = (programId: string) => {
    setSelectedProgramId(programId);
    onDetailOpenChange?.(true);
  };

  const { cards: cmsCards, loading } = useCmsCards(pillarId, category);

  const displayedCards = useMemo(() => {
    return cmsCards.map((c) => {
      const kendalaList = Array.isArray(c.kendalaList)
        ? (c.kendalaList as Array<{ title?: string; kendala?: string; tindakLanjut?: string }>)
        : [];

      const issueData =
        kendalaList.length > 0
          ? {
              hasIssue: true,
              title: kendalaList[0].title || 'Kendala Pelaksanaan',
              description:
                kendalaList[0].kendala ||
                kendalaList[0].title ||
                'Kendala sedang dalam tindak lanjut orkestrasi.',
              totalCount: kendalaList.length,
            }
          : {
              hasIssue: false,
              title: 'Status Pelaksanaan Terkendali',
              description: 'Tidak terdata kendala operasional kritis.',
              totalCount: 0,
            };

      const resolved = resolveCardForYear(c, selectedYear);

      return {
        id: c.slug || c.id,
        chipLabel: c.category,
        title: c.title,
        value: resolved.value,
        unit: c.unit,
        status: resolved.status,
        target: resolved.target,
        percent: resolved.percent,
        subtext: c.subtext,
        isMilestone: c.isMilestone,
        milestoneContent: c.milestoneContent,
        kendalaList,
        issueData,
      };
    });
  }, [cmsCards, selectedYear]);

  if (selectedProgramId) {
    const selectedCard = cmsCards.find((c) => (c.slug || c.id) === selectedProgramId);
    const baseline = getProgramDetailData(selectedProgramId, selectedCard?.title, pillarId);
    const programDetail: ProgramDetailData = selectedCard
      ? {
          ...baseline,
          id: selectedCard.slug || selectedCard.id,
          title: selectedCard.title,
          pillarId: pillarId as ProgramDetailData['pillarId'],
          pillarTitle: `Pilar ${pillarName}`,
          category: selectedCard.category,
          description: selectedCard.description || baseline.description,
          picKementerian: selectedCard.picKementerian || baseline.picKementerian,
          unit: selectedCard.unit || baseline.unit,
          currentValue: selectedCard.value,
          target2026: selectedCard.target,
          status: selectedCard.status,
          subtext: selectedCard.subtext || baseline.subtext,
          kendalaList: Array.isArray(selectedCard.kendalaList)
            ? (selectedCard.kendalaList as KendalaDetailItem[])
            : baseline.kendalaList,
          annualTargets:
            selectedCard.annualTargets !== undefined && selectedCard.annualTargets !== null
              ? (selectedCard.annualTargets as Record<string | number, { target?: string; capaian?: string }>)
              : undefined,
          monthlyData:
            selectedCard.monthlyData !== undefined && selectedCard.monthlyData !== null
              ? (selectedCard.monthlyData as Record<number, MonthlyDataPoint[]>)
              : baseline.monthlyData,
          updateLogs: Array.isArray(selectedCard.updateLogs)
            ? (selectedCard.updateLogs as DataUpdateLogItem[])
            : baseline.updateLogs,
          supersetEmbed: selectedCard.supersetEmbed || baseline.supersetEmbed,
          customExcelTable: selectedCard.customExcelTable || baseline.customExcelTable,
          detailSectionOrder:
            selectedCard.detailSectionOrder ||
            selectedCard.supersetEmbed?.sectionOrder ||
            baseline.detailSectionOrder,
        }
      : baseline;

    return (
      <ProgramDetailPageView
        program={programDetail}
        onBack={() => {
          setSelectedProgramId(null);
          setActiveKendalaId(undefined);
          onDetailOpenChange?.(false);
        }}
        category={category}
        initialSection={activeKendalaId ? 'kendala' : 'overview'}
        highlightKendalaId={activeKendalaId}
        initialYear={selectedYear}
      />
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-150">
      <div className="relative overflow-hidden rounded-2xl min-h-[140px] sm:min-h-[160px] border border-slate-200/90 shadow-2xs flex flex-col justify-center p-6 sm:p-8 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
              {category === 'Semua' || category === 'all'
                ? `Seluruh Indikator ${pillarName}`
                : category === 'Isu Strategis'
                ? `Isu Strategis ${pillarName}`
                : category === 'RPJMN'
                ? `Sasaran RPJMN ${pillarName}`
                : `PKPN ${pillarName}`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 font-normal">
              {pillarDescription || 'Pemantauan target dan capaian kinerja program'}
            </p>
          </div>

          {onCategoryChange && (
            <div className="inline-flex items-center p-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-white shadow-lg ring-1 ring-slate-900/10 shrink-0 self-start sm:self-auto overflow-x-auto max-w-full">
              {(['Semua', 'PKPN', 'Isu Strategis', 'RPJMN'] as const).map((cat) => {
                const isActive =
                  cat === 'Semua'
                    ? category === 'Semua' || category === 'all'
                    : category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onCategoryChange(cat)}
                    className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm ring-1 ring-slate-900'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80 font-semibold'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {loading && displayedCards.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs h-[220px] animate-pulse"
            />
          ))}
        </div>
      ) : displayedCards.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200/80 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            Belum ada indikator pada pilar {pillarName} untuk kategori ini.
          </p>
          <p className="text-xs text-slate-500">
            Tambahkan indikator melalui CMS Admin agar tampil di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {displayedCards.map((card) => {
            const isPinned = pinnedCardId === card.id;
            return (
              <div
                key={card.id}
                onClick={() => handleSelectProgram(card.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectProgram(card.id);
                  }
                }}
                className="group bg-white rounded-2xl p-6 border border-slate-200/90 hover:border-indigo-400/80 shadow-2xs hover:shadow-md transition-all duration-150 cursor-pointer flex flex-col justify-between text-left relative"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug">
                      {card.title}
                    </h3>
                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                  </div>

                  {card.isMilestone ? (
                    <div className="py-2">
                      <p className="text-sm font-bold text-slate-900 leading-snug">
                        {card.milestoneContent || card.value}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                          {card.value}
                        </span>
                        {card.unit && (
                          <span className="text-xs font-semibold text-slate-500">{card.unit}</span>
                        )}
                      </div>

                      {typeof card.percent === 'number' && !Number.isNaN(card.percent) && (
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, Math.max(0, card.percent))}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                            {card.percent}%
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1 text-xs text-slate-500">
                    {card.target && <p className="font-medium text-slate-600">{card.target}</p>}
                    {card.status && <p>{card.status}</p>}
                    {card.subtext && <p className="text-slate-400">{card.subtext}</p>}
                  </div>
                </div>

                {card.issueData.hasIssue && (
                  <div
                    className="mt-4 pt-3 border-t border-slate-100 relative group/kendala"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedCardId(isPinned ? null : card.id);
                    }}
                  >
                    <div className="flex items-center gap-2 text-xs text-amber-700 font-medium">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <span className="truncate">{card.issueData.description}</span>
                    </div>

                    <div
                      className={`absolute left-0 right-0 bottom-full mb-2 z-30 bg-white text-slate-900 border border-slate-200 rounded-xl p-4 shadow-xl transition-all duration-150 ${
                        isPinned
                          ? 'opacity-100 pointer-events-auto'
                          : 'opacity-0 pointer-events-none group-hover/kendala:opacity-100 group-hover/kendala:pointer-events-auto'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">
                          Kendala ({card.issueData.totalCount})
                        </span>
                        {isPinned && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPinnedCardId(null);
                            }}
                            aria-label="Tutup catatan kendala"
                            className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed">
                        {card.issueData.description}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
