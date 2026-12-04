import fs from 'fs';
import path from 'path';
import { prisma } from './prisma';
import {
  SupportingDataColumn,
  SupportingDataTemplateItem,
  SupportingDataUploadItem,
} from '@/types/cms';

const DATA_DIR = path.join(process.cwd(), 'data');
const TEMPLATES_JSON_PATH = path.join(DATA_DIR, 'supportingTemplatesData.json');
const UPLOADS_JSON_PATH = path.join(DATA_DIR, 'supportingUploadsData.json');

function readJsonFile<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore malformed fallback file
  }
  return [];
}

function writeJsonFile<T>(filePath: string, data: T[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error(`Failed to write ${path.basename(filePath)}:`, err);
  }
}

function normalizeTemplateRow(r: {
  id: string;
  cardId: string;
  pillarId: string;
  programTitle: string;
  namaData: string;
  namaTabelDwh: string;
  kelompok: string;
  deskripsi: string | null;
  columns: unknown;
  latestRows: unknown;
  latestFileName: string | null;
  latestUploadedAt: Date | null;
  uploadCount: number;
  createdAt: Date;
  updatedAt: Date;
}): SupportingDataTemplateItem {
  return {
    id: r.id,
    cardId: r.cardId,
    pillarId: r.pillarId,
    programTitle: r.programTitle,
    namaData: r.namaData,
    namaTabelDwh: r.namaTabelDwh,
    kelompok: r.kelompok,
    deskripsi: r.deskripsi || undefined,
    columns: Array.isArray(r.columns) ? (r.columns as SupportingDataColumn[]) : [],
    latestRows: Array.isArray(r.latestRows)
      ? (r.latestRows as Record<string, string | number | null>[])
      : undefined,
    latestFileName: r.latestFileName || undefined,
    latestUploadedAt: r.latestUploadedAt ? r.latestUploadedAt.toISOString() : undefined,
    uploadCount: r.uploadCount ?? 0,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function getSupportingTemplates(filter?: {
  pillarId?: string;
  cardId?: string;
  includeRows?: boolean;
}): Promise<SupportingDataTemplateItem[]> {
  try {
    const where: Record<string, unknown> = {};
    if (filter?.pillarId) where.pillarId = filter.pillarId;
    if (filter?.cardId) where.cardId = filter.cardId;

    const rows = await prisma.supportingDataTemplate.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map((r) => {
      const item = normalizeTemplateRow(r);
      if (filter?.includeRows === false) {
        delete item.latestRows;
      }
      return item;
    });
  } catch {
    const all = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
    return all
      .filter((t) => {
        if (filter?.pillarId && t.pillarId !== filter.pillarId) return false;
        if (filter?.cardId && t.cardId !== filter.cardId) return false;
        return true;
      })
      .map((t) => (filter?.includeRows === false ? { ...t, latestRows: undefined } : t));
  }
}

export async function getSupportingTemplateById(
  id: string
): Promise<SupportingDataTemplateItem | null> {
  try {
    const row = await prisma.supportingDataTemplate.findUnique({ where: { id } });
    return row ? normalizeTemplateRow(row) : null;
  } catch {
    const all = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
    return all.find((t) => t.id === id) || null;
  }
}

export async function createSupportingTemplate(data: {
  cardId: string;
  pillarId: string;
  programTitle: string;
  namaData: string;
  namaTabelDwh: string;
  kelompok: string;
  deskripsi?: string;
  columns: SupportingDataColumn[];
}): Promise<SupportingDataTemplateItem> {
  try {
    const created = await prisma.supportingDataTemplate.create({
      data: {
        cardId: data.cardId,
        pillarId: data.pillarId,
        programTitle: data.programTitle,
        namaData: data.namaData,
        namaTabelDwh: data.namaTabelDwh,
        kelompok: data.kelompok,
        deskripsi: data.deskripsi || null,
        columns: data.columns as unknown as object,
      },
    });
    return normalizeTemplateRow(created);
  } catch (err) {
    // Re-throw unique constraint errors so API returns a clear message
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'P2002'
    ) {
      throw new Error(`Nama tabel di Database "${data.namaTabelDwh}" sudah digunakan.`);
    }
    const all = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
    if (all.some((t) => t.namaTabelDwh === data.namaTabelDwh)) {
      throw new Error(`Nama tabel di Database "${data.namaTabelDwh}" sudah digunakan.`);
    }
    const now = new Date().toISOString();
    const item: SupportingDataTemplateItem = {
      id: `sdt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...data,
      uploadCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    all.unshift(item);
    writeJsonFile(TEMPLATES_JSON_PATH, all);
    return item;
  }
}

/**
 * Remaps existing row keys when a column with the same id is renamed so uploaded data stays intact.
 */
function remapRowsForRenamedColumns(
  existingColumns: SupportingDataColumn[],
  nextColumns: SupportingDataColumn[],
  existingRows?: Record<string, string | number | null>[]
): Record<string, string | number | null>[] | undefined {
  if (!existingRows || existingRows.length === 0) return existingRows;
  const oldById = new Map(existingColumns.map((c) => [c.id, c.name]));
  const renameMap = new Map<string, string>();
  nextColumns.forEach((col) => {
    const prevName = oldById.get(col.id);
    if (prevName && prevName !== col.name) {
      renameMap.set(prevName, col.name);
    }
  });
  if (renameMap.size === 0) return existingRows;

  return existingRows.map((row) => {
    const nextRow: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries(row)) {
      nextRow[renameMap.get(k) || k] = v;
    }
    return nextRow;
  });
}

export async function updateSupportingTemplate(
  id: string,
  patch: {
    cardId?: string;
    pillarId?: string;
    programTitle?: string;
    namaData?: string;
    namaTabelDwh?: string;
    kelompok?: string;
    deskripsi?: string;
    columns?: SupportingDataColumn[];
  }
): Promise<SupportingDataTemplateItem> {
  const existing = await getSupportingTemplateById(id);
  if (!existing) {
    throw new Error('Template data pendukung tidak ditemukan.');
  }

  // Lock namaTabelDwh once at least one upload exists
  const nextNamaTabel =
    existing.uploadCount > 0 ? existing.namaTabelDwh : patch.namaTabelDwh || existing.namaTabelDwh;

  const nextColumns = patch.columns || existing.columns;
  const remappedRows = remapRowsForRenamedColumns(existing.columns, nextColumns, existing.latestRows);

  try {
    const updated = await prisma.supportingDataTemplate.update({
      where: { id },
      data: {
        cardId: patch.cardId ?? existing.cardId,
        pillarId: patch.pillarId ?? existing.pillarId,
        programTitle: patch.programTitle ?? existing.programTitle,
        namaData: patch.namaData ?? existing.namaData,
        namaTabelDwh: nextNamaTabel,
        kelompok: patch.kelompok ?? existing.kelompok,
        deskripsi: patch.deskripsi !== undefined ? patch.deskripsi || null : existing.deskripsi || null,
        columns: nextColumns as unknown as object,
        ...(remappedRows ? { latestRows: remappedRows as unknown as object } : {}),
      },
    });
    return normalizeTemplateRow(updated);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'P2002'
    ) {
      throw new Error(`Nama tabel di Database "${nextNamaTabel}" sudah digunakan.`);
    }
    const all = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
    const idx = all.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Template data pendukung tidak ditemukan.');
    const updated: SupportingDataTemplateItem = {
      ...all[idx],
      cardId: patch.cardId ?? existing.cardId,
      pillarId: patch.pillarId ?? existing.pillarId,
      programTitle: patch.programTitle ?? existing.programTitle,
      namaData: patch.namaData ?? existing.namaData,
      namaTabelDwh: nextNamaTabel,
      kelompok: patch.kelompok ?? existing.kelompok,
      deskripsi: patch.deskripsi !== undefined ? patch.deskripsi : existing.deskripsi,
      columns: nextColumns,
      latestRows: remappedRows,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    writeJsonFile(TEMPLATES_JSON_PATH, all);
    return updated;
  }
}

export async function deleteSupportingTemplate(id: string): Promise<void> {
  try {
    await prisma.supportingDataTemplate.delete({ where: { id } });
  } catch {
    const all = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
    writeJsonFile(
      TEMPLATES_JSON_PATH,
      all.filter((t) => t.id !== id)
    );
    const uploads = readJsonFile<SupportingDataUploadItem>(UPLOADS_JSON_PATH);
    writeJsonFile(
      UPLOADS_JSON_PATH,
      uploads.filter((u) => u.templateId !== id)
    );
  }
}

export async function getSupportingUploads(limit = 50): Promise<SupportingDataUploadItem[]> {
  try {
    const rows = await prisma.supportingDataUpload.findMany({
      orderBy: [{ createdAt: 'desc' }],
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      templateId: r.templateId,
      namaData: r.namaData,
      fileName: r.fileName,
      uploadedBy: r.uploadedBy,
      status: r.status,
      keterangan: r.keterangan,
      rowCount: r.rowCount,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch {
    return readJsonFile<SupportingDataUploadItem>(UPLOADS_JSON_PATH).slice(0, limit);
  }
}

export async function recordSupportingUpload(params: {
  templateId: string;
  namaData: string;
  fileName: string;
  uploadedBy: string;
  status: 'Berhasil' | 'Gagal';
  keterangan: string;
  rows?: Record<string, string | number | null>[];
}): Promise<SupportingDataUploadItem> {
  const rowCount = params.rows?.length ?? 0;
  try {
    const upload = await prisma.supportingDataUpload.create({
      data: {
        templateId: params.templateId,
        namaData: params.namaData,
        fileName: params.fileName,
        uploadedBy: params.uploadedBy,
        status: params.status,
        keterangan: params.keterangan,
        rowCount,
      },
    });

    if (params.status === 'Berhasil' && params.rows) {
      await prisma.supportingDataTemplate.update({
        where: { id: params.templateId },
        data: {
          latestRows: params.rows as unknown as object,
          latestFileName: params.fileName,
          latestUploadedAt: new Date(),
          uploadCount: { increment: 1 },
        },
      });
    }

    return {
      id: upload.id,
      templateId: upload.templateId,
      namaData: upload.namaData,
      fileName: upload.fileName,
      uploadedBy: upload.uploadedBy,
      status: upload.status,
      keterangan: upload.keterangan,
      rowCount: upload.rowCount,
      createdAt: upload.createdAt.toISOString(),
    };
  } catch {
    const now = new Date().toISOString();
    const record: SupportingDataUploadItem = {
      id: `sdu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      templateId: params.templateId,
      namaData: params.namaData,
      fileName: params.fileName,
      uploadedBy: params.uploadedBy,
      status: params.status,
      keterangan: params.keterangan,
      rowCount,
      createdAt: now,
    };
    const uploads = readJsonFile<SupportingDataUploadItem>(UPLOADS_JSON_PATH);
    uploads.unshift(record);
    writeJsonFile(UPLOADS_JSON_PATH, uploads);

    if (params.status === 'Berhasil' && params.rows) {
      const templates = readJsonFile<SupportingDataTemplateItem>(TEMPLATES_JSON_PATH);
      const idx = templates.findIndex((t) => t.id === params.templateId);
      if (idx !== -1) {
        templates[idx] = {
          ...templates[idx],
          latestRows: params.rows,
          latestFileName: params.fileName,
          latestUploadedAt: now,
          uploadCount: (templates[idx].uploadCount || 0) + 1,
          updatedAt: now,
        };
        writeJsonFile(TEMPLATES_JSON_PATH, templates);
      }
    }
    return record;
  }
}
