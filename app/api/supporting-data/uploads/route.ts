import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import {
  getSupportingTemplateById,
  getSupportingUploads,
  recordSupportingUpload,
} from '@/lib/supportingDataDb';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { SupportingDataColumn } from '@/types/cms';

const NO_STORE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

function validateAndCoerceCell(
  rawVal: unknown,
  col: SupportingDataColumn,
  rowIndex: number
): { ok: true; value: string | number | null } | { ok: false; error: string } {
  const isEmpty = rawVal === null || rawVal === undefined || String(rawVal).trim() === '';
  if (isEmpty) {
    if (col.required) {
      return { ok: false, error: `Baris ${rowIndex}: kolom wajib "${col.name}" kosong.` };
    }
    return { ok: true, value: null };
  }

  const str = String(rawVal).trim();

  if (col.dataType === 'BIGINT') {
    const cleaned = str.replace(/\./g, '').replace(/,/g, '');
    if (!/^-?\d+$/.test(cleaned)) {
      return {
        ok: false,
        error: `Baris ${rowIndex}: kolom "${col.name}" (BIGINT) harus berupa bilangan bulat, diterima "${str}".`,
      };
    }
    return { ok: true, value: Number(cleaned) };
  }

  if (col.dataType === 'DECIMAL' || (col.dataType as string) === 'NUMERIC') {
    const normalized = str.includes(',') && !str.includes('.') ? str.replace(',', '.') : str.replace(/,/g, '');
    const num = Number(normalized);
    if (Number.isNaN(num)) {
      return {
        ok: false,
        error: `Baris ${rowIndex}: kolom "${col.name}" (DECIMAL) harus berupa angka desimal, diterima "${str}".`,
      };
    }
    return { ok: true, value: num };
  }

  if (col.dataType === 'DATE') {
    if (rawVal instanceof Date && !Number.isNaN(rawVal.getTime())) {
      return { ok: true, value: rawVal.toISOString().slice(0, 10) };
    }
    if (typeof rawVal === 'number' && rawVal > 20000 && rawVal < 80000) {
      const parsed = XLSX.SSF.parse_date_code(rawVal);
      if (parsed) {
        const yyyy = String(parsed.y).padStart(4, '0');
        const mm = String(parsed.m).padStart(2, '0');
        const dd = String(parsed.d).padStart(2, '0');
        return { ok: true, value: `${yyyy}-${mm}-${dd}` };
      }
    }
    const parsedDate = new Date(str);
    if (Number.isNaN(parsedDate.getTime())) {
      return {
        ok: false,
        error: `Baris ${rowIndex}: kolom "${col.name}" (DATE) bukan tanggal valid, diterima "${str}".`,
      };
    }
    return { ok: true, value: str };
  }

  return { ok: true, value: str };
}

export async function GET() {
  try {
    const data = await getSupportingUploads(100);
    return NextResponse.json({ success: true, count: data.length, data }, { headers: NO_STORE });
  } catch (error) {
    console.error('API GET /api/supporting-data/uploads error:', error);
    return NextResponse.json({ error: 'Gagal memuat riwayat upload' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const formData = await request.formData();
    const templateId = String(formData.get('templateId') || '').trim();
    const file = formData.get('file');

    if (!templateId) {
      return NextResponse.json({ error: 'Tabel data pendukung wajib dipilih.' }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File (.xlsx atau .csv) wajib dipilih.' }, { status: 400 });
    }

    const template = await getSupportingTemplateById(templateId);
    if (!template) {
      return NextResponse.json({ error: 'Template data pendukung tidak ditemukan.' }, { status: 404 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(Buffer.from(arrayBuffer), { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      const failed = await recordSupportingUpload({
        templateId: template.id,
        namaData: template.namaData,
        fileName: file.name,
        uploadedBy: user.name || user.username,
        status: 'Gagal',
        keterangan: 'File tidak memiliki sheet data.',
      });
      return NextResponse.json({ error: failed.keterangan, upload: failed }, { status: 400 });
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

    if (rawMatrix.length === 0) {
      const failed = await recordSupportingUpload({
        templateId: template.id,
        namaData: template.namaData,
        fileName: file.name,
        uploadedBy: user.name || user.username,
        status: 'Gagal',
        keterangan: 'File kosong tanpa baris header.',
      });
      return NextResponse.json({ error: failed.keterangan, upload: failed }, { status: 400 });
    }

    const fileHeaders = (rawMatrix[0] || []).map((h) => String(h || '').trim().toLowerCase());
    const expectedHeaders = template.columns.map((c) => c.name.toLowerCase());
    const missingHeaders = expectedHeaders.filter((h) => !fileHeaders.includes(h));

    if (missingHeaders.length > 0) {
      const keterangan = `Kolom template tidak lengkap: ${missingHeaders.join(', ')}. Gunakan template resmi.`;
      const failed = await recordSupportingUpload({
        templateId: template.id,
        namaData: template.namaData,
        fileName: file.name,
        uploadedBy: user.name || user.username,
        status: 'Gagal',
        keterangan,
      });
      return NextResponse.json({ error: keterangan, upload: failed }, { status: 400 });
    }

    const headerIndexMap = new Map<string, number>();
    fileHeaders.forEach((h, idx) => {
      if (h && !headerIndexMap.has(h)) headerIndexMap.set(h, idx);
    });

    const parsedRows: Record<string, string | number | null>[] = [];
    for (let r = 1; r < rawMatrix.length; r++) {
      const rawRow = rawMatrix[r] || [];
      const hasAnyValue = rawRow.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '');
      if (!hasAnyValue) continue;

      const rowObj: Record<string, string | number | null> = {};
      for (const col of template.columns) {
        const colIdx = headerIndexMap.get(col.name.toLowerCase());
        const cellVal = colIdx !== undefined ? rawRow[colIdx] : null;
        const checked = validateAndCoerceCell(cellVal, col, r + 1);
        if (!checked.ok) {
          const failed = await recordSupportingUpload({
            templateId: template.id,
            namaData: template.namaData,
            fileName: file.name,
            uploadedBy: user.name || user.username,
            status: 'Gagal',
            keterangan: checked.error,
          });
          return NextResponse.json({ error: checked.error, upload: failed }, { status: 400 });
        }
        rowObj[col.name] = checked.value;
      }
      parsedRows.push(rowObj);
    }

    if (parsedRows.length === 0) {
      const keterangan = 'Tidak ada baris data yang terisi di bawah header.';
      const failed = await recordSupportingUpload({
        templateId: template.id,
        namaData: template.namaData,
        fileName: file.name,
        uploadedBy: user.name || user.username,
        status: 'Gagal',
        keterangan,
      });
      return NextResponse.json({ error: keterangan, upload: failed }, { status: 400 });
    }

    const upload = await recordSupportingUpload({
      templateId: template.id,
      namaData: template.namaData,
      fileName: file.name,
      uploadedBy: user.name || user.username,
      status: 'Berhasil',
      keterangan: `${parsedRows.length.toLocaleString('id-ID')} baris berhasil diunggah dan diterapkan.`,
      rows: parsedRows,
    });

    return NextResponse.json({ success: true, data: upload }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error('API POST /api/supporting-data/uploads error:', error);
    return NextResponse.json({ error: 'Gagal memproses file upload data pendukung' }, { status: 500 });
  }
}
