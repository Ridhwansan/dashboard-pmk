'use client';

import React, { useState, useEffect } from 'react';
import {
  BencanaPengkinianItem,
  BencanaRingkasanUtama,
  BENCANA_RINGKASAN_UTAMA,
  PENGKINIAN_BENCANA_DATA,
} from '@/data/bencanaPengkinianData';
import {
  Plus,
  Edit3,
  Trash2,
  Check,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface CmsBencanaManagerProps {
  onSuccessToast: (msg: string) => void;
}

const ITEMS_PER_PAGE = 10;

const EMPTY_EVENT: Omit<BencanaPengkinianItem, 'no'> = {
  provinsiLokasi: '',
  dampak: '',
  status: '-',
  isEmergencyStatus: false,
  kondisiMutakhir: '',
  detailLaphar: '',
};

export const CmsBencanaManager: React.FC<CmsBencanaManagerProps> = ({ onSuccessToast }) => {
  const [ringkasan, setRingkasan] = useState<BencanaRingkasanUtama>(BENCANA_RINGKASAN_UTAMA);
  const [events, setEvents] = useState<BencanaPengkinianItem[]>(PENGKINIAN_BENCANA_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventDraft, setEventDraft] = useState<Omit<BencanaPengkinianItem, 'no'>>(EMPTY_EVENT);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const res = await fetch(`/api/bencana?_t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (active && json.data) {
            if (json.data.ringkasanUtama) setRingkasan(json.data.ringkasanUtama);
            if (Array.isArray(json.data.pengkinianData)) setEvents(json.data.pengkinianData);
          }
        }
      } catch {
        // Keep default baseline if fetch fails
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, []);

  const persistBencana = async (
    nextRingkasan: BencanaRingkasanUtama,
    nextEvents: BencanaPengkinianItem[],
    successMsg: string
  ) => {
    setSaving(true);
    try {
      const renumbered = nextEvents.map((ev, idx) => ({ ...ev, no: idx + 1 }));
      const res = await fetch('/api/bencana', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ringkasanUtama: nextRingkasan,
          pengkinianData: renumbered,
        }),
      });
      if (res.ok) {
        setRingkasan(nextRingkasan);
        setEvents(renumbered);
        onSuccessToast(successMsg);
      } else {
        const err = await res.json().catch(() => null);
        alert(err?.error || 'Gagal menyimpan pengkinian bencana.');
      }
    } catch {
      alert('Terjadi kesalahan jaringan saat menyimpan pengkinian bencana.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRingkasan = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistBencana(ringkasan, events, 'Ringkasan pengkinian bencana berhasil disimpan.');
  };

  const openAddEvent = () => {
    setEditingIndex(null);
    setEventDraft(EMPTY_EVENT);
    setShowEventForm(true);
  };

  const openEditEvent = (globalIdx: number) => {
    const item = events[globalIdx];
    setEditingIndex(globalIdx);
    setEventDraft({
      provinsiLokasi: item.provinsiLokasi || '',
      dampak: item.dampak || '',
      status: item.status || '-',
      isEmergencyStatus: Boolean(item.isEmergencyStatus),
      kondisiMutakhir: item.kondisiMutakhir || '',
      detailLaphar: item.detailLaphar || '',
    });
    setShowEventForm(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDraft.provinsiLokasi.trim()) {
      alert('Provinsi / Lokasi kejadian wajib diisi.');
      return;
    }

    let nextEvents: BencanaPengkinianItem[];
    if (editingIndex !== null) {
      nextEvents = events.map((ev, idx) =>
        idx === editingIndex ? { ...eventDraft, no: idx + 1 } : ev
      );
    } else {
      nextEvents = [{ ...eventDraft, no: 1 }, ...events];
    }

    await persistBencana(
      ringkasan,
      nextEvents,
      editingIndex !== null
        ? 'Kejadian bencana berhasil diperbarui.'
        : 'Kejadian bencana baru berhasil ditambahkan.'
    );
    setShowEventForm(false);
    setEditingIndex(null);
  };

  const handleDeleteEvent = async (globalIdx: number) => {
    const target = events[globalIdx];
    if (!confirm(`Hapus catatan kejadian di "${target.provinsiLokasi}"?`)) return;
    const nextEvents = events.filter((_, idx) => idx !== globalIdx);
    await persistBencana(ringkasan, nextEvents, 'Catatan kejadian bencana dihapus.');
  };

  const totalPages = Math.max(1, Math.ceil(events.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedEvents = events.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#4F83CC]" />
        <span>Memuat data pengkinian bencana...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveRingkasan}
        className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Ringkasan Utama Pengkinian Bencana
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ditampilkan pada tab Timeseries &amp; Pengkinian di detail indikator Jumlah Bencana.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 self-start sm:self-auto"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Check className="h-3.5 w-3.5 shrink-0" />}
            <span>Simpan Ringkasan</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Kejadian Baru</label>
            <input
              type="number"
              min={0}
              value={ringkasan.kejadianBaru}
              onChange={(e) =>
                setRingkasan((prev) => ({ ...prev, kejadianBaru: Number(e.target.value) || 0 }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Pengkinian Data</label>
            <input
              type="number"
              min={0}
              value={ringkasan.pengkinianData}
              onChange={(e) =>
                setRingkasan((prev) => ({ ...prev, pengkinianData: Number(e.target.value) || 0 }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Total Signifikan</label>
            <input
              type="number"
              min={0}
              value={ringkasan.totalKejadianSignifikan}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  totalKejadianSignifikan: Number(e.target.value) || 0,
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Provinsi Terdampak</label>
            <input
              type="number"
              min={0}
              value={ringkasan.provinsiTerdampak}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  provinsiTerdampak: Number(e.target.value) || 0,
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Karhutla</label>
            <input
              type="number"
              min={0}
              value={ringkasan.rekapBencana?.karhutla ?? 0}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  rekapBencana: { ...prev.rekapBencana, karhutla: Number(e.target.value) || 0 },
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Kekeringan</label>
            <input
              type="number"
              min={0}
              value={ringkasan.rekapBencana?.kekeringan ?? 0}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  rekapBencana: { ...prev.rekapBencana, kekeringan: Number(e.target.value) || 0 },
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Banjir</label>
            <input
              type="number"
              min={0}
              value={ringkasan.rekapBencana?.banjir ?? 0}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  rekapBencana: { ...prev.rekapBencana, banjir: Number(e.target.value) || 0 },
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Lainnya</label>
            <input
              type="text"
              value={ringkasan.rekapBencana?.lainnya ?? ''}
              onChange={(e) =>
                setRingkasan((prev) => ({
                  ...prev,
                  rekapBencana: { ...prev.rekapBencana, lainnya: e.target.value },
                }))
              }
              className="h-10 w-full px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Narasi Dominasi Bencana</label>
          <textarea
            rows={2}
            value={ringkasan.narasiDominasi}
            onChange={(e) =>
              setRingkasan((prev) => ({ ...prev, narasiDominasi: e.target.value }))
            }
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-hidden focus:border-[#4F83CC]"
          />
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Daftar Pengkinian Kejadian ({events.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tambah, ubah, atau hapus catatan kejadian bencana harian per lokasi.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddEvent}
            className="h-9 px-4 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors self-start sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Tambah Kejadian</span>
          </button>
        </div>

        {showEventForm && (
          <form onSubmit={handleSaveEvent} className="p-5 bg-slate-50 border-b border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                {editingIndex !== null ? 'Edit Catatan Kejadian' : 'Tambah Catatan Kejadian Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowEventForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Tutup form kejadian"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Provinsi / Lokasi *</label>
                <input
                  type="text"
                  required
                  value={eventDraft.provinsiLokasi}
                  onChange={(e) => setEventDraft((p) => ({ ...p, provinsiLokasi: e.target.value }))}
                  placeholder="Contoh: Kota Subulussalam, Prov. Aceh"
                  className="h-9 w-full px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status Tanggap / Siaga</label>
                <input
                  type="text"
                  value={eventDraft.status}
                  onChange={(e) => setEventDraft((p) => ({ ...p, status: e.target.value }))}
                  placeholder="Contoh: Siaga Darurat TMT ... atau -"
                  className="h-9 w-full px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dampak</label>
                <textarea
                  rows={2}
                  value={eventDraft.dampak}
                  onChange={(e) => setEventDraft((p) => ({ ...p, dampak: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kondisi Mutakhir</label>
                <textarea
                  rows={2}
                  value={eventDraft.kondisiMutakhir}
                  onChange={(e) => setEventDraft((p) => ({ ...p, kondisiMutakhir: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Referensi Laphar</label>
                <input
                  type="text"
                  value={eventDraft.detailLaphar}
                  onChange={(e) => setEventDraft((p) => ({ ...p, detailLaphar: e.target.value }))}
                  placeholder="Contoh: Detail: Entry nomor 5 laphar 27/10/2026"
                  className="h-9 w-full px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                <input
                  type="checkbox"
                  checked={Boolean(eventDraft.isEmergencyStatus)}
                  onChange={(e) =>
                    setEventDraft((p) => ({ ...p, isEmergencyStatus: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>Tandai sebagai Status Darurat (Sorotan Merah)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEventForm(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[#4F83CC] hover:bg-[#3f72bb] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kejadian'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4 w-12">No</th>
                <th className="py-3 px-4">Provinsi / Lokasi</th>
                <th className="py-3 px-4">Dampak</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 w-24 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Belum ada catatan pengkinian kejadian bencana.
                  </td>
                </tr>
              ) : (
                paginatedEvents.map((ev, localIdx) => {
                  const globalIdx = (safePage - 1) * ITEMS_PER_PAGE + localIdx;
                  return (
                    <tr key={`${ev.provinsiLokasi}-${globalIdx}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-500 tabular-nums">
                        {globalIdx + 1}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 max-w-[220px]">
                        <div>{ev.provinsiLokasi}</div>
                        {ev.detailLaphar && (
                          <div className="text-[11px] font-normal text-slate-400 mt-0.5 truncate">
                            {ev.detailLaphar}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-[300px]">
                        <p className="line-clamp-2">{ev.dampak}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            ev.isEmergencyStatus
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ev.status || '-'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditEvent(globalIdx)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer shrink-0"
                            aria-label="Edit kejadian"
                          >
                            <Edit3 className="h-3.5 w-3.5 shrink-0" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(globalIdx)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Hapus kejadian"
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
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Halaman {safePage} dari {totalPages} ({events.length} catatan)
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
};
