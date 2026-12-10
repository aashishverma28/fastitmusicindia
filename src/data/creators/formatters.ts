export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function formatINRPrecise(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatIndianNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN").format(safe);
}

export function formatTimestampMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateCsvContent(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const escape = (val: string | number | null | undefined) => {
    const str = val == null ? "" : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
}

export function openPrintableDocument(title: string, htmlBody: string): void {
  const win = window.open("", "_blank", "noopener,noreferrer,width=900,height=700");
  if (!win) return;
  win.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111; padding: 32px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 6px 0; }
    .sub { color: #555; font-size: 13px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border: 1px solid #ddd; padding: 10px 12px; text-align: left; font-size: 13px; }
    th { background: #f5f5f5; font-weight: 700; }
    .brand { color: #f00a88; font-weight: 800; letter-spacing: 0.04em; font-size: 12px; text-transform: uppercase; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="brand">Fastit Music India • Creator Portal</div>
  ${htmlBody}
  <p class="no-print" style="margin-top:24px;"><button onclick="window.print()" style="padding:8px 16px;font-weight:700;cursor:pointer;">Save as PDF / Print</button></p>
</body>
</html>`);
  win.document.close();
}

export interface ParsedLrcLine {
  timeSeconds: number;
  timeTag: string;
  text: string;
}

export function parseLrcLines(lrc: string): ParsedLrcLine[] {
  const lines = lrc.split(/\r?\n/);
  const parsed: ParsedLrcLine[] = [];
  const regex = /^\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]\s*(.*)$/;
  for (const raw of lines) {
    const match = raw.trim().match(regex);
    if (match) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const ms = match[3] ? Number(match[3].padEnd(3, "0")) / 1000 : 0;
      parsed.push({
        timeSeconds: mins * 60 + secs + ms,
        timeTag: `[${match[1]}:${match[2]}${match[3] ? "." + match[3] : ""}]`,
        text: match[4],
      });
    }
  }
  return parsed.sort((a, b) => a.timeSeconds - b.timeSeconds);
}
