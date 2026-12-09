/**
 * CSV Parsing & Export utilities for Bravewood Gift Exchange
 * Supports `Staff Name, Department` (auto-skips header rows, handles quoted fields, deduplicates)
 */

export function parseStaffCSV(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  let nameIdx = 0;
  let deptIdx = 1;
  let startRow = 0;

  // Smart header detection: supports both "Staff Name, Department" and "S/N, Full Name, Gender, Department"
  const firstCols = splitCsvLine(lines[0]).map((c) => c.trim());
  const detectedNameIdx = firstCols.findIndex((c) => /^(staff\s*name|full\s*name|name)$/i.test(c));
  const detectedDeptIdx = firstCols.findIndex((c) => /^(dept|department|team)$/i.test(c));

  if (detectedNameIdx !== -1 || detectedDeptIdx !== -1) {
    if (detectedNameIdx !== -1) nameIdx = detectedNameIdx;
    if (detectedDeptIdx !== -1) deptIdx = detectedDeptIdx;
    startRow = 1;
  }

  const parsed = [];
  const seen = new Set();

  for (let i = startRow; i < lines.length && parsed.length < 500; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length === 0) continue;

    const name = (cols[nameIdx] || "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 120);
    const department =
      (cols[deptIdx] || "General").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 100) ||
      "General";

    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    parsed.push({ fullName: name, department });
  }

  return parsed;
}

function splitCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === "," || ch === "\t") && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

/**
 * Prevents CSV / Excel Formula Injection (OWASP CWE-1236) by neutralizing cells
 * starting with =, +, -, @, tab, or carriage return.
 */
export function sanitizeCsvCell(value) {
  const str = String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const safe = /^\s*[=+\-@\t\r|]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportMatchesToCSV(matches, staffMap) {
  const header = ["Giver", "Giver Department", "Receiver", "Receiver Department", "Status", "Received At", "Last Reminded"];
  const rows = matches.map((m) => {
    const giver = staffMap.get(m.giverId);
    const receiver = staffMap.get(m.receiverId);
    return [
      giver?.fullName || "Unknown",
      giver?.department || "",
      receiver?.fullName || "Unknown",
      receiver?.department || "",
      m.status,
      m.receivedAt || "",
      m.lastRemindedAt || "",
    ]
      .map(sanitizeCsvCell)
      .join(",");
  });

  return [header.join(","), ...rows].join("\n");
}

export function downloadTextFile(filename, content, mimeType = "text/csv;charset=utf-8;") {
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
