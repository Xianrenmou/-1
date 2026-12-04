import type {
  LockedLotSnapshot,
  LotEntry,
  LotLibraryData,
  LotLibraryId,
} from '../types/jiaobei';
import { formatLotCore } from '../utils/divinationEngine';
import { BUILTIN_JIAZI_LIBRARY, BUILTIN_JIAZI_SOURCE_LABEL } from './jiaziLots';

export function createEmptyCustomLibrary(name = '我的签库'): LotLibraryData {
  return {
    id: 'custom',
    name,
    source: '',
    readOnly: false,
    items: [],
  };
}

export function cloneBuiltinToCustomLibrary(): LotLibraryData {
  return {
    id: 'custom',
    name: '我的《六十甲子签》',
    source: `底本：${BUILTIN_JIAZI_SOURCE_LABEL}`,
    readOnly: false,
    items: BUILTIN_JIAZI_LIBRARY.items.map((item) => ({ ...item })),
  };
}

export function resolveActiveLibrary(
  activeId: LotLibraryId,
  customLibrary: LotLibraryData | null,
): LotLibraryData {
  if (activeId === 'custom' && customLibrary) {
    return customLibrary;
  }
  return BUILTIN_JIAZI_LIBRARY;
}

export function getPlayableLots(library: LotLibraryData): LotEntry[] {
  return library.items.filter(
    (item) => item.number.trim().length > 0 && item.text.trim().length > 0,
  );
}

export function drawRandomPlayableLot(library: LotLibraryData): LotEntry | null {
  const pool = getPlayableLots(library);
  if (pool.length === 0) return null;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

export function createLockedLotSnapshot(
  library: LotLibraryData,
  entry: LotEntry,
): LockedLotSnapshot {
  const number = formatLotCore(entry.number) || entry.number.trim();
  const libraryName = library.name.trim() || '未命名签库';
  const librarySource = library.source?.trim() || undefined;
  const entrySource = entry.source?.trim() || undefined;

  return {
    libraryId: library.id,
    libraryName,
    librarySource,
    number,
    ganzhi: entry.ganzhi?.trim() || undefined,
    title: entry.title?.trim() || undefined,
    text: entry.text.trim(),
    entrySource,
  };
}

export interface BatchParsedLotItem {
  index: number;
  rawHeader: string;
  number: string;
  ganzhi?: string;
  text: string;
  error?: string;
}

export interface BatchParseResult {
  items: BatchParsedLotItem[];
  validEntries: LotEntry[];
  hasErrors: boolean;
}

/**
 * 解析批量粘贴：
 * 每首第一行写「第 X 签」（可带干支，如「第 1 签 甲子」），后面贴诗文，空一行分隔下一首。
 */
export function parseBatchLotInput(rawInput: string): BatchParseResult {
  const normalized = rawInput.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return { items: [], validEntries: [], hasErrors: false };
  }

  const blocks = normalized.split(/\n[ \t]*\n+/);
  const seenNumbers = new Map<string, number>();
  const items: BatchParsedLotItem[] = [];

  blocks.forEach((block, idx) => {
    const order = idx + 1;
    const lines = block
      .split('\n')
      .map((line) => line.trimEnd())
      .filter((line, lineIdx) => lineIdx === 0 || line.trim().length > 0);

    const rawHeader = (lines[0] ?? '').trim();
    const headerMatch = rawHeader.match(/^第\s*(.+?)\s*[签籤](?:[\s·]+(.+))?$/);
    const bodyLines = lines.slice(1).map((line) => line.trim());
    const text = bodyLines.join('\n').trim();

    if (!headerMatch) {
      items.push({
        index: order,
        rawHeader,
        number: '',
        text,
        error: `第 ${order} 条：第一行需写成「第 X 签」`,
      });
      return;
    }

    const number = formatLotCore(headerMatch[1]);
    const ganzhi = headerMatch[2]?.trim() || undefined;

    if (!number) {
      items.push({
        index: order,
        rawHeader,
        number: '',
        ganzhi,
        text,
        error: `第 ${order} 条：缺少有效签号`,
      });
      return;
    }

    const prevOrder = seenNumbers.get(number);
    if (prevOrder !== undefined) {
      items.push({
        index: order,
        rawHeader,
        number,
        ganzhi,
        text,
        error: `第 ${order} 条（第 ${number} 签）：签号与第 ${prevOrder} 条重复`,
      });
      return;
    }
    seenNumbers.set(number, order);

    if (!text) {
      items.push({
        index: order,
        rawHeader,
        number,
        ganzhi,
        text: '',
        error: `第 ${order} 条（第 ${number} 签）：签诗正文为空`,
      });
      return;
    }

    items.push({
      index: order,
      rawHeader,
      number,
      ganzhi,
      text,
    });
  });

  const hasErrors = items.some((item) => Boolean(item.error));
  const validEntries: LotEntry[] = hasErrors
    ? []
    : items.map((item) => ({
        number: item.number,
        ...(item.ganzhi ? { ganzhi: item.ganzhi } : {}),
        text: item.text,
      }));

  return { items, validEntries, hasErrors };
}
