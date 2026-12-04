'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  CmsCardItem,
  CmsPillarItem,
  SupportingColumnType,
  SupportingDataColumn,
  SupportingDataTemplateItem,
  SupportingDataUploadItem,
} from '@/types/cms';
import { formatIndonesianDateTime } from '@/lib/excelParser';
import {
  Plus,
  ArrowLeft,
  X,
  Download,
  Upload,
  Loader2,
  Trash2,
  Pencil,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  FileSpreadsheet,
  Lock,
  Database,
} from 'lucide-react';

interface CmsSupportingDataManagerProps {
  mode: 'list' | 'upload';
  cards: CmsCardItem[];
  pillars: CmsPillarItem[];
  onSuccessToast: (msg: string) => void;
}

const DATA_TYPES: SupportingColumnType[] = ['TEXT', 'DECIMAL', 'BIGINT', 'DATE'];
const ITEMS_PER_PAGE = 10;

function sanitizeIdentifier(val: string): string {
  return val
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function buildKelompok(card?: CmsCardItem): string {
  if (!card) return '';
  if (card.category === 'Isu Strategis') {
    return `isu_${sanitizeIdentifier(card.slug || card.title)}`;
  }
  return `pilar_${sanitizeIdentifier(card.pillarId)}`;
}

function createEmptyColumn(): SupportingDataColumn {
  return {
    id: `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    dataType: 'TEXT',
    required: false,
    isPrivate: false,
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface StyledSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

const StyledSelect: React.FC<StyledSelectProps> = ({
  wrapperClassName = '',
  className = '',
  disabled,
  children,
  ...props
}) => (
  <div className={`relative ${wrapperClassName}`}>
    <select
      {...props}
      disabled={disabled}
      className={`h-10 w-full pl-3.5 pr-9 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 hover:border-slate-300 focus:outline-hidden focus:border-[#4F83CC] focus:ring-2 focus:ring-[#4F83CC]/15 disabled:bg-slate-50 disabled:text-slate-400 disabled:hover:border-slate-200 disabled:cursor-not-allowed transition-colors appearance-none cursor-pointer ${className}`}
    >
      {children}
    </select>
    <ChevronDown
      className={`h-4 w-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 shrink-0 transition-colors ${
        disabled ? 'text-slate-300' : 'text-slate-500'
      }`}
    />
  </div>
);

export const CmsSupportingDataManager: React.FC<CmsSupportingDataManagerProps> = ({
  mode,
  cards,
  pillars,
  onSuccessToast,
}) => {
  const [templates, setTemplates] = useState<SupportingDataTemplateItem[]>([]);
  const [uploads, setUploads] = useState<SupportingDataUploadItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [subView, setSubView] = useState<'list' | 'form'>('list');
  const [editingTemplate, setEditingTemplate] = useState<SupportingDataTemplateItem | null>(null);
  const [listPage, setListPage] = useState(1);
  const [listPillarFilter, setListPillarFilter] = useState('all');
  const [listSearch, setListSearch] = useState('');

  const [selectedCardId, setSelectedCardId] = useState('');
  const [namaData, setNamaData] = useState('');
  const [namaTabelDwh, setNamaTabelDwh] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [columns, setColumns] = useState<SupportingDataColumn[]>([createEmptyColumn()]);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [uploadPillarId, setUploadPillarId] = useState('');
  const [uploadTemplateId, setUploadTemplateId] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadPage, setUploadPage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSubView('list');
    setEditingTemplate(null);
    setFormError(null);
    setUploadError(null);
  }, [mode]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tplRes, upRes] = await Promise.all([
        fetch(`/api/supporting-data/templates?includeRows=false&_t=${Date.now()}`, {
          cache: 'no-store',
        }),
        fetch(`/api/supporting-data/uploads?_t=${Date.now()}`, { cache: 'no-store' }),
      ]);
      if (tplRes.ok) {
        const j = await tplRes.json();
        if (Array.isArray(j.data)) setTemplates(j.data);
      }
      if (upRes.ok) {
        const j = await upRes.json();
        if (Array.isArray(j.data)) setUploads(j.data);
      }
    } catch {
      // Keep current state on network error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedCard = useMemo(
    () => cards.find((c) => (c.slug || c.id) === selectedCardId || c.id === selectedCardId),
    [cards, selectedCardId]
  );

  const autoKelompok = useMemo(() => {
    if (selectedCard) return buildKelompok(selectedCard);
    return editingTemplate?.kelompok || '';
  }, [selectedCard, editingTemplate]);

  const openCreateForm = () => {
    setEditingTemplate(null);
    setSelectedCardId('');
    setNamaData('');
    setNamaTabelDwh('');
    setDeskripsi('');
    setColumns([createEmptyColumn()]);
    setFormError(null);
    setSubView('form');
  };

  const openEditForm = (tpl: SupportingDataTemplateItem) => {
    setEditingTemplate(tpl);
    setSelectedCardId(tpl.cardId);
    setNamaData(tpl.namaData);
    setNamaTabelDwh(tpl.namaTabelDwh);
    setDeskripsi(tpl.deskripsi || '');
    setColumns(
      tpl.columns.length > 0
        ? tpl.columns.map((c) => ({
            ...c,
            dataType: (c.dataType as string) === 'NUMERIC' ? 'DECIMAL' : c.dataType,
          }))
        : [createEmptyColumn()]
    );
    setFormError(null);
    setSubView('form');
  };

  const handleAddColumn = () => {
    setColumns((prev) => [...prev, createEmptyColumn()]);
  };

  const handleRemoveColumn = (colId: string) => {
    setColumns((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== colId) : prev));
  };

  const handleColumnChange = (colId: string, patch: Partial<SupportingDataColumn>) => {
    setColumns((prev) => prev.map((c) => (c.id === colId ? { ...c, ...patch } : c)));
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedCard && !editingTemplate) {
      setFormError('Program wajib dipilih.');
      return;
    }
    if (!namaData.trim()) {
      setFormError('Nama data wajib diisi.');
      return;
    }
    const cleanTable = sanitizeIdentifier(namaTabelDwh);
    if (!cleanTable) {
      setFormError('Nama tabel di Database wajib diisi (huruf kecil, angka, underscore).');
      return;
    }

    const cleanedCols = columns.map((c) => ({
      ...c,
      name: sanitizeIdentifier(c.name),
    }));
    if (cleanedCols.some((c) => !c.name)) {
      setFormError('Semua kolom wajib memiliki nama kolom yang valid (huruf kecil, angka, _).');
      return;
    }

    const payload = {
      cardId: selectedCard ? selectedCard.slug || selectedCard.id : editingTemplate!.cardId,
      pillarId: selectedCard ? selectedCard.pillarId : editingTemplate!.pillarId,
      programTitle: selectedCard ? selectedCard.title : editingTemplate!.programTitle,
      namaData: namaData.trim(),
      namaTabelDwh: cleanTable,
      kelompok: autoKelompok,
      deskripsi: deskripsi.trim(),
      columns: cleanedCols,
    };

    setSavingForm(true);
    try {
      const url = editingTemplate
        ? `/api/supporting-data/templates/${editingTemplate.id}`
        : '/api/supporting-data/templates';
      const method = editingTemplate ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(json?.error || 'Gagal menyimpan daftar data pendukung.');
        return;
      }

      onSuccessToast(
        editingTemplate
          ? `Template "${payload.namaData}" berhasil diperbarui.`
          : `Template "${payload.namaData}" berhasil dibuat.`
      );
      await loadAll();
      setSubView('list');
      setEditingTemplate(null);
    } catch {
      setFormError('Terjadi kesalahan jaringan saat menyimpan template.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteTemplate = async (tpl: SupportingDataTemplateItem) => {
    if (!confirm(`Hapus template "${tpl.namaData}" beserta seluruh riwayat uploadnya?`)) return;
    try {
      const res = await fetch(`/api/supporting-data/templates/${tpl.id}`, { method: 'DELETE' });
      if (res.ok) {
        onSuccessToast(`Template "${tpl.namaData}" berhasil dihapus.`);
        await loadAll();
      } else {
        alert('Gagal menghapus template.');
      }
    } catch {
      alert('Terjadi kesalahan jaringan saat menghapus template.');
    }
  };

  const handleDownloadExcelTemplate = (tpl: SupportingDataTemplateItem) => {
    const headers = tpl.columns.map((c) => c.name);
    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    worksheet['!cols'] = headers.map((h) => ({ wch: Math.max(16, h.length + 4) }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');
    XLSX.writeFile(workbook, `template_${tpl.namaTabelDwh}.xlsx`);
    onSuccessToast(`Template Excel "${tpl.namaData}" diunduh.`);
  };

  const filteredUploadTemplates = useMemo(() => {
    if (!uploadPillarId) return [];
    return templates.filter((t) => t.pillarId === uploadPillarId);
  }, [templates, uploadPillarId]);

  const activeUploadTemplate = useMemo(
    () => templates.find((t) => t.id === uploadTemplateId) || null,
    [templates, uploadTemplateId]
  );

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (!uploadTemplateId) {
      setUploadError('Pilih pilar dan tabel data pendukung terlebih dahulu.');
      return;
    }
    if (!uploadFile) {
      setUploadError('Pilih file .xlsx atau .csv terlebih dahulu.');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('templateId', uploadTemplateId);
      fd.append('file', uploadFile);

      const res = await fetch('/api/supporting-data/uploads', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json().catch(() => null);
      await loadAll();

      if (!res.ok) {
        setUploadError(json?.error || 'Gagal mengunggah file data pendukung.');
        return;
      }

      onSuccessToast(json?.data?.keterangan || 'File data pendukung berhasil diunggah.');
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setUploadError('Terjadi kesalahan jaringan saat mengunggah file.');
    } finally {
      setUploading(false);
    }
  };

  // =========================================================================
  // VIEW 1: UPLOAD DATA PENDUKUNG (Clean 2-Column Workspace)
  // =========================================================================
  if (mode === 'upload') {
    const totalUploadPages = Math.max(1, Math.ceil(uploads.length / ITEMS_PER_PAGE));
    const safeUploadPage = Math.min(uploadPage, totalUploadPages);
    const paginatedUploads = uploads.slice(
      (safeUploadPage - 1) * ITEMS_PER_PAGE,
      safeUploadPage * ITEMS_PER_PAGE
    );

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleUploadSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-sm font-bold text-slate-900">Unggah File Data</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih target tabel, unduh template resmi, lalu unggah file berisi data terbaru.
            </p>
          </div>

          {uploadError && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                1. Pilar <span className="text-rose-500">*</span>
              </label>
              <StyledSelect
                value={uploadPillarId}
                onChange={(e) => {
                  setUploadPillarId(e.target.value);
                  setUploadTemplateId('');
                  setUploadError(null);
                }}
              >
                <option value="">-- Pilih pilar --</option>
                {pillars.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                2. Tabel Data Pendukung <span className="text-rose-500">*</span>
              </label>
              <StyledSelect
                value={uploadTemplateId}
                disabled={!uploadPillarId}
                onChange={(e) => {
                  setUploadTemplateId(e.target.value);
                  setUploadError(null);
                }}
              >
                <option value="">
                  {!uploadPillarId
                    ? 'Pilih pilar terlebih dahulu'
                    : filteredUploadTemplates.length === 0
                    ? 'Belum ada template di pilar ini'
                    : '-- Pilih tabel data pendukung --'}
                </option>
                {filteredUploadTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.namaData} ({t.programTitle})
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {activeUploadTemplate ? activeUploadTemplate.namaData : 'Template Excel Resmi'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {activeUploadTemplate ? (
                      <>
                        {activeUploadTemplate.columns.length} kolom
                        {activeUploadTemplate.columns.some((c) => c.required)
                          ? ` • ${activeUploadTemplate.columns.filter((c) => c.required).length} wajib`
                          : ''}
                        {activeUploadTemplate.columns.some((c) => c.isPrivate)
                          ? ` • ${activeUploadTemplate.columns.filter((c) => c.isPrivate).length} data pribadi`
                          : ''}
                      </>
                    ) : (
                      'Pilih pilar dan tabel terlebih dahulu untuk mengunduh template.'
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!activeUploadTemplate}
                  onClick={() =>
                    activeUploadTemplate && handleDownloadExcelTemplate(activeUploadTemplate)
                  }
                  className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs transition-colors"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[#4F83CC]" />
                  <span>Download Template</span>
                </button>
              </div>
              {activeUploadTemplate && (
                <div className="text-[11px] font-mono text-slate-500 break-words leading-relaxed">
                  {activeUploadTemplate.columns.map((c) => c.name).join(', ')}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                3. File Data (.xlsx atau .csv) <span className="text-rose-500">*</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  setUploadFile(e.target.files?.[0] || null);
                  setUploadError(null);
                }}
                className="hidden"
              />

              {uploadFile ? (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileSpreadsheet className="h-5 w-5 text-[#4F83CC] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {uploadFile.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatFileSize(uploadFile.size)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    aria-label="Hapus file terpilih"
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4 shrink-0" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 rounded-xl border border-dashed border-slate-300 hover:border-[#4F83CC] hover:bg-slate-50/70 transition-colors flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                >
                  <Upload className="h-5 w-5 text-slate-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-700">
                    Klik untuk memilih file Excel atau CSV
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Format didukung: .xlsx, .xls, .csv
                  </span>
                </button>
              )}

              <p className="text-[11px] text-slate-500 mt-1.5">
                Setiap upload disimpan sebagai data baru; dashboard otomatis memakai upload terakhir.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading || !uploadTemplateId || !uploadFile}
            className="h-10 w-full px-5 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors shadow-xs"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>Memproses Upload...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 shrink-0" />
                <span>Unggah Data Pendukung</span>
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Riwayat Upload</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {uploads.length} catatan unggahan terakhir
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Data &amp; File</th>
                  <th className="py-3 px-4">Oleh</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      Memuat riwayat upload...
                    </td>
                  </tr>
                ) : paginatedUploads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      Belum ada riwayat upload.
                    </td>
                  </tr>
                ) : (
                  paginatedUploads.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap align-top">
                        {formatIndonesianDateTime(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-slate-900">{u.namaData}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5 break-all">
                          {u.fileName}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 align-top whitespace-nowrap">
                        {u.uploadedBy}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            u.status === 'Berhasil'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {u.status === 'Berhasil' ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          ) : (
                            <AlertCircle className="h-3 w-3 shrink-0" />
                          )}
                          <span>{u.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 align-top max-w-xs">
                        {u.keterangan}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalUploadPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                Halaman {safeUploadPage} dari {totalUploadPages}
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeUploadPage <= 1}
                  onClick={() => setUploadPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={safeUploadPage >= totalUploadPages}
                  onClick={() => setUploadPage((p) => Math.min(totalUploadPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FORM TAMBAH / UBAH DAFTAR DATA PENDUKUNG
  // =========================================================================
  if (subView === 'form') {
    const isTableLocked = Boolean(editingTemplate && editingTemplate.uploadCount > 0);
    return (
      <div className="max-w-4xl space-y-4">
        <form
          onSubmit={handleSaveTemplate}
          className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
        >
          <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {editingTemplate ? 'Ubah Template Data Pendukung' : 'Tambah Template Data Pendukung'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tentukan relasi program dan susunan kolom yang akan dijadikan template Excel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubView('list');
                setEditingTemplate(null);
              }}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>Kembali ke Daftar</span>
            </button>
          </div>

          <div className="p-6 space-y-6">
            {formError && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Program <span className="text-rose-500">*</span>
                </label>
                <StyledSelect
                  required
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(e.target.value)}
                >
                  <option value="">-- Pilih program --</option>
                  {cards.map((c) => {
                    const pName = pillars.find((p) => p.id === c.pillarId)?.name || c.pillarId;
                    return (
                      <option key={c.id} value={c.slug || c.id}>
                        {c.title} ({pName} / {c.category})
                      </option>
                    );
                  })}
                </StyledSelect>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">Kelompok</label>
                <input
                  type="text"
                  readOnly
                  value={autoKelompok}
                  placeholder="Otomatis dari program terpilih"
                  className="h-10 w-full px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-600 cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Format otomatis: pilar_&lt;pilar&gt; atau isu_&lt;program&gt;.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Nama data <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={namaData}
                  onChange={(e) => {
                    setNamaData(e.target.value);
                    if (!editingTemplate && !namaTabelDwh) {
                      setNamaTabelDwh(sanitizeIdentifier(e.target.value));
                    }
                  }}
                  placeholder="Contoh: Satker dan Paket Revitalisasi Madrasah"
                  className="h-10 w-full px-3.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 hover:border-slate-300 focus:outline-hidden focus:border-[#4F83CC] focus:ring-2 focus:ring-[#4F83CC]/15"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
                  <span>
                    Nama tabel di Database <span className="text-rose-500">*</span>
                  </span>
                  {isTableLocked && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-500">
                      <Lock className="h-2.5 w-2.5 shrink-0" />
                      Terkunci
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  required
                  disabled={isTableLocked}
                  value={namaTabelDwh}
                  onChange={(e) => setNamaTabelDwh(sanitizeIdentifier(e.target.value))}
                  placeholder="satker_paket_revitalisasi_madrasah"
                  className="h-10 w-full px-3.5 bg-white disabled:bg-slate-50 disabled:text-slate-500 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900 hover:border-slate-300 focus:outline-hidden focus:border-[#4F83CC] focus:ring-2 focus:ring-[#4F83CC]/15"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Huruf kecil, angka, dan underscore (_). Terkunci setelah ada upload.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">Deskripsi</label>
              <textarea
                rows={2}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Catatan singkat mengenai sumber atau cakupan data pendukung (opsional)"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 hover:border-slate-300 focus:outline-hidden focus:border-[#4F83CC] focus:ring-2 focus:ring-[#4F83CC]/15"
              />
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Kolom Template Excel ({columns.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Nama kolom memakai huruf kecil, angka, atau underscore (_). Data pribadi dimasking saat tampil di halaman depan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>Tambah Kolom</span>
                </button>
              </div>

              <div className="hidden sm:grid sm:grid-cols-[1fr_144px_64px_96px_36px] gap-3 items-center text-[11px] font-semibold text-slate-500 px-1 pt-1">
                <span>Nama kolom</span>
                <span>Tipe data</span>
                <span className="text-center">Wajib</span>
                <span className="text-center">Data pribadi</span>
                <span />
              </div>

              <div className="space-y-2.5">
                {columns.map((col, idx) => (
                  <div
                    key={col.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_144px_64px_96px_36px] gap-2.5 sm:gap-3 items-center p-3 sm:p-0 rounded-xl sm:rounded-none bg-slate-50/70 sm:bg-transparent border border-slate-200/80 sm:border-0"
                  >
                    <input
                      type="text"
                      required
                      value={col.name}
                      onChange={(e) =>
                        handleColumnChange(col.id, { name: sanitizeIdentifier(e.target.value) })
                      }
                      placeholder={`nama_kolom_${idx + 1}`}
                      className="h-10 w-full px-3.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-medium text-slate-900 hover:border-slate-300 focus:outline-hidden focus:border-[#4F83CC] focus:ring-2 focus:ring-[#4F83CC]/15"
                    />

                    <StyledSelect
                      value={col.dataType}
                      onChange={(e) =>
                        handleColumnChange(col.id, {
                          dataType: e.target.value as SupportingColumnType,
                        })
                      }
                    >
                      {DATA_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </StyledSelect>

                    <label className="flex sm:justify-center items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={col.required}
                        onChange={(e) =>
                          handleColumnChange(col.id, { required: e.target.checked })
                        }
                        aria-label={`Kolom ${col.name || idx + 1} wajib diisi`}
                        className="h-4 w-4 rounded border-slate-300 text-[#4F83CC] focus:ring-[#4F83CC] cursor-pointer"
                      />
                      <span className="sm:hidden font-medium">Wajib</span>
                    </label>

                    <label className="flex sm:justify-center items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={col.isPrivate}
                        onChange={(e) =>
                          handleColumnChange(col.id, { isPrivate: e.target.checked })
                        }
                        aria-label={`Kolom ${col.name || idx + 1} adalah data pribadi`}
                        className="h-4 w-4 rounded border-slate-300 text-[#4F83CC] focus:ring-[#4F83CC] cursor-pointer"
                      />
                      <span className="sm:hidden font-medium">Data pribadi</span>
                    </label>

                    <div className="flex justify-end sm:justify-center">
                      <button
                        type="button"
                        disabled={columns.length <= 1}
                        onClick={() => handleRemoveColumn(col.id)}
                        aria-label="Hapus kolom"
                        className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer shrink-0"
                      >
                        <X className="h-4 w-4 shrink-0" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSubView('list');
                setEditingTemplate(null);
              }}
              className="h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="h-10 px-6 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {savingForm && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
              <span>{savingForm ? 'Menyimpan...' : 'Simpan Template'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: DAFTAR DATA PENDUKUNG (Clean Filter Toolbar + Table)
  // =========================================================================
  const filteredTemplates = templates.filter((t) => {
    if (listPillarFilter !== 'all' && t.pillarId !== listPillarFilter) return false;
    if (listSearch.trim()) {
      const q = listSearch.toLowerCase();
      return (
        t.namaData.toLowerCase().includes(q) ||
        t.programTitle.toLowerCase().includes(q) ||
        t.namaTabelDwh.toLowerCase().includes(q) ||
        t.kelompok.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / ITEMS_PER_PAGE));
  const safePage = Math.min(listPage, totalPages);
  const paginatedTemplates = filteredTemplates.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <StyledSelect
            wrapperClassName="w-full sm:w-52"
            value={listPillarFilter}
            onChange={(e) => {
              setListPillarFilter(e.target.value);
              setListPage(1);
            }}
          >
            <option value="all">Semua Pilar ({templates.length})</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </StyledSelect>

          <div className="relative flex-1 max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 shrink-0" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => {
                setListSearch(e.target.value);
                setListPage(1);
              }}
              placeholder="Cari nama data, program, atau tabel..."
              className="h-10 w-full pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
            {listSearch && (
              <button
                type="button"
                onClick={() => {
                  setListSearch('');
                  setListPage(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="h-10 px-4 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-xs cursor-pointer transition-colors self-start lg:self-auto"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Template</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <th className="py-3 px-4 w-12 text-center">No</th>
              <th className="py-3 px-4">Nama Data &amp; Program</th>
              <th className="py-3 px-4">Nama Tabel di Database</th>
              <th className="py-3 px-4">Kelompok</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right w-40">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto text-[#4F83CC] mb-2" />
                  <span>Memuat daftar data pendukung...</span>
                </td>
              </tr>
            ) : paginatedTemplates.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-14 text-center">
                  <Database className="h-7 w-7 text-slate-300 mx-auto mb-2.5" />
                  <p className="text-sm font-bold text-slate-800">
                    {templates.length === 0
                      ? 'Belum ada template data pendukung'
                      : 'Tidak ada template yang sesuai pencarian'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    {templates.length === 0
                      ? 'Buat template kolom Excel terlebih dahulu agar bisa digunakan pada menu Upload Data Pendukung.'
                      : 'Coba ubah kata kunci pencarian atau filter pilar.'}
                  </p>
                  {templates.length === 0 && (
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="h-9 px-4 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>Buat Template Pertama</span>
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              paginatedTemplates.map((tpl, idx) => {
                const rowNo = (safePage - 1) * ITEMS_PER_PAGE + idx + 1;
                return (
                  <tr key={tpl.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-500 tabular-nums">
                      {rowNo}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{tpl.namaData}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{tpl.programTitle}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700 text-[11px]">
                      {tpl.namaTabelDwh}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600 text-[11px]">
                      {tpl.kelompok}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-700">
                        {tpl.columns.length} kolom
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {tpl.uploadCount > 0
                          ? `${tpl.uploadCount}x upload`
                          : 'Belum ada upload'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadExcelTemplate(tpl)}
                          title="Unduh template Excel (.xlsx)"
                          aria-label={`Unduh template ${tpl.namaData}`}
                          className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0 text-[#4F83CC]" />
                          <span className="hidden sm:inline">Template</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(tpl)}
                          title="Ubah template"
                          aria-label={`Ubah ${tpl.namaData}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#4F83CC] hover:bg-blue-50 cursor-pointer shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl)}
                          title="Hapus template"
                          aria-label={`Hapus ${tpl.namaData}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Halaman {safePage} dari {totalPages} ({filteredTemplates.length} template)
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setListPage((p) => Math.max(1, p - 1))}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
