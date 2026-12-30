export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes (""),
 * UTF-8 BOM, and CRLF/LF line endings.
 */
export function parseCsv(input: string): ParsedCsv {
  const text = input.replace(/^\uFEFF/, "").trim();
  if (!text) {
    return { headers: [], rows: [] };
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  const [headers, ...dataRows] = rows;
  return { headers, rows: dataRows };
}

export interface CsvColumnMapping {
  dateCol: string;
  amountCol: string;
  debitCol: string;
  creditCol: string;
  typeCol: string;
  notesCol: string;
  categoryCol: string;
  paymentModeCol: string;
}

export function guessCsvMapping(headers: string[]): CsvColumnMapping {
  const findCol = (patterns: RegExp[]): string =>
    headers.find((h) => patterns.some((p) => p.test(h.trim().toLowerCase()))) ?? "";

  return {
    dateCol: findCol([/^date$/, /txn.*date/, /transaction.*date/, /value.*date/]),
    amountCol: findCol([/^amount$/, /amt/, /^value$/]),
    debitCol: findCol([/debit/, /withdrawal/, /dr$/]),
    creditCol: findCol([/credit/, /deposit/, /cr$/]),
    typeCol: findCol([/^type$/, /txn.*type/, /dr\/cr/]),
    notesCol: findCol([/notes?/, /description/, /narration/, /particulars/, /remarks?/, /memo/]),
    categoryCol: findCol([/category/, /tag/]),
    paymentModeCol: findCol([/payment.*mode/, /mode/, /method/, /channel/]),
  };
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) on text fields
 * and wraps fields properly for RFC-4180 CSV export.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function stringifyCsv(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}
