import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ReportStatus = 'open' | 'resolved';

export const REPORT_CATEGORIES = [
  'playback',
  'loading',
  'subtitles',
  'missing',
  'bug',
  'other',
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export interface ProblemReport {
  id: string;
  name: string;
  contact: string;
  category: ReportCategory;
  message: string;
  pageUrl: string;
  pageTitle: string;
  userAgent: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CreateReportInput {
  name: string;
  contact?: string;
  category?: string;
  message: string;
  pageUrl?: string;
  pageTitle?: string;
  userAgent?: string;
}

interface PersistedReportsData {
  reports: ProblemReport[];
}

const DEFAULT_DATA_FILE = path.resolve(process.cwd(), 'data', 'problem-reports.json');
const DEFAULT_MAX_REPORTS = 500;

export function normalizeCategory(raw?: string): ReportCategory {
  const lower = (raw || '').trim().toLowerCase();
  if ((REPORT_CATEGORIES as readonly string[]).includes(lower)) {
    return lower as ReportCategory;
  }
  return 'other';
}

export class ProblemReportStore {
  private readonly filePath: string;
  private readonly maxReports: number;
  private reports: ProblemReport[] = [];
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saveInFlight = false;
  private savePending = false;

  constructor(options?: { filePath?: string; maxReports?: number }) {
    this.filePath = options?.filePath ?? DEFAULT_DATA_FILE;
    this.maxReports = Math.max(10, options?.maxReports ?? DEFAULT_MAX_REPORTS);
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedReportsData>;
      if (Array.isArray(parsed.reports)) {
        this.reports = parsed.reports.filter(
          (r): r is ProblemReport =>
            Boolean(r && typeof r.id === 'string' && typeof r.message === 'string')
        );
      }
    } catch (err) {
      console.warn('[reports:store] Failed to load persisted reports, starting fresh:', err);
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveAsync();
    }, 300);
    this.saveTimer.unref?.();
  }

  private async saveAsync(): Promise<void> {
    if (this.saveInFlight) {
      this.savePending = true;
      return;
    }
    this.saveInFlight = true;
    try {
      await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
      const payload: PersistedReportsData = { reports: this.reports };
      await fs.promises.writeFile(this.filePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn('[reports:store] Failed to persist reports:', err);
    } finally {
      this.saveInFlight = false;
      if (this.savePending) {
        this.savePending = false;
        void this.saveAsync();
      }
    }
  }

  public saveNow(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const payload: PersistedReportsData = { reports: this.reports };
      fs.writeFileSync(this.filePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn('[reports:store] Failed to persist reports:', err);
    }
  }

  private pruneToLimit(): void {
    while (this.reports.length > this.maxReports) {
      // Prune oldest resolved report first; fall back to oldest report overall
      let removeIdx = -1;
      for (let i = this.reports.length - 1; i >= 0; i--) {
        if (this.reports[i].status === 'resolved') {
          removeIdx = i;
          break;
        }
      }
      if (removeIdx === -1) {
        removeIdx = this.reports.length - 1;
      }
      this.reports.splice(removeIdx, 1);
    }
  }

  public createReport(input: CreateReportInput): ProblemReport {
    const report: ProblemReport = {
      id: crypto.randomUUID(),
      name: input.name.trim().slice(0, 80),
      contact: (input.contact || '').trim().slice(0, 120),
      category: normalizeCategory(input.category),
      message: input.message.trim().slice(0, 2000),
      pageUrl: (input.pageUrl || '').trim().slice(0, 500),
      pageTitle: (input.pageTitle || '').trim().slice(0, 200),
      userAgent: (input.userAgent || '').trim().slice(0, 300),
      status: 'open',
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };

    // Newest first
    this.reports.unshift(report);
    this.pruneToLimit();
    this.scheduleSave();
    return report;
  }

  public listReports(status?: ReportStatus): ProblemReport[] {
    if (status === 'open' || status === 'resolved') {
      return this.reports.filter((r) => r.status === status);
    }
    return [...this.reports];
  }

  public getCounts(): { total: number; open: number; resolved: number } {
    let open = 0;
    let resolved = 0;
    for (const r of this.reports) {
      if (r.status === 'resolved') resolved += 1;
      else open += 1;
    }
    return { total: this.reports.length, open, resolved };
  }

  public updateReportStatus(id: string, status: ReportStatus): ProblemReport | null {
    const target = this.reports.find((r) => r.id === id);
    if (!target) return null;
    target.status = status;
    target.resolvedAt = status === 'resolved' ? new Date().toISOString() : null;
    this.scheduleSave();
    return target;
  }

  public deleteReport(id: string): boolean {
    const idx = this.reports.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.reports.splice(idx, 1);
    this.scheduleSave();
    return true;
  }
}

export const problemReportStore = new ProblemReportStore();
