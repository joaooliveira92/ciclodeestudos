import type { ImportedTopic, Priority, Round } from '../db/types';
import { dueDates } from './questions';

export const SHEET_NAME = 'Revisões 2025';

/** Zero-based columns of one pass: date, questions, correct. */
const PASSES = [
  { date: 11, total: 12, correct: 13 }, // L, M, N
  { date: 16, total: 18, correct: 19 }, // Q, S, T
  { date: 22, total: 24, correct: 25 }, // W, Y, Z
  { date: 28, total: 30, correct: 31 }, // AC, AE, AF
  { date: 35, total: 37, correct: 38 }, // AJ, AL, AM
];

const PRIORITY: Record<string, Priority> = { ALTA: 'alta', 'MÉD': 'media', BAIXA: 'baixa' };

const text = (cell: unknown) => (typeof cell === 'string' ? cell.trim() : '');

function toDate(cell: unknown): string | null {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  // A date cell that lost its format arrives as Excel's day number.
  if (typeof cell === 'number' && cell > 30000) return new Date(Date.UTC(1899, 11, 30) + cell * 86_400_000).toISOString().slice(0, 10);
  return null;
}

const isCount = (cell: unknown): cell is number => Number.isInteger(cell) && (cell as number) >= 0;

export interface ImportResult {
  topics: ImportedTopic[];
  /** Cells that could not be read, such as "linha 4, R1". */
  problems: string[];
}

/** Reads the rows of the review spreadsheet, header included, as `read-excel-file` returns them. */
export function parseReviewSheet(rows: unknown[][]): ImportResult {
  const header = rows[0] ?? [];
  if (text(header[16]) !== 'R1' || text(header[22]) !== 'R2') {
    throw new Error(`A aba “${SHEET_NAME}” não tem as colunas esperadas (R1 em Q, R2 em W).`);
  }

  const problems: string[] = [];
  const topics: ImportedTopic[] = [];

  rows.slice(1).forEach((row, index) => {
    const name = text(row[1]);
    const hasData = name || toDate(row[11]) || PASSES.some((p) => isCount(row[p.total]));
    if (!hasData) return;

    const rounds: Round[] = PASSES.map((pass, i) => {
      const total = row[pass.total];
      const correct = row[pass.correct];
      const filled = [total, correct].some((c) => c !== null && c !== undefined && c !== '');
      const valid = isCount(total) && isCount(correct) && correct <= total;
      if (filled && !valid) problems.push(`linha ${index + 2}, ${i === 0 ? 'Estudo' : `R${i}`}`);
      return { date: toDate(row[pass.date]), total: valid ? total : null, correct: valid ? correct : null };
    });

    // Keep a review date only where it departs from the schedule, so the rest stays automatic.
    for (let i = 1; i < rounds.length; i++) {
      const sheetDate = rounds[i].date;
      rounds[i].date = null;
      if (sheetDate !== null && dueDates(rounds)[i] !== sheetDate) rounds[i].date = sheetDate;
    }

    topics.push({
      // Column A numbers the rows; it names the ones left without a subject.
      topic: name || `Assunto ${isCount(row[0]) ? row[0] : index + 1}`,
      priority: PRIORITY[text(row[2]).toUpperCase()] ?? null,
      area: text(row[4]),
      rounds,
    });
  });

  return { topics, problems };
}
