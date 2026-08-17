import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { ReceiptWithCategory } from '@/types/db';
import { IncomeEntry } from './income';
import { ScheduleCSummary } from './scheduleC';
import { formatMoney, formatShortDate } from './format';

// =========================================================================
// CSV export
// =========================================================================

/**
 * Build a flat CSV of every receipt + every income entry for a tax year,
 * suitable for handing off to a CPA or importing into TurboTax / FreshBooks.
 *
 * Two sections concatenated: Income, then Expenses. Both use the same
 * header columns where possible.
 */
export function buildReceiptsCSV(
  year: number,
  receipts: ReceiptWithCategory[],
  income: IncomeEntry[],
): string {
  const rows: string[][] = [];

  rows.push([
    'Section',
    'Date',
    'Vendor / Source',
    'Description',
    'Schedule C Line',
    'Category',
    'Amount',
    'Tax',
    'Business?',
    'Notes',
  ]);

  // Income block
  for (const i of income) {
    rows.push([
      'Income',
      i.received_date,
      i.source_name,
      sourceTypeLabel(i.source_type),
      '1',
      'Gross receipts (Sch C line 1)',
      formatPlain(i.amount_cents),
      '',
      'Yes',
      i.notes ?? '',
    ]);
  }

  // Expenses block
  for (const r of receipts) {
    rows.push([
      'Expense',
      r.txn_date ?? '',
      r.vendor ?? 'Untitled',
      '', // description / line items aren't summarised here
      r.category_line ?? '',
      r.category_name ?? 'Uncategorized',
      formatPlain(r.total_cents ?? 0),
      formatPlain(r.tax_cents ?? 0),
      r.is_business ? 'Yes' : 'No',
      r.notes ?? '',
    ]);
  }

  return rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
}

function escapeCsv(s: string): string {
  if (s == null) return '';
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function formatPlain(cents: number): string {
  return (cents / 100).toFixed(2);
}

function sourceTypeLabel(t: IncomeEntry['source_type']): string {
  switch (t) {
    case '1099_nec':
      return '1099-NEC';
    case '1099_k':
      return '1099-K';
    case 'invoice':
      return 'Invoice';
    case 'cash':
      return 'Cash';
    default:
      return 'Other';
  }
}

/**
 * Save a CSV string to a temp file and open the iOS share sheet.
 */
export async function shareCSV(filename: string, csv: string): Promise<void> {
  const path = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(path, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, {
      mimeType: 'text/csv',
      dialogTitle: 'Share your tax export',
      UTI: 'public.comma-separated-values-text',
    });
  }
}

// =========================================================================
// PDF export — Schedule C-shaped summary
// =========================================================================

/**
 * Generate a printable HTML summary that mirrors the Schedule C layout.
 * Not a faithful reproduction of the IRS form (you can't file this directly),
 * but a one-page PDF an accountant can read at a glance.
 */
