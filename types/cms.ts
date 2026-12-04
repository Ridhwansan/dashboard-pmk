export type CmsCardCategory = 'PKPN' | 'Isu Strategis' | 'RPJMN' | string;

export interface MapPointMarker {
  id: string;
  name: string;
  kabKota?: string;
  provinsi: string;
  lat: number;
  lng: number;
  year?: 2025 | 2026 | number;
  status?: string;
  note?: string;
}

export interface ProvinceAggregateItem {
  provId: string;
  provName: string;
  target?: number;
  realisasi?: number;
  percent?: number;
}

// ---------------------------------------------------------------------------
// Detail Page Sections & Layout Configuration
// ---------------------------------------------------------------------------
export type DetailSectionId =
  | 'superset'
  | 'custom_excel'
  | 'kinerja_chart'
  | 'kendala';

export interface DetailSectionOrderItem {
  id: DetailSectionId;
  name: string;
  order: number;
  enabled: boolean;
}

// ---------------------------------------------------------------------------
// Apache Superset Embed Configuration
// ---------------------------------------------------------------------------
export interface SupersetEmbedConfig {
  enabled: boolean;
  iframeCode?: string;       // Raw snippet iframe pasted by user
  srcUrl: string;            // Extracted direct URL
  url?: string;              // Optional alias for srcUrl
  uuid?: string;             // Extracted Superset UUID (e.g. BQpgLPvgJMo)
  widthPercent: number;      // 50, 75, or 100 (%)
  heightPx: number;          // e.g. 400, 500, 600 (px)
  title?: string;
  updatedAt?: string;        // ISO timestamp log when embed was updated
  sectionOrder?: DetailSectionId[];      // Configurable display order of sections
  sectionSettings?: DetailSectionOrderItem[]; // Detailed section order & enabled flags
}

export interface CmsPillarItem {
  id: string;
  name: string;
  badge?: string;
  description?: string;
  order?: number;
  programCount?: number;
}

// ---------------------------------------------------------------------------
// Custom Excel Table Data (Template Generator & Uploader)
// ---------------------------------------------------------------------------
export interface CustomExcelColumn {
  id: string;
  name: string;              // e.g. "No", "Program atau Komponen", "Indikasi data khusus"
  label?: string;            // Alias for name
  key: string;
  width?: string;
}

export interface CustomExcelTableData {
  id?: string;
  title?: string;
  tableName?: string;        // Alias for title
  description?: string;
  columns: CustomExcelColumn[];
  rows: Record<string, string>[];
  templateFileName?: string;
  templateFileBase64?: string;
  fileName?: string;
  rowCount: number;
  uploadedAt?: string;
  lastUploadedAt?: string;
}

export interface CmsCardItem {
  id: string;
  slug: string;
  pillarId: string;
  category: CmsCardCategory;
  title: string;
  value: string;
  unit?: string;
  status: string;
  target: string;
  percent?: number | null;
  subtext?: string;
  description?: string;
  picKementerian?: string;
  order: number;
  isActive: boolean;
  includeInPdf?: boolean;
  isMilestone?: boolean;
  milestoneContent?: string;
  annualTargets?: unknown;
  monthlyData?: unknown;
  kendalaList?: unknown;
  updateLogs?: unknown;
  supersetEmbed?: SupersetEmbedConfig;
  customExcelTable?: CustomExcelTableData;
  customExcelTables?: CustomExcelTableData[];
  detailSectionOrder?: DetailSectionId[];
}

export type SupportingColumnType = 'TEXT' | 'DECIMAL' | 'BIGINT' | 'DATE';

export interface SupportingDataColumn {
  id: string;
  name: string;
  dataType: SupportingColumnType;
  required: boolean;
  isPrivate: boolean;
}

export interface SupportingDataTemplateItem {
  id: string;
  cardId: string;
  pillarId: string;
  programTitle: string;
  namaData: string;
  namaTabelDwh: string;
  kelompok: string;
  deskripsi?: string;
  columns: SupportingDataColumn[];
  latestRows?: Record<string, string | number | null>[];
  latestFileName?: string;
  latestUploadedAt?: string;
  uploadCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SupportingDataUploadItem {
  id: string;
  templateId: string;
  namaData: string;
  fileName: string;
  uploadedBy: string;
  status: 'Berhasil' | 'Gagal' | string;
  keterangan: string;
  rowCount: number;
  createdAt: string;
}

