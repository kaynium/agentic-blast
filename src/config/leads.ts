import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import {
  LeadSchema,
  LeadsFileSchema,
  type Lead,
} from "../types.js";

function parseCsv(content: string): Lead[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error("CSV must have a header row and at least one lead.");
  }

  const headers = splitCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const required = ["id", "email", "name"];
  for (const key of required) {
    if (!headers.includes(key)) {
      throw new Error(`CSV missing required column: ${key}`);
    }
  }

  return lines.slice(1).map((line, i) => {
    const cols = splitCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });
    const parsed = LeadSchema.safeParse({
      id: row.id,
      email: row.email,
      name: row.name,
      company: row.company || undefined,
      url: row.url || undefined,
      notes: row.notes || undefined,
    });
    if (!parsed.success) {
      throw new Error(
        `Invalid CSV lead at row ${i + 2}: ${parsed.error.message}`,
      );
    }
    return parsed.data;
  });
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function loadLeads(path: string): Lead[] {
  const abs = resolve(path);
  const content = readFileSync(abs, "utf8");
  const ext = extname(abs).toLowerCase();

  if (ext === ".csv") {
    return parseCsv(content);
  }

  if (ext === ".yaml" || ext === ".yml" || ext === ".json") {
    const raw = ext === ".json" ? JSON.parse(content) : parseYaml(content);
    if (Array.isArray(raw)) {
      return raw.map((item, i) => {
        const parsed = LeadSchema.safeParse(item);
        if (!parsed.success) {
          throw new Error(
            `Invalid lead at index ${i}: ${parsed.error.message}`,
          );
        }
        return parsed.data;
      });
    }
    return LeadsFileSchema.parse(raw).leads;
  }

  throw new Error(`Unsupported leads file type: ${ext} (use .yaml, .yml, .json, or .csv)`);
}