export function buildScheduleCHTML(
  summary: ScheduleCSummary,
  receipts: ReceiptWithCategory[],
  income: IncomeEntry[],
): string {
  const incomeRowsHtml = income
    .map(
      (i) => `
      <tr>
        <td>${escapeHtml(i.received_date)}</td>
        <td>${escapeHtml(i.source_name)}</td>
        <td class="t">${formatMoney(i.amount_cents)}</td>
      </tr>`,
    )
    .join('');

  const lineRowsHtml = summary.lines
    .map(
      (l) => `
      <tr>
        <td class="ln">${escapeHtml(l.scheduleCLine)}</td>
        <td>${escapeHtml(l.lineDescription)}${
          l.grossCents !== l.deductibleCents
            ? ` <span class="note">(${Math.round(
                (l.deductibleCents / l.grossCents) * 100,
              )}% of $${formatPlain(l.grossCents)})</span>`
            : ''
        }</td>
        <td class="rc">${l.receiptCount}</td>
        <td class="t">${formatMoney(l.deductibleCents)}</td>
      </tr>`,
    )
    .join('');

  const generated = new Date().toLocaleString('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Schedule C Summary — ${summary.year}</title>
<style>
  @page { margin: 36pt; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Georgia', 'Times New Roman', serif;
    color: #0E1414;
    background: #F5F1E8;
    margin: 0;
    padding: 0;
    font-size: 11pt;
    line-height: 1.45;
  }
  .stamp {
    color: #8B2E1F;
    text-transform: uppercase;
    letter-spacing: 1.2px;
    font-size: 9pt;
    font-weight: 700;
    font-family: -apple-system, system-ui, sans-serif;
  }
  h1 {
    font-size: 28pt;
    margin: 4pt 0 16pt;
    font-weight: 600;
    letter-spacing: -0.5pt;
  }
  h2 {
    font-size: 13pt;
    border-top: 2px solid #0E1414;
    padding-top: 14pt;
    margin-top: 28pt;
    margin-bottom: 12pt;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8pt;
  }
  th, td {
    text-align: left;
    padding: 6pt 8pt;
    border-bottom: 1px solid #D9D2C2;
    vertical-align: top;
    font-family: -apple-system, system-ui, sans-serif;
    font-size: 10pt;
  }
  th {
    font-weight: 600;
    font-size: 9pt;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: #3A3F3F;
    border-bottom-width: 2px;
    border-bottom-color: #0E1414;
  }
  td.t, th.t { text-align: right; font-variant-numeric: tabular-nums; }
  td.ln, th.ln { width: 56pt; color: #7A7F7A; font-size: 9pt; font-variant-numeric: tabular-nums; }
  td.rc, th.rc { text-align: right; width: 72pt; color: #7A7F7A; font-variant-numeric: tabular-nums; }
  .note { color: #7A7F7A; font-size: 9pt; }
  .summary {
    background: #FBF7EE;
    border: 1px solid #D9D2C2;
    border-radius: 6pt;
    padding: 16pt 20pt;
    margin: 20pt 0 24pt;
  }
  .summary-row {
    display: flex;
    justify-content: space-between;
    padding: 4pt 0;
    font-size: 11pt;
  }
  .summary-row.bold {
    font-weight: 600;
    border-top: 1px solid #D9D2C2;
    margin-top: 6pt;
    padding-top: 10pt;
  }
  .summary-row.profit {
    font-weight: 700;
    font-size: 14pt;
    border-top: 2px solid #0E1414;
    margin-top: 10pt;
    padding-top: 12pt;
    color: #8B2E1F;
  }
  .footer {
    color: #7A7F7A;
    font-size: 8pt;
    margin-top: 32pt;
    border-top: 1px solid #D9D2C2;
    padding-top: 10pt;
    font-family: -apple-system, system-ui, sans-serif;
  }
</style>
</head>
<body>
  <div class="stamp">TAX SHOEBOX · TAX YEAR ${summary.year}</div>
  <h1>Schedule C Summary</h1>
  <div class="stamp" style="color:#7A7F7A">Form 1040 · Profit or Loss From Business</div>

  <div class="summary">
    <div class="summary-row">
      <span>Gross receipts (Line 1)</span>
      <span class="t">${formatMoney(summary.grossIncomeCents)}</span>
    </div>
    <div class="summary-row">
      <span>Total expenses (Line 28)</span>
      <span class="t">${formatMoney(summary.totalDeductionsCents)}</span>
    </div>
    <div class="summary-row">
      <span>Vehicle / mileage (Line 9)</span>
      <span class="t">${formatMoney(summary.vehicleDeductionCents)}</span>
    </div>
    <div class="summary-row profit">
      <span>Net profit or (loss)</span>
      <span class="t">${formatMoney(summary.netProfitCents)}</span>
    </div>
  </div>

  <h2>Income (Part I)</h2>
  ${
    income.length === 0
      ? '<p style="color:#7A7F7A;font-size:10pt;">No income recorded for this year.</p>'
      : `<table>
          <thead><tr><th>Date</th><th>Source</th><th class="t">Amount</th></tr></thead>
          <tbody>${incomeRowsHtml}</tbody>
        </table>`
  }

  <h2>Expenses (Part II)</h2>
  ${
    summary.lines.length === 0
      ? '<p style="color:#7A7F7A;font-size:10pt;">No expenses recorded for this year.</p>'
      : `<table>
          <thead>
            <tr>
              <th class="ln">Line</th>
              <th>Category</th>
              <th class="rc">Receipts</th>
              <th class="t">Deductible</th>
            </tr>
          </thead>
          <tbody>
            ${lineRowsHtml}
            ${
              summary.vehicleDeductionCents > 0
                ? `<tr>
                  <td class="ln">9</td>
                  <td>Vehicle (standard mileage)</td>
                  <td class="rc">—</td>
                  <td class="t">${formatMoney(summary.vehicleDeductionCents)}</td>
                </tr>`
                : ''
            }
          </tbody>
        </table>`
  }

  <div class="footer">
    Generated by Tax Shoebox on ${escapeHtml(generated)}.
    This is a working summary, not an official IRS form. Confirm figures
    with your accountant before filing. Meals are reported at 50% per
    IRC §274(n). Standard mileage rate applied for tax year ${summary.year}.
  </div>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render the Schedule C HTML to a PDF and open the iOS share sheet.
 */
export async function generateAndShareScheduleCPDF(
  summary: ScheduleCSummary,
  receipts: ReceiptWithCategory[],
  income: IncomeEntry[],
): Promise<void> {
  const html = buildScheduleCHTML(summary, receipts, income);
  const { uri } = await Print.printToFileAsync({ html, base64: false });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share your Schedule C summary',
      UTI: 'com.adobe.pdf',
    });
  }
}
