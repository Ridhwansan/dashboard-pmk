'use client';

import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { CustomExcelTableData, CustomExcelColumn } from '@/types/cms';
import { formatIndonesianDateTime } from '@/lib/excelParser';

interface CustomExcelTableViewProps {
  data?: CustomExcelTableData | null;
  className?: string;
}

export const CustomExcelTableView: React.FC<CustomExcelTableViewProps> = ({ data, className = '' }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const rawRows = useMemo(() => data?.rows || [], [data?.rows]);
  const rawColumns = data?.columns;

  const columns: CustomExcelColumn[] = useMemo(() => {
    if (rawColumns && rawColumns.length > 0) return rawColumns;
    if (rawRows.length > 0) {
      return Object.keys(rawRows[0] || {}).map((k, i) => ({
        id: `col_${i + 1}`,
        key: k,
        name: k,
        label: k,
      }));
    }
    return [];
  }, [rawColumns, rawRows]);

  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return rawRows;
    const q = searchQuery.toLowerCase().trim();
    return rawRows.filter((row) =>
      Object.values(row).some((val) => String(val).toLowerCase().includes(q))
    );
  }, [rawRows, searchQuery]);

  if (!data || !data.rows || data.rows.length === 0) {
    return null;
  }

  const formattedTime = formatIndonesianDateTime(data.uploadedAt || data.lastUploadedAt);

  return (
    <div
      className={`w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-2xs space-y-5 ${className}`}
    >
      {/* Header: Title on left, updated timestamp & search on right */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
            {data.title || data.tableName || 'Data Pendukung'}
          </h3>
          {data.description && (
            <p className="text-xs text-slate-600 font-normal mt-0.5 line-clamp-2">
              {data.description}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          {formattedTime && (
            <div className="inline-flex items-center h-9 px-3 rounded-xl bg-slate-50 border border-slate-200/90 text-slate-600 text-xs font-medium whitespace-nowrap">
              <span>
                Dimutakhirkan: <strong className="text-slate-800">{formattedTime}</strong>
              </span>
            </div>
          )}

          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari dalam tabel..."
              className="h-9 w-full pl-9 pr-8 text-xs font-medium bg-slate-50 hover:bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-hidden focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center h-5 w-5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table matching dashboard standard table layout */}
      <div className="border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-2xs">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200/90">
                {columns.map((col, idx) => (
                  <th
                    key={col.id || col.key || idx}
                    style={col.width ? { width: col.width } : undefined}
                    className="py-3.5 px-4 text-xs font-bold text-slate-800 tracking-wide border-r border-slate-200/80 last:border-r-0 whitespace-nowrap"
                  >
                    {col.label || col.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white font-medium">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-8 px-4 text-center text-slate-400 text-xs"
                  >
                    Tidak ada data yang sesuai dengan pencarian &quot;{searchQuery}&quot;
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    {columns.map((col, colIdx) => {
                      const colLabel = col.label || col.name;
                      const val = row[col.key] || (colLabel ? row[colLabel] : '') || '';
                      return (
                        <td
                          key={col.id || col.key || colIdx}
                          className="py-3.5 px-4 text-slate-800 align-top leading-relaxed border-r border-slate-100 last:border-r-0 whitespace-pre-line"
                        >
                          {val || '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
          <span>
            Menampilkan <strong className="text-slate-800">{filteredRows.length}</strong> dari{' '}
            <strong className="text-slate-800">{data.rows.length}</strong> baris data
          </span>
        </div>
      </div>
    </div>
  );
};
