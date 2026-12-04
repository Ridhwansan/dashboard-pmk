import { NextResponse } from 'next/server';
import {
  getSupportingTemplateById,
  updateSupportingTemplate,
  deleteSupportingTemplate,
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

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const item = await getSupportingTemplateById(id);
    if (!item) {
      return NextResponse.json({ error: 'Template data pendukung tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: item }, { headers: NO_STORE });
  } catch (error) {
    console.error('API GET /api/supporting-data/templates/[id] error:', error);
    return NextResponse.json({ error: 'Gagal memuat detail template' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();

    if (body.namaTabelDwh !== undefined) {
      const normalized = String(body.namaTabelDwh).trim().toLowerCase();
      if (!normalized || !IDENTIFIER_REGEX.test(normalized)) {
        return NextResponse.json(
          { error: 'Nama tabel di Database hanya boleh berisi huruf kecil, angka, dan underscore (_).' },
          { status: 400 }
        );
      }
      body.namaTabelDwh = normalized;
    }

    let cleanedColumns: SupportingDataColumn[] | undefined;
    if (body.columns !== undefined) {
      if (!Array.isArray(body.columns) || body.columns.length === 0) {
        return NextResponse.json(
          { error: 'Minimal satu kolom template Excel wajib diisi.' },
          { status: 400 }
        );
      }
      const seen = new Set<string>();
      cleanedColumns = [];
      for (let i = 0; i < body.columns.length; i++) {
        const c = body.columns[i] as Partial<SupportingDataColumn>;
        const name = (c?.name || '').trim().toLowerCase();
        if (!name || !IDENTIFIER_REGEX.test(name)) {
          return NextResponse.json(
            { error: `Nama kolom ke-${i + 1} hanya boleh berisi huruf kecil, angka, dan underscore (_).` },
            { status: 400 }
          );
        }
        if (seen.has(name)) {
          return NextResponse.json({ error: `Nama kolom "${name}" duplikat.` }, { status: 400 });
        }
        seen.add(name);
        cleanedColumns.push({
          id: c?.id || `col_${Date.now()}_${i}`,
          name,
          dataType: VALID_TYPES.includes(c?.dataType as SupportingColumnType)
            ? (c.dataType as SupportingColumnType)
            : 'TEXT',
          required: Boolean(c?.required),
          isPrivate: Boolean(c?.isPrivate),
        });
      }
    }

    const updated = await updateSupportingTemplate(id, {
      cardId: body.cardId,
      pillarId: body.pillarId,
      programTitle: body.programTitle,
      namaData: body.namaData,
      namaTabelDwh: body.namaTabelDwh,
      kelompok: body.kelompok,
      deskripsi: body.deskripsi,
      columns: cleanedColumns,
    });

    return NextResponse.json({ success: true, data: updated }, { headers: NO_STORE });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui template';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }
    const { id } = await context.params;
    await deleteSupportingTemplate(id);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('API DELETE /api/supporting-data/templates/[id] error:', error);
    return NextResponse.json({ error: 'Gagal menghapus template' }, { status: 500 });
  }
}
