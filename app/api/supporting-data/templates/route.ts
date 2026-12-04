import { NextResponse } from 'next/server';
import {
  getSupportingTemplates,
  createSupportingTemplate,
} from '@/lib/supportingDataDb';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { SupportingColumnType, SupportingDataColumn } from '@/types/cms';

const NO_STORE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const VALID_TYPES: SupportingColumnType[] = ['TEXT', 'DECIMAL', 'BIGINT', 'DATE'];
const IDENTIFIER_REGEX = /^[a-z0-9_]+$/;

function validateColumns(raw: unknown): { ok: true; columns: SupportingDataColumn[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'Minimal satu kolom template Excel wajib ditambahkan.' };
  }
  const seen = new Set<string>();
  const cleaned: SupportingDataColumn[] = [];

  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] as Partial<SupportingDataColumn>;
    const name = (c?.name || '').trim().toLowerCase();
    if (!name || !IDENTIFIER_REGEX.test(name)) {
      return {
        ok: false,
        error: `Nama kolom ke-${i + 1} hanya boleh berisi huruf kecil, angka, dan underscore (_).`,
      };
    }
    if (seen.has(name)) {
      return { ok: false, error: `Nama kolom "${name}" duplikat.` };
    }
    seen.add(name);
    const dataType = VALID_TYPES.includes(c?.dataType as SupportingColumnType)
      ? (c.dataType as SupportingColumnType)
      : 'TEXT';
    cleaned.push({
      id: c?.id || `col_${Date.now()}_${i}`,
      name,
      dataType,
      required: Boolean(c?.required),
      isPrivate: Boolean(c?.isPrivate),
    });
  }

  return { ok: true, columns: cleaned };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const pillarId = searchParams.get('pillarId') || undefined;
    const cardId = searchParams.get('cardId') || undefined;
    const includeRows = searchParams.get('includeRows') !== 'false';

    const data = await getSupportingTemplates({ pillarId, cardId, includeRows });
    return NextResponse.json({ success: true, count: data.length, data }, { headers: NO_STORE });
  } catch (error) {
    console.error('API GET /api/supporting-data/templates error:', error);
    return NextResponse.json({ error: 'Gagal memuat daftar data pendukung' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya administrator yang dapat membuat template.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const cardId = String(body.cardId || '').trim();
    const pillarId = String(body.pillarId || '').trim();
    const programTitle = String(body.programTitle || '').trim();
    const namaData = String(body.namaData || '').trim();
    const namaTabelDwh = String(body.namaTabelDwh || '').trim().toLowerCase();
    const kelompok = String(body.kelompok || '').trim();
    const deskripsi = body.deskripsi ? String(body.deskripsi).trim() : '';

    if (!cardId || !pillarId || !programTitle) {
      return NextResponse.json({ error: 'Program wajib dipilih.' }, { status: 400 });
    }
    if (!namaData) {
      return NextResponse.json({ error: 'Nama data wajib diisi.' }, { status: 400 });
    }
    if (!namaTabelDwh || !IDENTIFIER_REGEX.test(namaTabelDwh)) {
      return NextResponse.json(
        { error: 'Nama tabel di Database hanya boleh berisi huruf kecil, angka, dan underscore (_).' },
        { status: 400 }
      );
    }

    const colCheck = validateColumns(body.columns);
    if (!colCheck.ok) {
      return NextResponse.json({ error: colCheck.error }, { status: 400 });
    }

    const created = await createSupportingTemplate({
      cardId,
      pillarId,
      programTitle,
      namaData,
      namaTabelDwh,
      kelompok: kelompok || `pilar_${pillarId}`,
      deskripsi,
      columns: colCheck.columns,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201, headers: NO_STORE });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal membuat template data pendukung';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
