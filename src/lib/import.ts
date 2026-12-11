import { addDays, emptyDay, localClock } from './domain.ts';
import type { Store, Day, Plan, ImportantDate } from './domain.ts';

export interface DiaryImport {
  format: 'techo-diary-import';
  version: 1;
  source: { id: string; name: string };
  days: Record<string, Day>;
  plans: Plan[];
  dates: ImportantDate[];
}
type Row = Record<string, unknown>;
function object(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('导入文件的数据结构不正确');
  return value as Row;
}
function text(value: unknown, label: string, max = 4000, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(label + '格式不正确');
  return value;
}
function date(value: unknown): string {
  const result = text(value, '日期', 10, true); addDays(result, 0); return result;
}
function time(value: unknown): string {
  const result = text(value, '时间', 5);
  if (result && !/^([01]\d|2[0-3]):[0-5]\d$/.test(result)) throw new Error('提醒时间不正确');
  return result;
}
function list(value: unknown, max = 500): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error('导入条目数量或格式不正确');
  return value;
}
function id(value: unknown): string { return text(value, '记录标识', 200, true); }
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('布尔字段格式不正确');
  return value;
}
function sourceImage(value: unknown): { dataUrl: string; alt: string } {
  const row = object(value), dataUrl = text(row.dataUrl, '原文照片', 1_500_000, true);
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || match[2].length % 4) throw new Error('照片仅支持内嵌的 PNG、JPEG 或 WebP 图片');
  let bytes: string;
  try { bytes = atob(match[2]); } catch { throw new Error('照片编码不正确'); }
  const valid = match[1] === 'png' ? bytes.startsWith('\x89PNG\r\n\x1a\n')
    : match[1] === 'jpeg' ? bytes.startsWith('\xff\xd8\xff')
    : bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP';
  if (!valid) throw new Error('照片内容与图片格式不符');
  return { dataUrl, alt: text(row.alt, '照片说明', 500, true) };
}
export function parseDiaryImport(raw: string): DiaryImport {
  if (raw.length > 5_000_000) throw new Error('文件超过 5 MB，请按月拆分导入');
  let value: Row;
  try { value = object(JSON.parse(raw.replace(/^\uFEFF/, ''))); } catch { throw new Error('请选择有效的 Techo 日记 JSON 文件'); }
  if (value.format !== 'techo-diary-import' || value.version !== 1) throw new Error('此文件不是 Techo 日记导入文件（版本 1）');
  const source = object(value.source);
  const result: DiaryImport = { format: 'techo-diary-import', version: 1, source: { id: id(source.id), name: text(source.name, '来源名称', 200, true) }, days: {}, plans: [], dates: [] };
  const entries = Object.entries(object(value.days));
  if (!entries.length || entries.length > 366) throw new Error('每次请导入 1 至 366 天记录');
  const seenIds = new Set<string>();
  function unique(key: unknown): string { const result = id(key); if (seenIds.has(result)) throw new Error('文件内有重复记录标识'); seenIds.add(result); return result; }
  for (const [key, item] of entries) {
    date(key); const row = object(item), day = emptyDay();
    if (row.mood !== null && !(Number.isInteger(row.mood) && Number(row.mood) >= 0 && Number(row.mood) <= 4)) throw new Error('心情必须为空或五级心情之一');
    day.mood = row.mood as number | null;
    day.weather = text(row.weather, '天气', 40);
    day.moodNote = text(row.moodNote, '心情记录', 500);
    day.sources = list(row.sources ?? [], 30).map(item => {
      const r = object(item);
      return { id: unique(r.id), name: text(r.name, '原文来源', 200, true), text: text(r.text, '日记原文', 200000, true),
        ...(r.images !== undefined ? { images: list(r.images, 10).map(sourceImage) } : {}) };
    });
    day.actual = list(row.actual).map(item => { const r = object(item); return { id: unique(r.id), title: text(r.title, '实际记录名称', 120, true), note: text(r.note, '实际记录内容', 4000), time: time(r.time), ...(r.planId ? { planId: id(r.planId) } : {}) }; });
    day.meals = list(row.meals).map(item => { const r = object(item); return { id: unique(r.id), kind: text(r.kind, '餐次', 20, true), text: text(r.text, '饮食', 500, true) }; });
    day.expenses = list(row.expenses).map(item => { const r = object(item); if (!Number.isSafeInteger(r.cents) || Number(r.cents) <= 0 || Number(r.cents) > 999999999) throw new Error('开销必须为大于零的整数分'); return { id: unique(r.id), cents: Number(r.cents), category: text(r.category, '开销分类', 40, true), note: text(r.note, '开销备注', 500) }; });
    result.days[key] = day;
  }
  result.plans = list(value.plans ?? []).map(item => {
    const r = object(item); if (!['todo','done','cancelled'].includes(String(r.status))) throw new Error('计划状态不正确');
    return { id: unique(r.id), title: text(r.title, '计划名称', 120, true), date: date(r.date), originalDate: date(r.originalDate), time: time(r.time), status: r.status as Plan['status'], moves: list(r.moves).map(date) };
  });
  result.dates = list(value.dates ?? []).map(item => {
    const r = object(item), start = date(r.start), end = date(r.end), yearly = bool(r.yearly);
    if (end < start || (yearly && end !== start)) throw new Error('重要日期范围不正确');
    if (!['','02-28','03-01'].includes(String(r.leap)) || (yearly && start.endsWith('02-29') && !r.leap)) throw new Error('生日的非闰年规则不正确');
    if (r.lead !== null && ![0,1,3,7].includes(Number(r.lead))) throw new Error('提前提醒天数不正确');
    return { id: unique(r.id), title: text(r.title, '日期名称', 120, true), category: text(r.category, '日期类型', 40, true), start, end, yearly, estimated: bool(r.estimated), leap: r.leap as ImportantDate['leap'], lead: r.lead === null ? null : Number(r.lead), time: time(r.time) };
  });
  const planIds = new Set(result.plans.map(p => p.id));
  for (const day of Object.values(result.days)) for (const actual of day.actual) if (actual.planId && !planIds.has(actual.planId)) throw new Error('实际记录引用了文件中不存在的计划');
  return result;
}

