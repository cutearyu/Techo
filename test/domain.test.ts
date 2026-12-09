import { test } from "node:test";
import assert from "node:assert/strict";
import {
  moneyToCents,
  money,
  weekStart,
  addDays,
  monthGrid,
  monthEvents,
  occurs,
  localClock,
  reminders,
  emptyStore,
  csvCell,
  expenseCSV,
  putActual,
} from "../src/lib/domain.ts";
import type { ImportantDate } from "../src/lib/domain.ts";

const event: ImportantDate = {
  id: "e",
  title: "生日",
  start: "2024-02-29",
  end: "2024-02-29",
  yearly: true,
  leap: "",
  lead: 1,
  time: "09:00",
  category: "生日",
  estimated: false,
};
test("money is integer cents and rejects invalid precision", () => {
  assert.equal(money(moneyToCents("0.10") + moneyToCents("0.20")), "0.30");
  for (const value of ["0", "-1", "1.001", "1e3", "", "NaN"])
    assert.throws(() => moneyToCents(value));
});
test("calendar date arithmetic crosses years and leap days without local-time drift", () => {
  assert.equal(weekStart("2027-01-01"), "2026-12-28");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2024-02-29", 1), "2024-03-01");
  assert.throws(() => addDays("2026-02-29", 1));
  const grid = monthGrid("2027-01");
  assert.equal(grid.length, 42);
  assert.equal(grid[0], "2026-12-28");
});
test("a date range overlaps both months and includes its endpoints", () => {
  const range = {
    ...event,
    yearly: false,
    start: "2026-12-30",
    end: "2027-01-03",
  };
  assert.equal(monthEvents([range], "2027-01").length, 1);
  assert.equal(occurs(range, "2026-12-30"), true);
  assert.equal(occurs(range, "2027-01-03"), true);
  assert.equal(occurs(range, "2027-01-04"), false);
});
test("leap birthday needs an explicit fallback in non-leap years", () => {
  assert.equal(occurs(event, "2025-02-28"), false);
  assert.equal(occurs({ ...event, leap: "03-01" }, "2025-03-01"), true);
  assert.equal(occurs(event, "2028-02-29"), true);
});
test("account timezone changes clock date but does not mutate stored dates", () => {
  const now = new Date("2026-12-31T18:30:00Z");
  assert.deepEqual(localClock("Asia/Shanghai", now), {
    date: "2027-01-01",
    time: "02:30",
  });
  assert.equal(localClock("America/New_York", now).date, "2026-12-31");
});
test("reminders handle year-boundary advance notice and persisted acknowledgements", () => {
  const data = emptyStore();
  data.dates = [{ ...event, start: "2024-01-02", end: "2024-01-02", lead: 3 }];
  const clock = { date: "2026-12-30", time: "10:00" };
  const first = reminders(data, clock);
  assert.equal(first.length, 1);
  assert.match(first[0].detail, /2027-01-02/);
  data.receipts.push(first[0].id);
  assert.equal(reminders(data, clock).length, 0);
  data.dates[0].lead = null;
  assert.equal(reminders(data, clock).length, 0);
});
test("missing check is not false and a submitted false check suppresses reminder", () => {
  const data = emptyStore(),
    date = "2026-12-09";
  data.themes[weekStart(date)] = { title: "主题", note: "" };
  data.reminder.check = true;
  assert.equal(reminders(data, { date, time: "22:00" }).length, 1);
  data.checks[date] = { acted: false, note: "今天休息", theme: "主题" };
  assert.equal(reminders(data, { date, time: "22:00" }).length, 0);
});
test("CSV preserves punctuation and neutralizes formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
});
test("CSV exports real UTF-8 BOM and row breaks for spreadsheet import", () => {
  const data = emptyStore();
  putActual(data, "2026-12-09", "2026-12-09", {
    id: "a",
    title: "散步",
    note: "",
    time: "",
  });
  data.days["2026-12-09"].expenses.push({
    id: "e",
    cents: 1234,
    category: "其他",
    note: 'a,"b"\n第二行',
  });
  const csv = expenseCSV(data);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.includes('\r\n"2026-12-09","12.34"'));
  assert.ok(csv.includes('"a,""b""\n第二行"'));
});
test("moving an actual record keeps plan history and removes an empty diary day", () => {
  const data = emptyStore();
  data.plans.push({
    id: "p",
    title: "读书",
    date: "2026-12-08",
    originalDate: "2026-12-08",
    time: "",
    status: "todo",
    moves: [],
  });
  const actual = {
    id: "a",
    title: "读完一章",
    note: "",
    time: "",
    planId: "p",
  };
  putActual(data, "2026-12-08", "2026-12-09", actual);
  putActual(data, "2026-12-09", "2026-12-09", actual);
  assert.equal(data.days["2026-12-08"], undefined);
  assert.equal(data.days["2026-12-09"].actual[0].planId, "p");
  assert.equal(data.plans[0].status, "todo");
  assert.equal(data.plans[0].originalDate, "2026-12-08");
  assert.throws(() =>
    putActual(data, "2026-12-09", "2026-12-09", { ...actual, id: "duplicate" }),
  );
  assert.throws(() => putActual(data, "2026-12-10", "2026-12-09", actual));
});
