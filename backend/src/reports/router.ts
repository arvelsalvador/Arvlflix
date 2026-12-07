import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { isSafePublicHttpUrlResolved } from '../netSafety.js';
import { createRateLimiter } from '../streamConcurrency.js';
import {
  problemReportStore,
  type ProblemReport,
  type ReportStatus,
} from './store.js';

export const reportsRouter = Router();

// Max 5 problem reports per 10 minutes per client IP
const reportRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: Math.max(1, Number(process.env.REPORT_RATE_LIMIT_PER_10MIN) || 5),
});

function getClientIp(req: { ip?: string; socket?: { remoteAddress?: string } }): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function checkAdminKey(req: Request, res: Response): boolean {
  const expected = (
    process.env.REPORTS_ADMIN_KEY ||
    process.env.INGEST_KEY ||
    ''
  ).trim();
  if (!expected) {
    res.status(403).json({
      error: 'Admin access is disabled until REPORTS_ADMIN_KEY (or INGEST_KEY) is configured on the backend.',
    });
    return false;
  }
  const provided = (
    req.header('x-admin-key') ||
    req.header('x-ingest-key') ||
    ''
  ).trim();
  if (!provided || !timingSafeMatch(provided, expected)) {
    res.status(401).json({ error: 'Invalid admin key.' });
    return false;
  }
  return true;
}

async function notifyWebhook(report: ProblemReport): Promise<void> {
  const webhookUrl = (process.env.REPORT_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return;
  if (!(await isSafePublicHttpUrlResolved(webhookUrl))) {
    console.warn('[reports:webhook] Skipped unsafe webhook URL');
    return;
  }

  const summaryLines = [
    `**From:** ${report.name}`,
    report.contact ? `**Contact:** ${report.contact}` : null,
    `**Category:** ${report.category}`,
    report.pageUrl ? `**Page:** ${report.pageUrl}` : null,
    '',
    report.message,
  ].filter((line): line is string => line !== null);

  const payload = {
    content: `New ArvlFlix problem report (${report.category})`,
    embeds: [
      {
        title: `Problem Report from ${report.name}`,
        description: summaryLines.join('\n').slice(0, 3800),
        color: 0x2f6bff,
        timestamp: report.createdAt,
        footer: { text: `Report ID: ${report.id}` },
      },
    ],
    report,
  };

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ArvlFlix/1.0',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn(
      '[reports:webhook] Delivery failed:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

interface SubmitReportBody {
  name?: unknown;
  contact?: unknown;
  category?: unknown;
  message?: unknown;
  pageUrl?: unknown;
  pageTitle?: unknown;
  website?: unknown; // honeypot
}

// Public: Submit a problem report
reportsRouter.post(
  '/api/reports',
  (req: Request<unknown, unknown, SubmitReportBody>, res: Response) => {
    const body = req.body ?? {};

    // Silent honeypot drop for automated spam bots
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(201).json({ ok: true, id: 'accepted' });
      return;
    }

    const rate = reportRateLimiter.allow(getClientIp(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: 'You have sent too many reports recently. Please wait a few minutes and try again.',
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : 'other';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const pageUrl = typeof body.pageUrl === 'string' ? body.pageUrl.trim() : '';
    const pageTitle = typeof body.pageTitle === 'string' ? body.pageTitle.trim() : '';

    if (name.length < 1 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name (up to 80 characters).' });
      return;
    }
    if (contact.length > 120) {
      res.status(400).json({ error: 'Contact info must be 120 characters or less.' });
      return;
    }
    if (message.length < 5 || message.length > 2000) {
      res.status(400).json({
        error: 'Please describe the problem (between 5 and 2000 characters).',
      });
      return;
    }

    const report = problemReportStore.createReport({
      name,
      contact,
      category,
      message,
      pageUrl,
      pageTitle,
      userAgent: req.header('user-agent') || '',
    });

    void notifyWebhook(report);

    res.status(201).json({
      ok: true,
      id: report.id,
      createdAt: report.createdAt,
    });
  }
);

// Admin: List reports
reportsRouter.get('/api/reports', (req: Request, res: Response) => {
  if (!checkAdminKey(req, res)) return;
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
  const status: ReportStatus | undefined =
    rawStatus === 'open' || rawStatus === 'resolved' ? rawStatus : undefined;
  const reports = problemReportStore.listReports(status);
  const counts = problemReportStore.getCounts();
  res.setHeader('Cache-Control', 'no-store');
  res.json({ reports, counts });
});

// Admin: Mark report open or resolved
reportsRouter.patch(
  '/api/reports/:id',
  (req: Request<{ id: string }, unknown, { status?: unknown }>, res: Response) => {
    if (!checkAdminKey(req, res)) return;
    const status = req.body?.status;
    if (status !== 'open' && status !== 'resolved') {
      res.status(400).json({ error: 'status must be "open" or "resolved".' });
      return;
    }
    const updated = problemReportStore.updateReportStatus(req.params.id, status);
    if (!updated) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    res.json({ report: updated, counts: problemReportStore.getCounts() });
  }
);

// Admin: Delete a report
reportsRouter.delete('/api/reports/:id', (req: Request<{ id: string }>, res: Response) => {
  if (!checkAdminKey(req, res)) return;
  const deleted = problemReportStore.deleteReport(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  res.json({ ok: true, counts: problemReportStore.getCounts() });
});
