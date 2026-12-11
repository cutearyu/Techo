export type DateKey = string;
export const MOODS = [
  { emoji: "😞", label: "很低落" },
  { emoji: "🙁", label: "低落" },
  { emoji: "😐", label: "平静" },
  { emoji: "🙂", label: "愉快" },
  { emoji: "😄", label: "很愉快" },
] as const;
export const WEATHER = ["晴", "多云", "阴", "雨", "雪", "其他"] as const;
export const CATEGORIES = [
  "餐饮",
  "交通",
  "购物",
  "居住",
  "娱乐",
  "其他",
] as const;
export interface Actual {
  id: string;
  title: string;
  note: string;
  time: string;
  planId?: string;
}
export interface Meal {
  id: string;
  kind: string;
  text: string;
}
export interface Expense {
  id: string;
  cents: number;
  category: string;
  note: string;
}
export interface Day {
  sources?: { id: string; name: string; text: string; images?: { dataUrl: string; alt: string }[] }[];
  mood: number | null;
  weather: string;
  moodNote: string;
  actual: Actual[];
  meals: Meal[];
  expenses: Expense[];
}
export interface Plan {
  id: string;
  title: string;
  date: DateKey;
  originalDate: DateKey;
  time: string;
  status: "todo" | "done" | "cancelled";
  moves: DateKey[];
}
export interface ImportantDate {
  id: string;
  title: string;
  category: string;
  start: DateKey;
  end: DateKey;
  estimated: boolean;
  yearly: boolean;
  leap: "02-28" | "03-01" | "";
  lead: number | null;
  time: string;
}
export interface ThemeCheck {
  acted: boolean;
  note: string;
  theme: string;
}
export interface Theme {
  title: string;
  note: string;
}
export interface Reminder {
  id: string;
  title: string;
  detail: string;
  kind: "plan" | "date" | "check" | "journal";
}
export interface Store {
  imports?: string[];
  version: 1;
  revision: number;
  timezone: string;
  days: Record<DateKey, Day>;
  plans: Plan[];
  dates: ImportantDate[];
  themes: Record<DateKey, Theme>;
  checks: Record<DateKey, ThemeCheck>;
  reviews: Record<DateKey, { memories: string; growth: string; next: string }>;
  reminder: {
    journal: boolean;
    check: boolean;
    journalTime: string;
    checkTime: string;
  };
  receipts: string[];
}
export function emptyDay(): Day {
  return {
    mood: null,
    weather: "",
    moodNote: "",
    actual: [],
    meals: [],
    expenses: [],
  };
}
export function hasDayContent(day: Day): boolean {
  return Boolean(
    day.sources?.length ||
    day.mood !== null ||
      day.weather ||
      day.moodNote.trim() ||
      day.actual.length ||
      day.meals.length ||
      day.expenses.length,
  );
}
export function putActual(
  data: Store,
  date: DateKey,
  today: DateKey,
  item: Actual,
): void {
  utc(date);
  if (date > today) throw new Error("实际行动只能记录今天或过去");
  if (
    item.planId &&
    Object.values(data.days).some((d) =>
      d.actual.some((a) => a.planId === item.planId && a.id !== item.id),
    )
  )
    throw new Error("这条计划已经记入实际");
  for (const [key, day] of Object.entries(data.days)) {
    day.actual = day.actual.filter((a) => a.id !== item.id);
    if (!hasDayContent(day)) delete data.days[key];
  }
  const day = data.days[date] ?? emptyDay();
  day.actual.push(item);
  data.days[date] = day;
}
function utc(date: DateKey): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("日期格式不正确");
  const d = new Date(date + "T12:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== date)
    throw new Error("日期不存在");
  return d;
}
export function addDays(date: DateKey, delta: number): DateKey {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
export function weekStart(date: DateKey): DateKey {
  const d = utc(date);
  return addDays(date, -((d.getUTCDay() + 6) % 7));
}
export function monthGrid(month: string): DateKey[] {
  const first = month + "-01",
    start = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export function monthShift(month: string, delta: number): string {
  const d = utc(month + "-01");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}
export function localClock(
  timezone: string,
  now = new Date(),
): { date: DateKey; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (name: string) => parts.find((p) => p.type === name)?.value ?? "";
  return {
    date: get("year") + "-" + get("month") + "-" + get("day"),
    time: get("hour") + ":" + get("minute"),
  };
}
export function moneyToCents(value: string): number {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value.trim()))
    throw new Error("请输入大于 0、最多两位小数的金额");
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents <= 0) throw new Error("金额需要大于 0");
  return cents;
}
export function money(cents: number): string {
  return (cents / 100).toFixed(2);
}
export function occurs(event: ImportantDate, date: DateKey): boolean {
  if (!event.yearly) return event.start <= date && date <= event.end;
  const occurrence = yearlyDate(event, date.slice(0, 4));
  return occurrence === date;
}
export function yearlyDate(event: ImportantDate, year: string): DateKey | null {
  const md = event.start.slice(5),
    candidate = year + "-" + md;
  if (md !== "02-29") return candidate;
  const y = Number(year),
    leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return leap ? candidate : event.leap ? year + "-" + event.leap : null;
}
export function monthEvents(
  events: ImportantDate[],
  month: string,
): ImportantDate[] {
  const first = month + "-01",
    last = addDays(monthShift(month, 1) + "-01", -1);
  return events.filter((e) =>
    e.yearly
      ? yearlyDate(e, month.slice(0, 4))?.startsWith(month)
      : e.start <= last && e.end >= first,
  );
}
export function reminders(
  data: Store,
  clock: { date: DateKey; time: string },
): Reminder[] {
  const result: Reminder[] = [],
    today = clock.date;
  for (const p of data.plans)
    if (
      p.status === "todo" &&
      p.time &&
      (p.date < today || (p.date === today && p.time <= clock.time))
    ) {
      result.push({
        id: "plan:" + p.id + ":" + p.date + ":" + p.time,
        title: p.title,
        detail:
          (p.date < today ? "已逾期 · " + p.date : "今日计划") + " " + p.time,
        kind: "plan",
      });
    }
  for (const e of data.dates) {
    if (e.lead === null) continue;
    const candidates = e.yearly
      ? [Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1]
          .map((y) => yearlyDate(e, String(y)))
          .filter((d): d is string => d !== null)
      : [e.start];
    for (const date of candidates) {
      const due = addDays(date, -e.lead),
        end = e.yearly ? date : e.end;
      if (due <= today && today <= end && (due < today || e.time <= clock.time))
        result.push({
          id: "date:" + e.id + ":" + date + ":" + e.lead + ":" + e.time,
          title: e.title,
          detail:
            (e.estimated ? "预计 · " : "") +
            date +
            (e.yearly || e.start === e.end ? "" : " 至 " + e.end),
          kind: "date",
        });
    }
  }
  if (
    data.reminder.check &&
    data.themes[weekStart(today)]?.title &&
    !data.checks[today] &&
    clock.time >= data.reminder.checkTime
  )
    result.push({
      id: "check:" + today,
      title: "今天围绕本周主题行动了吗？",
      detail: "留下一句简短的记录",
      kind: "check",
    });
  if (
    data.reminder.journal &&
    !data.days[today] &&
    clock.time >= data.reminder.journalTime
  )
    result.push({
      id: "journal:" + today,
      title: "给今天留下一页手帐",
      detail: "记录一件小事也很好",
      kind: "journal",
    });
  return result.filter((r) => !data.receipts.includes(r.id));
}
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function expenseCSV(data: Store): string {
  const rows = [
    ["日期", "金额", "分类", "备注"],
    ...Object.entries(data.days)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([date, day]) =>
        day.expenses.map((e) => [date, money(e.cents), e.category, e.note]),
      ),
  ];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