export function mergeDiaryImport(current: Store, incoming: DiaryImport) {
  const next = structuredClone(current);
  const dates = Object.keys(incoming.days).sort();
  const today = localClock(current.timezone).date;
  if (dates.some(d => d > today)) throw new Error('不能把未来日期的内容导入为已发生的日记');
  const report = { days: dates.length, added: 0, skipped: 0, preserved: 0, firstDate: dates[0], lastDate: dates[dates.length - 1] };
  if (next.imports?.includes(incoming.source.id)) {
    report.skipped = Object.values(incoming.days).reduce((n, d) => n + (d.sources?.length ?? 0) + d.actual.length + d.meals.length + d.expenses.length, 0) + incoming.plans.length + incoming.dates.length;
    return { next, report };
  }
  const used = new Set<string>();
  for (const day of Object.values(next.days)) for (const key of ['sources','actual','meals','expenses'] as const) for (const item of day[key] ?? []) used.add(item.id);
  for (const p of next.plans) used.add(p.id);
  for (const d of next.dates) used.add(d.id);
  function append<T extends {id: string}>(target: T[], source: T[]) { for (const item of source) { if (used.has(item.id)) { report.skipped++; continue; } target.push(structuredClone(item)); used.add(item.id); report.added++; } }
  for (const key of dates) {
    const source = incoming.days[key], day = next.days[key] ?? emptyDay();
    // A source already imported is immutable: do not restore user-cleared fields.
    const seenSource = source.sources?.length && source.sources.every(s => used.has(s.id));
    if (seenSource) { report.skipped += (source.sources?.length ?? 0) + source.actual.length + source.meals.length + source.expenses.length; continue; }
    if (day.mood === null) day.mood = source.mood; else if (source.mood !== null && day.mood !== source.mood) report.preserved++;
    for (const field of ['weather','moodNote'] as const) { if (!day[field]) day[field] = source[field]; else if (source[field] && day[field] !== source[field]) report.preserved++; }
    day.sources ??= [];
    append(day.sources, source.sources ?? []); append(day.actual, source.actual); append(day.meals, source.meals); append(day.expenses, source.expenses);
    next.days[key] = day;
  }
  append(next.plans, incoming.plans); append(next.dates, incoming.dates);
  next.imports = [...(next.imports ?? []), incoming.source.id];
  return { next, report };
}