export function emptyStore(timezone = "Asia/Shanghai"): Store {
  return {
    version: 1,
    revision: 0,
    timezone,
    days: {},
    plans: [],
    dates: [],
    themes: {},
    checks: {},
    reviews: {},
    reminder: {
      journal: false,
      check: false,
      journalTime: "21:00",
      checkTime: "21:00",
    },
    receipts: [],
  };
}
export function seed(today: DateKey): Store {
  const d = emptyStore();
  d.days[today] = {
    mood: 3,
    weather: "晴",
    moodNote: "把步子放慢一点，也在向前。",
    actual: [
      {
        id: "sample-actual",
        title: "午后走了一段平时没走过的路",
        note: "发现路边的树叶已经变了颜色。",
        time: "13:30",
      },
    ],
    meals: [
      { id: "sample-meal", kind: "早餐", text: "鸡蛋、吐司和一杯热牛奶" },
    ],
    expenses: [
      { id: "sample-expense", category: "餐饮", cents: 2800, note: "午餐" },
    ],
  };
  for (let i = 1; i < 8; i++)
    d.days[addDays(today, -i)] = {
      ...emptyDay(),
      mood: [3, 2, 4, 3, 1, 2, 3][i - 1],
    };
  d.plans = [
    {
      id: "sample-plan-1",
      title: "读 20 分钟书",
      originalDate: today,
      date: today,
      time: "20:30",
      status: "todo",
      moves: [],
    },
    {
      id: "sample-plan-2",
      title: "给自己做一顿早餐",
      originalDate: today,
      date: today,
      time: "",
      status: "done",
      moves: [],
    },
  ];
  d.themes[weekStart(today)] = {
    title: "把注意力放回自己",
    note: "少一点着急，多一点感受。照顾好每一个普通的日子。",
  };
  const birthday = addDays(today, 4),
    start = addDays(today, 9);
  d.dates = [
    {
      id: "sample-birthday",
      title: "朋友生日（示例）",
      category: "生日",
      start: birthday,
      end: birthday,
      estimated: false,
      yearly: true,
      leap: "",
      lead: 7,
      time: "09:00",
    },
    {
      id: "sample-range",
      title: "留意身体状态（示例）",
      category: "预计生理期",
      start,
      end: addDays(start, 4),
      estimated: true,
      yearly: false,
      leap: "",
      lead: 1,
      time: "09:00",
    },
  ];
  return d;
}
