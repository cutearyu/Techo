"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Sprout,
  Settings2,
  Bell,
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Sun,
  Cloud,
  MoreHorizontal,
  Pencil,
  Trash2,
  Coffee,
  Wallet,
  Sparkles,
  Download,
  LogOut,
  CircleCheck,
  Circle,
  Heart,
  Flag,
  Leaf,
  Menu,
  Clock3,
  AlertCircle,
  Save,
  Gift,
  CalendarHeart,
} from "lucide-react";
import {
  MOODS,
  WEATHER,
  CATEGORIES,
  emptyDay,
  hasDayContent,
  putActual,
  emptyStore,
  seed,
  addDays,
  weekStart,
  monthGrid,
  monthShift,
  localClock,
  moneyToCents,
  money,
  occurs,
  monthEvents,
  reminders,
  expenseCSV,
} from "@/lib/domain";
import type { Store, Day, Plan, ImportantDate } from "@/lib/domain";
import DiaryImporter from './diary-import';
import { mergeDiaryImport } from '@/lib/import';
import type { DiaryImport } from '@/lib/import';

type View = "today" | "calendar" | "week" | "settings";
type Modal = "plan" | "actual" | "meal" | "expense" | "date" | "theme" | null;
const STORAGE = "techo.prototype.v1";
const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const uid = () => crypto.randomUUID();
const shortDate = (date: string) =>
  Number(date.slice(5, 7)) + "月" + Number(date.slice(8)) + "日";
const longDate = (date: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function readStored(key = STORAGE): Store | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as Store;
  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.plans) ||
    !Array.isArray(parsed.dates) ||
    !Array.isArray(parsed.receipts) ||
    !parsed.days ||
    !parsed.checks ||
    !parsed.themes ||
    !parsed.reviews ||
    !parsed.reminder ||
    !Number.isInteger(parsed.revision)
  )
    throw new Error("本地原型数据无法读取，请在设置中重新载入示例。");
  localClock(parsed.timezone);
  return parsed;
}

export default function Journal() {
  const [data, setData] = useState<Store>(emptyStore());
  const [ready, setReady] = useState(false);
  const [hasImportBackup, setHasImportBackup] = useState(false);
  const [today, setToday] = useState("2026-12-09");
  const [date, setDate] = useState("2026-12-09");
  const [month, setMonth] = useState("2026-12");
  const [clock, setClock] = useState({ date: "2026-12-09", time: "00:00" });
  const [view, setView] = useState<View>("today");
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [simulation, setSimulation] = useState("normal");
  const [modal, setModal] = useState<Modal>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [showReminders, setShowReminders] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [authMode, setAuthMode] = useState("signin");
  const [checkActed, setCheckActed] = useState<boolean | null>(null);
  const [checkNote, setCheckNote] = useState("");
  const [confirmation, setConfirmation] = useState<{
    message: string;
    action: () => void;
  } | null>(null);
  const baseline = useRef(0);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const loaded = readStored(),
        initialClock = localClock(loaded?.timezone ?? "Asia/Shanghai");
      const initial = loaded ?? seed(initialClock.date);
      setData(initial);
      baseline.current = initial.revision;
      setHasImportBackup(Boolean(localStorage.getItem(STORAGE + '.before-import')));
      setToday(initialClock.date);
      setDate(initialClock.date);
      setMonth(initialClock.date.slice(0, 7));
      setClock(initialClock);
    } catch (e) {
      setError((e as Error).message);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      const c = localClock(data.timezone);
      setClock(c);
      setToday(c.date);
    };
    tick();
    const timer = setInterval(tick, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ready, data.timezone]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  useEffect(() => {
    const current = data.checks[date];
    setCheckActed(current?.acted ?? null);
    setCheckNote(current?.note ?? "");
  }, [date, data.checks[date]?.acted, data.checks[date]?.note]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!modal && !confirmation) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = dialog.current;
    panel
      ?.querySelector<HTMLElement>("input, textarea, select, button")
      ?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setConfirmation(null);
      }
      if (e.key !== "Tab" || !panel) return;
      const all = Array.from(
        panel.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]",
        ),
      );
      if (!all.length) return;
      if (e.shiftKey && document.activeElement === all[0]) {
        e.preventDefault();
        all[all.length - 1].focus();
      }
      if (!e.shiftKey && document.activeElement === all[all.length - 1]) {
        e.preventDefault();
        all[0].focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [modal, confirmation]);

  const day = data.days[date] ?? emptyDay();
  const week = weekStart(date),
    weekDates = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const theme = data.themes[week];
  const plans = data.plans.filter((p) => p.date === date);
  const due = reminders(data, clock);
  const future = date > today;
  const actualCount = weekDates.reduce(
    (n, d) => n + (data.days[d]?.actual.length ?? 0),
    0,
  );
  const weekExpenses = weekDates.reduce(
    (n, d) =>
      n + (data.days[d]?.expenses.reduce((a, e) => a + e.cents, 0) ?? 0),
    0,
  );
  const review = data.reviews[week] ?? { memories: "", growth: "", next: "" };
  const navigation = [
    { id: "today" as View, name: "今日手帐", icon: BookOpen },
    { id: "calendar" as View, name: "情绪日历", icon: CalendarDays },
    { id: "week" as View, name: "每周回顾", icon: Sprout },
    { id: "settings" as View, name: "我的设置", icon: Settings2 },
  ];

  function update(recipe: (draft: Store) => void) {
    setData((current) => {
      const next = structuredClone(current);
      recipe(next);
      return next;
    });
    setDirty(true);
    setError("");
  }
  function updateDay(recipe: (draft: Day) => void) {
    if (future) return;
    update((d) => {
      const entry = d.days[date] ?? emptyDay();
      recipe(entry);
      if (hasDayContent(entry)) d.days[date] = entry;
      else delete d.days[date];
    });
  }
  function go(next: View) {
    setView(next);
    setMobileMenu(false);
    setShowReminders(false);
  }
  function open(
    kind: Exclude<Modal, null>,
    values: Record<string, string> = {},
  ) {
    setForm({ date, start: date, end: date, time: "", ...values });
    setFormError("");
    setModal(kind);
  }
  function field(name: string, value: string) {
    setForm((f) => ({ ...f, [name]: value }));
  }
  function removePlan(plan: Plan) {
    setConfirmation({
      message: "删除这条计划？已经保存的实际记录会保留。",
      action: () =>
        update((d) => {
          d.plans = d.plans.filter((p) => p.id !== plan.id);
          for (const entry of Object.values(d.days))
            for (const a of entry.actual)
              if (a.planId === plan.id) delete a.planId;
        }),
    });
  }
  function intoActual(plan: Plan) {
    for (const [key, entry] of Object.entries(data.days))
      if (entry.actual.some((a) => a.planId === plan.id)) {
        setNotice("这条计划已经记入 " + shortDate(key) + " 的实际记录");
        return;
      }
    open("actual", { title: plan.title, planId: plan.id, actualDate: today });
  }
  function save() {
    setSaving(true);
    setError("");
    try {
      if (simulation === "failure")
        throw new Error("保存暂时失败，输入已保留。切回正常状态后可以重试。");
      const latest = readStored();
      if (
        simulation === "conflict" ||
        (latest && latest.revision !== baseline.current)
      )
        throw new Error(
          "检测到另一页面的更新，当前输入仍然保留。请先导出当前输入，再重新打开页面比较。",
        );
      const next = { ...data, revision: baseline.current + 1 };
      localStorage.setItem(STORAGE, JSON.stringify(next));
      baseline.current = next.revision;
      setData(next);
      setDirty(false);
      setSavedAt(localClock(data.timezone).time);
      setNotice("已保存到当前浏览器");
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }
  function exportJSON() {
    download(
      "techo-prototype-" + today + ".json",
      JSON.stringify(
        {
          format: "techo-prototype",
          exportedAt: new Date().toISOString(),
          data,
        },
        null,
        2,
      ),
      "application/json",
    );
  }
  function importDiary(incoming: DiaryImport): string {
    if (dirty) throw new Error('请先保存当前更改，再导入日记');
    const latest = readStored();
    if (latest && latest.revision !== baseline.current) throw new Error('另一个页面已更新记录，请刷新后再导入');
    const { next, report } = mergeDiaryImport(data, incoming);
    if (data.imports?.includes(incoming.source.id)) return '这份日记已经导入，没有重复添加。';
    // Write the recovery copy first. Quota/write failures never report success.
    localStorage.setItem(STORAGE + '.before-import', JSON.stringify(data));
    next.revision = baseline.current + 1;
    localStorage.setItem(STORAGE, JSON.stringify(next));
    baseline.current = next.revision; setData(next); setHasImportBackup(true);
    setSavedAt(localClock(next.timezone).time); setDirty(false); setError('');
    setDate(report.firstDate); setMonth(report.firstDate.slice(0, 7));
    return `已导入并保存 ${report.days} 天日记，新增 ${report.added} 条记录。${report.preserved ? `保留 ${report.preserved} 项已有字段。` : ''}可前往情绪日历查看。`;
  }
  function restoreImport() {
    if (dirty) { setNotice('请先保存当前更改'); return; }
    setConfirmation({ message: '恢复到上一次导入前的本地数据？导入后新增的修改会被撤回；请先导出需要保留的内容。', action: () => {
      try {
        const backup = readStored(STORAGE + '.before-import'), latest = readStored();
        if (!backup) throw new Error('没有找到导入前备份');
        if (latest && latest.revision !== baseline.current) throw new Error('另一个页面已更新，请刷新后重试');
        const restored = { ...backup, revision: baseline.current + 1 };
        localStorage.setItem(STORAGE, JSON.stringify(restored)); baseline.current = restored.revision;
        setData(restored); setDirty(false); setNotice('已恢复导入前的数据');
      } catch (e) { setError((e as Error).message); }
    }});
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    try {
      if (
        ["plan", "actual", "date", "theme"].includes(modal ?? "") &&
        !form.title?.trim()
      )
        throw new Error("请填写名称或标题");
      if (modal === "plan") {
        addDays(form.date, 0);
        update((d) => {
          const existing = d.plans.find((p) => p.id === form.id);
          if (existing) {
            if (existing.date !== form.date) existing.moves.push(existing.date);
            existing.title = form.title.trim();
            existing.date = form.date;
            existing.time = form.time;
          } else
            d.plans.push({
              id: uid(),
              title: form.title.trim(),
              date: form.date,
              originalDate: form.date,
              time: form.time,
              status: "todo",
              moves: [],
            });
        });
      }
      if (modal === "actual") {
        const actualDate = form.actualDate || date;
        addDays(actualDate, 0);
        if (actualDate > today) throw new Error("实际行动只能记录今天或过去");
        if (
          form.planId &&
          Object.values(data.days).some((entry) =>
            entry.actual.some(
              (a) => a.planId === form.planId && a.id !== form.id,
            ),
          )
        )
          throw new Error("这条计划已经记入实际");
        const item = {
          id: form.id || uid(),
          title: form.title.trim(),
          note: form.note || "",
          time: form.time || "",
          ...(form.planId ? { planId: form.planId } : {}),
        };
        update((d) => putActual(d, actualDate, today, item));
      }
      if (modal === "meal") {
        if (!form.text?.trim()) throw new Error("写一点吃了什么吧");
        updateDay((d) => {
          d.meals.push({
            id: uid(),
            kind: form.kind || "早餐",
            text: form.text.trim(),
          });
        });
      }
      if (modal === "expense") {
        const cents = moneyToCents(form.amount || "");
        updateDay((d) => {
          d.expenses.push({
            id: uid(),
            cents,
            category: form.category || "餐饮",
            note: form.note || "",
          });
        });
      }
      if (modal === "theme")
        update((d) => {
          d.themes[week] = { title: form.title.trim(), note: form.note || "" };
        });
      if (modal === "date") {
        addDays(form.start, 0);
        const end = form.end || form.start;
        addDays(end, 0);
        if (end < form.start) throw new Error("结束日期不能早于开始日期");
        const yearly = form.yearly === "yes" && form.category === "生日";
        if (yearly && end !== form.start)
          throw new Error("每年重复的生日请使用单日日期");
        if (yearly && form.start.endsWith("02-29") && !form.leap)
          throw new Error("请为 2 月 29 日选择非闰年日期");
        const item: ImportantDate = {
          id: form.id || uid(),
          title: form.title.trim(),
          category: form.category || "自定义",
          start: form.start,
          end,
          estimated: form.estimated === "yes",
          yearly,
          leap: (form.leap || "") as ImportantDate["leap"],
          lead: form.lead && form.lead !== "off" ? Number(form.lead) : null,
          time: form.time || "09:00",
        };
        update((d) => {
          d.dates = [...d.dates.filter((x) => x.id !== item.id), item];
        });
      }
      setModal(null);
      setNotice("已更新，记得保存更改");
    } catch (err) {
      setFormError((err as Error).message);
    }
  }
  function editDate(item: ImportantDate) {
    open("date", {
      id: item.id,
      title: item.title,
      category: item.category,
      start: item.start,
      end: item.end,
      estimated: item.estimated ? "yes" : "",
      yearly: item.yearly ? "yes" : "",
      leap: item.leap,
      lead: item.lead === null ? "off" : String(item.lead),
      time: item.time,
    });
  }
  function submitCheck() {
    if (checkActed === null || !checkNote.trim()) {
      setNotice("选择是否行动，再留下一句话");
      return;
    }
    if (!theme?.title || future) return;
    update((d) => {
      d.checks[date] = {
        acted: checkActed,
        note: checkNote.trim(),
        theme: theme.title,
      };
    });
  }
  function dateCard(item: ImportantDate) {
    return (
      <div className="date-event" key={item.id}>
        <div className={"event-icon " + (item.estimated ? "pink" : "")}>
          {item.category === "生日" ? (
            <Gift size={19} />
          ) : (
            <CalendarHeart size={19} />
          )}
        </div>
        <div className="grow">
          <strong>{item.title}</strong>
          <small>
            {shortDate(item.start)}
            {item.end !== item.start ? "—" + shortDate(item.end) : ""}
            {item.estimated ? " · 预计" : ""}
            {item.yearly ? " · 每年" : ""}
          </small>
        </div>
        <button
          className="icon-button"
          aria-label={"编辑" + item.title}
          onClick={() => editDate(item)}
        >
          <Pencil size={15} />
        </button>
        <button
          className="icon-button subtle"
          aria-label={"删除" + item.title}
          onClick={() =>
            setConfirmation({
              message: "删除这个日期标记和相应提醒？同一天的手帐会保留。",
              action: () =>
                update((d) => {
                  d.dates = d.dates.filter((x) => x.id !== item.id);
                }),
            })
          }
        >
          <Trash2 size={15} />
        </button>
      </div>
    );
  }

  if (!ready)
    return (
      <div className="loading">
        <Sprout size={38} />
        <p>正在打开你的手帐…</p>
      </div>
    );

  return (
    <div className="app-shell">
      <aside className={"sidebar " + (mobileMenu ? "is-open" : "")}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go("today");
          }}
        >
          <span className="brand-mark">
            <Sprout size={26} />
          </span>
          <span>
            Techo<small>成长手帐</small>
          </span>
        </a>
        <div className="sidebar-intro">留住日常，看见成长</div>
        <nav aria-label="主导航">
          {navigation.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              className={"nav-item " + (view === id ? "active" : "")}
              aria-current={view === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon size={20} />
              {name}
              {id === "today" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <Leaf size={25} />
          <p>
            不必每一天都很特别，
            <br />
            每一天都值得被记住。
          </p>
          <span>A LITTLE, EVERY DAY</span>
        </div>
        <button className="account" onClick={() => go("settings")}>
          <span className="avatar">T</span>
          <span>
            我的小小宇宙<small>交互原型 · 本地演示</small>
          </span>
          <Settings2 size={16} />
        </button>
      </aside>
      {mobileMenu && (
        <button
          className="mobile-shade"
          aria-label="关闭导航"
          onClick={() => setMobileMenu(false)}
        />
      )}
      <main className="main">
        <div className="prototype-bar">
          <span>
            <span className="sample-dot" />
              交互原型 · 数据仅保存在当前浏览器
          </span>
          <label>
            状态预览
            <select
              aria-label="原型状态预览"
              value={simulation}
              onChange={(e) => {
                setSimulation(e.target.value);
                setError("");
              }}
            >
              <option value="normal">正常</option>
              <option value="failure">保存失败</option>
              <option value="conflict">编辑冲突</option>
            </select>
          </label>
        </div>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="打开导航"
              onClick={() => setMobileMenu(true)}
            >
              <Menu />
            </button>
            <span>我的手帐</span>
            <span className="divider">/</span>
            <strong>{navigation.find((n) => n.id === view)?.name}</strong>
          </div>
          <div className="top-actions">
            <span className="save-status">
              {dirty
                ? "有未保存的更改"
                : savedAt
                  ? savedAt + " 已保存"
                  : "给日常一点空间"}
            </span>
            <button
              className={"bell-button " + (showReminders ? "selected" : "")}
              aria-label={"今日提醒 " + due.length + " 条"}
              onClick={() => setShowReminders(!showReminders)}
            >
              <Bell size={20} />
              {due.length > 0 && <span>{due.length}</span>}
            </button>
            <span className="mini-avatar">T</span>
          </div>
        </header>
        {showReminders && (
          <section className="reminder-panel card">
            <div className="section-title">
              <h2>
                <Bell size={19} />
                今日提醒
              </h2>
              <button
                className="icon-button"
                aria-label="关闭提醒"
                onClick={() => setShowReminders(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="muted">只在打开手帐时轻轻提醒你。</p>
            {due.length ? (
              due.map((r) => (
                <div className="reminder-row" key={r.id}>
                  <span className="reminder-bullet" />
                  <div className="grow">
                    <strong>{r.title}</strong>
                    <small>{r.detail}</small>
                  </div>
                  <button
                    className="text-button"
                    onClick={() =>
                      update((d) => {
                        d.receipts.push(r.id);
                      })
                    }
                  >
                    已处理
                  </button>
                </div>
              ))
            ) : (
              <div className="empty">
                <CircleCheck />
                <p>暂时没有待处理提醒</p>
              </div>
            )}
          </section>
        )}
        <div className="content">
          {!signedIn ? (
            <section className="auth-card card">
              <span className="brand-mark">
                <Sprout size={32} />
              </span>
              <h1>
                {authMode === "signup"
                  ? "开启你的成长手帐"
                  : authMode === "forgot"
                    ? "找回密码"
                    : "欢迎回到你的手帐"}
              </h1>
              <p>账号界面原型，无需输入真实账号或密码。</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (authMode === "forgot")
                    setNotice("原型状态：重置邮件已发送提示（未实际发送）");
                  else {
                    setSignedIn(true);
                    setNotice("已进入演示，未连接真实账户");
                  }
                }}
              >
                <label>
                  邮箱
                  <input
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="off"
                  />
                </label>
                {authMode !== "forgot" && (
                  <label>
                    密码
                    <input
                      type="password"
                      placeholder="仅用于查看界面"
                      autoComplete="off"
                    />
                  </label>
                )}
                <button className="primary" type="submit">
                  {authMode === "forgot" ? "预览发送结果" : "进入演示手帐"}
                </button>
              </form>
              <div className="auth-links">
                <button
                  onClick={() =>
                    setAuthMode(authMode === "signup" ? "signin" : "signup")
                  }
                >
                  {authMode === "signup" ? "已有账号" : "注册账号"}
                </button>
                <button
                  onClick={() =>
                    setAuthMode(authMode === "forgot" ? "signin" : "forgot")
                  }
                >
                  {authMode === "forgot" ? "返回登录" : "忘记密码"}
                </button>
              </div>
            </section>
          ) : (
            <>
              <section className="page-heading">
                <div>
                  <div className="eyebrow">
                    {view === "today"
                      ? "TODAY, AT YOUR OWN PACE"
                      : view === "calendar"
                        ? "LITTLE DAYS, BIG PICTURE"
                        : view === "week"
                          ? "GROW IN YOUR OWN WAY"
                          : "MAKE IT YOURS"}
                  </div>
                  <h1>
                    {view === "today"
                      ? "把今天，写成自己的样子。"
                      : view === "calendar"
                        ? "每一天，都有自己的颜色。"
                        : view === "week"
                          ? "慢慢来，也是在向前。"
                          : "让手帐更懂你。"}
                  </h1>
                  <p>
                    {view === "today"
                      ? "记录小事，照顾心情。不必完美，真实就好。"
                      : view === "calendar"
                        ? "回看走过的日子，也给未来留一点期待。"
                        : view === "week"
                          ? "回头看看这一周，你已经积累了哪些小小的改变。"
                          : "按自己的节奏记录，保留属于你的每一页。"}
                  </p>
                </div>
                {view === "today" && (
                  <div className="date-control">
                    <button
                      className="icon-button"
                      aria-label="前一天"
                      onClick={() => setDate(addDays(date, -1))}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <input
                      aria-label="记录日期"
                      type="date"
                      value={date}
                      onChange={(e) =>
                        e.target.value && setDate(e.target.value)
                      }
                    />
                    <button
                      className="icon-button"
                      aria-label="后一天"
                      onClick={() => setDate(addDays(date, 1))}
                    >
                      <ChevronRight size={18} />
                    </button>
                    <button
                      className="today-button"
                      onClick={() => setDate(today)}
                    >
                      今天
                    </button>
                  </div>
                )}
              </section>
              {error && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={20} />
                  <span>{error}</span>
                  <button className="text-button" onClick={exportJSON}>
                    导出当前输入
                  </button>
                </div>
              )}

              {view === "today" && (
                <>
                  <section className="theme-banner">
                    <div className="theme-decoration">
                      <Sprout size={115} strokeWidth={0.9} />
                      <span />
                    </div>
                    <div className="theme-label">
                      <Flag size={16} />
                      本周的小主题
                      <span>
                        {shortDate(week)} — {shortDate(addDays(week, 6))}
                      </span>
                    </div>
                    <div className="theme-heading">
                      <div>
                        <h2>{theme?.title || "给这一周，一个温柔的方向"}</h2>
                        <p>
                          {theme?.note ||
                            "写下你这周想关注的一件事，每天回来看看。"}
                        </p>
                      </div>
                      <button
                        className="theme-edit"
                        onClick={() =>
                          open("theme", {
                            title: theme?.title ?? "",
                            note: theme?.note ?? "",
                          })
                        }
                      >
                        <Pencil size={16} />
                        {theme ? "编辑主题" : "设置主题"}
                      </button>
                    </div>
                    <div className="theme-footer">
                      <span>
                        <span className="tiny-dot" />
                        {data.checks[date]
                          ? data.checks[date].acted
                            ? "今天已围绕主题行动"
                            : "今天已 check · 今天没有行动"
                          : future
                            ? "未来的行动，留到那天记录"
                            : "今天还没有 check"}
                      </span>
                      <button
                        onClick={() =>
                          document
                            .getElementById("daily-check")
                            ?.scrollIntoView({
                              behavior: "smooth",
                              block: "center",
                            })
                        }
                      >
                        查看每日 check
                      </button>
                    </div>
                  </section>
                  <section className="mood-card card">
                    <div className="mood-date">
                      <span className="day-number">{date.slice(8)}</span>
                      <div>
                        <strong>{longDate(date)}</strong>
                        <span>
                          {date.slice(0, 4)} ·{" "}
                          {future ? "提前安排的一天" : "今天的心情是什么颜色？"}
                        </span>
                      </div>
                      <label className="weather-select">
                        <Sun size={18} />
                        <select
                          aria-label="天气"
                          disabled={future}
                          value={day.weather}
                          onChange={(e) =>
                            updateDay((d) => {
                              d.weather = e.target.value;
                            })
                          }
                        >
                          <option value="">选天气</option>
                          {WEATHER.map((w) => (
                            <option key={w}>{w}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="mood-picker">
                      {MOODS.map((m, i) => (
                        <button
                          disabled={future}
                          key={m.label}
                          aria-label={m.label}
                          aria-pressed={day.mood === i}
                          className={
                            "mood-option " + (day.mood === i ? "chosen" : "")
                          }
                          onClick={() =>
                            updateDay((d) => {
                              d.mood = d.mood === i ? null : i;
                            })
                          }
                        >
                          <span>{m.emoji}</span>
                          <small>{m.label}</small>
                        </button>
                      ))}
                    </div>
                    <input
                      className="mood-note"
                      aria-label="一句心情记录"
                      placeholder={
                        future
                          ? "先写计划，心情等当天再记录。"
                          : "给此刻的心情，留下一句话…"
                      }
                      disabled={future}
                      value={day.moodNote}
                      maxLength={500}
                      onChange={(e) =>
                        updateDay((d) => {
                          d.moodNote = e.target.value;
                        })
                      }
                    />
                  </section>
                  {!!day.sources?.length && <section className="card source-journal">
                    <div className="section-title"><h2><BookOpen size={19}/>日记原文</h2><span className="soft-label">完整保留</span></div>
                    {day.sources.map(source => <details key={source.id} open>
                      <summary>{source.name}</summary>
                      <div className="source-text">{source.text}</div>
                      {!!source.images?.length && <div className="source-photos" aria-label="原文照片">
                        {source.images.map((photo, index) => <figure key={index}>
                          <img src={photo.dataUrl} alt={photo.alt} loading="lazy" decoding="async"/>
                          <figcaption>{photo.alt}</figcaption>
                        </figure>)}
                      </div>}
                    </details>)}
                  </section>}
                  <div className="two-column">
                    <section className="card daily-plans">
                      <div className="section-title">
                        <h2>
                          <CircleCheck size={19} />
                          今天的计划
                        </h2>
                        <span className="count-badge">
                          {plans.filter((p) => p.status === "done").length} /{" "}
                          {plans.filter((p) => p.status !== "cancelled").length}
                        </span>
                      </div>
                      <p className="section-description">
                        给今天留一点方向，也留一点空白。
                      </p>
                      <div className="plan-list">
                        {plans.length ? (
                          plans.map((p) => (
                            <div className={"plan-row " + p.status} key={p.id}>
                              <button
                                className="check-button"
                                aria-label={
                                  p.status === "done"
                                    ? "取消完成：" + p.title
                                    : "完成：" + p.title
                                }
                                aria-pressed={p.status === "done"}
                                onClick={() =>
                                  update((d) => {
                                    const item = d.plans.find(
                                      (x) => x.id === p.id,
                                    )!;
                                    item.status =
                                      item.status === "done" ? "todo" : "done";
                                  })
                                }
                              >
                                {p.status === "done" ? (
                                  <CircleCheck size={22} />
                                ) : (
                                  <Circle size={22} />
                                )}
                              </button>
                              <div className="grow">
                                <strong>{p.title}</strong>
                                <small>
                                  {p.status === "cancelled"
                                    ? "已取消"
                                    : p.time
                                      ? p.time
                                      : "按自己的节奏"}
                                  {p.moves.length > 0
                                    ? " · 原计划 " + shortDate(p.originalDate)
                                    : ""}
                                </small>
                                {p.status === "done" && (
                                  <button
                                    className="record-link"
                                    onClick={() => intoActual(p)}
                                  >
                                    记入实际
                                  </button>
                                )}
                              </div>
                              <button
                                className="icon-button"
                                aria-label={"编辑计划" + p.title}
                                onClick={() =>
                                  open("plan", {
                                    ...p,
                                    time: p.time,
                                    moves: "",
                                    originalDate: p.originalDate,
                                  })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                className="icon-button subtle"
                                aria-label={"删除计划" + p.title}
                                onClick={() => removePlan(p)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ))
                        ) : (
                          <div className="empty compact">
                            <CircleCheck />
                            <p>今天还没有计划</p>
                            <small>只写一件最想做的事，也很好。</small>
                          </div>
                        )}
                      </div>
                      <button className="add-row" onClick={() => open("plan")}>
                        <Plus size={17} />
                        添加一个小计划
                      </button>
                    </section>
                    <section className="card actual-card">
                      <div className="section-title">
                        <h2>
                          <BookOpen size={19} />
                          实际发生
                        </h2>
                        <span className="soft-label">真实的今天</span>
                      </div>
                      <p className="section-description">
                        计划之外的小事，也值得被记下来。
                      </p>
                      <div className="actual-list">
                        {day.actual.length ? (
                          day.actual.map((a) => (
                            <article className="actual-row" key={a.id}>
                              <div className="timeline-dot" />
                              <div className="grow">
                                <div className="actual-meta">
                                  {a.time || "今日"}
                                  {a.planId && <span>来自计划</span>}
                                </div>
                                <h3>{a.title}</h3>
                                {a.note && <p>{a.note}</p>}
                              </div>
                              <button
                                className="icon-button"
                                aria-label={"编辑实际记录" + a.title}
                                onClick={() =>
                                  open("actual", {
                                    ...a,
                                    planId: a.planId ?? "",
                                    actualDate: date,
                                  })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                className="icon-button subtle"
                                aria-label={"删除实际记录" + a.title}
                                onClick={() =>
                                  setConfirmation({
                                    message:
                                      "删除这条实际记录？关联计划的状态会保留。",
                                    action: () =>
                                      updateDay((d) => {
                                        d.actual = d.actual.filter(
                                          (x) => x.id !== a.id,
                                        );
                                      }),
                                  })
                                }
                              >
                                <Trash2 size={15} />
                              </button>
                            </article>
                          ))
                        ) : (
                          <div className="empty compact">
                            <BookOpen />
                            <p>
                              {future ? "这一天还没到来" : "今天发生了什么？"}
                            </p>
                            <small>
                              {future
                                ? "先留一点期待，实际发生后再来记录。"
                                : "完成的事、遇到的人、想记住的瞬间。"}
                            </small>
                          </div>
                        )}
                      </div>
                      <button
                        className="add-row"
                        disabled={future}
                        onClick={() => open("actual")}
                      >
                        <Plus size={17} />
                        记下一件事
                      </button>
                    </section>
                  </div>
                  <div className="two-column small-cards">
                    <section className="card">
                      <div className="section-title">
                        <h2>
                          <Coffee size={19} />
                          好好吃饭
                        </h2>
                        <button
                          className="icon-button"
                          disabled={future}
                          aria-label="添加饮食"
                          onClick={() => open("meal")}
                        >
                          <Plus size={19} />
                        </button>
                      </div>
                      {day.meals.length ? (
                        day.meals.map((m) => (
                          <div className="meal-row" key={m.id}>
                            <span className="meal-kind">{m.kind}</span>
                            <p>{m.text}</p>
                            <button
                              className="icon-button subtle"
                              aria-label={"删除饮食" + m.text}
                              onClick={() =>
                                updateDay((d) => {
                                  d.meals = d.meals.filter(
                                    (x) => x.id !== m.id,
                                  );
                                })
                              }
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="empty-text">今天吃了什么暖心的食物？</p>
                      )}
                    </section>
                    <section className="card">
                      <div className="section-title">
                        <h2>
                          <Wallet size={19} />
                          日常开销
                        </h2>
                        <strong className="money">
                          ¥{" "}
                          {money(day.expenses.reduce((n, e) => n + e.cents, 0))}
                        </strong>
                      </div>
                      {day.expenses.map((e) => (
                        <div className="expense-row" key={e.id}>
                          <span className="expense-category">{e.category}</span>
                          <span className="grow muted">
                            {e.note || "一笔开销"}
                          </span>
                          <strong>¥ {money(e.cents)}</strong>
                          <button
                            className="icon-button subtle"
                            aria-label={"删除开销" + e.note}
                            onClick={() =>
                              updateDay((d) => {
                                d.expenses = d.expenses.filter(
                                  (x) => x.id !== e.id,
                                );
                              })
                            }
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                      <button
                        className="add-row compact-add"
                        disabled={future}
                        onClick={() => open("expense")}
                      >
                        <Plus size={16} />
                        记一笔
                      </button>
                    </section>
                  </div>
                  <section className="card check-card" id="daily-check">
                    <div>
                      <div className="section-title">
                        <h2>
                          <Sparkles size={19} />
                          今天，靠近本周主题了吗？
                        </h2>
                        <span className="soft-label">
                          {data.checks[date] ? "已 check" : "未 check"}
                        </span>
                      </div>
                      <p className="section-description">
                        {theme?.title
                          ? "一点行动，一句记录。没有行动的一天，也可以诚实写下。"
                          : "先设置本周主题，再回来留下一句行动记录。"}
                      </p>
                    </div>
                    <div className="check-form">
                      <div className="segmented">
                        <button
                          disabled={future || !theme?.title}
                          aria-pressed={checkActed === true}
                          className={checkActed === true ? "selected" : ""}
                          onClick={() => setCheckActed(true)}
                        >
                          <Check size={16} />
                          有行动
                        </button>
                        <button
                          disabled={future || !theme?.title}
                          aria-pressed={checkActed === false}
                          className={checkActed === false ? "selected" : ""}
                          onClick={() => setCheckActed(false)}
                        >
                          今天没有
                        </button>
                      </div>
                      <input
                        aria-label="每日主题一句记录"
                        maxLength={500}
                        disabled={future || !theme?.title}
                        placeholder="比如：饭后放下手机，散步了十五分钟。"
                        value={checkNote}
                        onChange={(e) => setCheckNote(e.target.value)}
                      />
                      <button
                        className="primary small"
                        disabled={future || !theme?.title}
                        onClick={submitCheck}
                      >
                        {data.checks[date] ? "更新 check" : "完成 check"}
                      </button>
                    </div>
                  </section>
                  <div className="page-footnote">
                    <Leaf size={15} />
                    <span>今天只记录一点点，也是在认真生活。</span>
                    {data.days[date] && (
                      <button
                        onClick={() =>
                          setConfirmation({
                            message:
                              "删除这一天的日记、饮食、实际事情和开销？计划、重要日期和主题 check 都会保留。",
                            action: () =>
                              update((d) => {
                                delete d.days[date];
                              }),
                          })
                        }
                      >
                        删除当天日记
                      </button>
                    )}
                  </div>
                </>
              )}

              {view === "calendar" && (
                <div className="calendar-layout">
                  <section className="card calendar-card">
                    <div className="calendar-toolbar">
                      <h2>
                        {month.slice(0, 4)} 年{" "}
                        <span>{Number(month.slice(5))} 月</span>
                      </h2>
                      <div className="button-group">
                        <button
                          className="icon-button"
                          aria-label="上个月"
                          onClick={() => setMonth(monthShift(month, -1))}
                        >
                          <ChevronLeft size={19} />
                        </button>
                        <button
                          className="text-button"
                          onClick={() => {
                            setMonth(today.slice(0, 7));
                            setDate(today);
                          }}
                        >
                          本月
                        </button>
                        <button
                          className="icon-button"
                          aria-label="下个月"
                          onClick={() => setMonth(monthShift(month, 1))}
                        >
                          <ChevronRight size={19} />
                        </button>
                      </div>
                    </div>
                    <div className="calendar-legend">
                      <span>🙂 当日心情</span>
                      <span>
                        <i className="legend-dot orange" />
                        重要日期
                      </span>
                      <span>
                        <i className="legend-dot green" />
                        有计划
                      </span>
                    </div>
                    <div className="calendar-weekdays">
                      {WEEKDAYS.map((d) => (
                        <span key={d}>周{d}</span>
                      ))}
                    </div>
                    <div className="calendar-grid">
                      {monthGrid(month).map((key) => {
                        const entry = data.days[key],
                          mood =
                            entry?.mood === null || entry?.mood === undefined
                              ? null
                              : MOODS[entry.mood],
                          dates = data.dates.filter((e) => occurs(e, key)),
                          count = data.plans.filter(
                            (p) => p.date === key && p.status !== "cancelled",
                          ).length;
                        return (
                          <button
                            key={key}
                            aria-label={
                              key +
                              (mood ? " " + mood.label : " 未记心情") +
                              (dates.length ? " 有重要日期" : "") +
                              (count ? " " + count + " 项计划" : "")
                            }
                            aria-pressed={date === key}
                            className={
                              "calendar-cell " +
                              (!key.startsWith(month) ? "outside " : "") +
                              (key === today ? "is-today " : "") +
                              (key === date ? "is-selected" : "")
                            }
                            onClick={() => setDate(key)}
                          >
                            <span className="calendar-day">
                              {Number(key.slice(8))}
                              {key === today && <small>今天</small>}
                            </span>
                            <span className="calendar-mood" aria-hidden="true">
                              {mood?.emoji || ""}
                            </span>
                            <span className="calendar-markers">
                              {dates.length > 0 && (
                                <span className="calendar-event-label">
                                  {dates[0].estimated
                                    ? "预计"
                                    : dates[0].category}
                                </span>
                              )}
                              {count > 0 && (
                                <span className="plan-count">{count} 项</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <aside className="calendar-side">
                    <section className="card">
                      <div className="section-title">
                        <h2>{shortDate(date)}</h2>
                        <span className="soft-label">
                          {day.mood === null
                            ? "未记心情"
                            : MOODS[day.mood].emoji +
                              " " +
                              MOODS[day.mood].label}
                        </span>
                      </div>
                      <p className="muted">
                        {plans.length} 项计划 · {day.actual.length} 条实际记录
                      </p>
                      {plans.slice(0, 3).map((p) => (
                        <div className="mini-plan" key={p.id}>
                          {p.status === "done" ? (
                            <CircleCheck size={16} />
                          ) : (
                            <Circle size={16} />
                          )}
                          <span>{p.title}</span>
                        </div>
                      ))}
                      {data.dates.filter((e) => occurs(e, date)).map(dateCard)}
                      <button
                        className="secondary full"
                        onClick={() => go("today")}
                      >
                        打开这一天的手帐
                      </button>
                    </section>
                    <section className="card">
                      <div className="section-title">
                        <h2>
                          <CalendarHeart size={18} />
                          本月要注意
                        </h2>
                        <button
                          className="icon-button"
                          aria-label="添加重要日期"
                          onClick={() => open("date")}
                        >
                          <Plus size={19} />
                        </button>
                      </div>
                      {monthEvents(data.dates, month).length ? (
                        monthEvents(data.dates, month)
                          .sort((a, b) =>
                            a.start.slice(5).localeCompare(b.start.slice(5)),
                          )
                          .map(dateCard)
                      ) : (
                        <div className="empty compact">
                          <CalendarHeart />
                          <p>给这个月留一点期待</p>
                          <small>生日、节气，或需要关照自己的日子。</small>
                        </div>
                      )}
                      <button className="add-row" onClick={() => open("date")}>
                        <Plus size={17} />
                        标记一个日期
                      </button>
                    </section>
                    <div className="calendar-note">
                      <Leaf size={20} />
                      <p>
                        没写下来的日子，
                        <br />
                        也有好好生活的痕迹。
                      </p>
                    </div>
                  </aside>
                </div>
              )}

              {view === "week" && (
                <>
                  <div className="week-navigation">
                    <button
                      className="icon-button"
                      aria-label="上一周"
                      onClick={() => setDate(addDays(week, -7))}
                    >
                      <ChevronLeft />
                    </button>
                    <strong>
                      {shortDate(week)} — {shortDate(addDays(week, 6))}
                    </strong>
                    <button
                      className="icon-button"
                      aria-label="下一周"
                      onClick={() => setDate(addDays(week, 7))}
                    >
                      <ChevronRight />
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setDate(today)}
                    >
                      本周
                    </button>
                  </div>
                  <section className="theme-banner week-theme">
                    <div className="theme-label">
                      <Flag size={16} />
                      这一周的方向
                    </div>
                    <div className="theme-heading">
                      <div>
                        <h2>{theme?.title || "还没有设置本周主题"}</h2>
                        <p>
                          {theme?.note ||
                            "给自己一个关注的方向，不必是很大的目标。"}
                        </p>
                      </div>
                      <button
                        className="theme-edit"
                        onClick={() =>
                          open("theme", {
                            title: theme?.title || "",
                            note: theme?.note || "",
                          })
                        }
                      >
                        <Pencil size={16} />
                        {theme ? "编辑" : "设置主题"}
                      </button>
                    </div>
                  </section>
                  <div className="week-stats">
                    <div>
                      <small>留下记录</small>
                      <strong>
                        {weekDates.filter((d) => data.days[d]).length}
                        <span>天</span>
                      </strong>
                    </div>
                    <div>
                      <small>完成主题 check</small>
                      <strong>
                        {weekDates.filter((d) => data.checks[d]).length}
                        <span>天</span>
                      </strong>
                    </div>
                    <div>
                      <small>围绕主题行动</small>
                      <strong>
                        {
                          weekDates.filter(
                            (d) => data.checks[d]?.acted === true,
                          ).length
                        }
                        <span>天</span>
                      </strong>
                    </div>
                    <div>
                      <small>这一周的开销</small>
                      <strong>
                        <span>¥ </span>
                        {money(weekExpenses)}
                      </strong>
                    </div>
                  </div>
                  <section className="card">
                    <div className="section-title">
                      <h2>七天的小脚印</h2>
                      <span className="muted">点击某一天，查看完整手帐</span>
                    </div>
                    <div className="week-days">
                      {weekDates.map((key, i) => (
                        <button
                          key={key}
                          onClick={() => {
                            setDate(key);
                            go("today");
                          }}
                          className={
                            "week-day " + (key === today ? "current" : "")
                          }
                        >
                          <span>周{WEEKDAYS[i]}</span>
                          <small>{shortDate(key)}</small>
                          <div className="week-emoji">
                            {data.days[key]?.mood !== undefined &&
                            data.days[key].mood !== null
                              ? MOODS[data.days[key].mood!].emoji
                              : "·"}
                          </div>
                          <strong>
                            {data.checks[key]
                              ? data.checks[key].acted
                                ? "有行动"
                                : "今天没有"
                              : key > today
                                ? "未到来"
                                : "未 check"}
                          </strong>
                          <p>
                            {data.checks[key]?.note ||
                              (key > today ? "留一点期待" : "留白也没关系")}
                          </p>
                          {data.checks[key]?.theme &&
                            data.checks[key].theme !== theme?.title && (
                              <small>当时主题：{data.checks[key].theme}</small>
                            )}
                        </button>
                      ))}
                    </div>
                  </section>
                  <div className="two-column">
                    <section className="card">
                      <div className="section-title">
                        <h2>原本的计划</h2>
                        <span className="soft-label">保留原定日期</span>
                      </div>
                      {data.plans
                        .filter((p) => weekDates.includes(p.originalDate))
                        .map((p) => (
                          <div className="review-row" key={p.id}>
                            <span>{shortDate(p.originalDate)}</span>
                            <strong>{p.title}</strong>
                            <small>
                              {p.date !== p.originalDate
                                ? "改期至 " + shortDate(p.date)
                                : p.status === "done"
                                  ? "已完成"
                                  : p.status === "cancelled"
                                    ? "已取消"
                                    : "待做"}
                            </small>
                          </div>
                        ))}
                      {!data.plans.some((p) =>
                        weekDates.includes(p.originalDate),
                      ) && <p className="empty-text">这一周没有预期计划</p>}
                    </section>
                    <section className="card">
                      <div className="section-title">
                        <h2>实际的收获</h2>
                        <span className="soft-label">{actualCount} 条记录</span>
                      </div>
                      {weekDates.flatMap((key) =>
                        (data.days[key]?.actual ?? []).map((a) => (
                          <div className="review-row" key={a.id}>
                            <span>{shortDate(key)}</span>
                            <strong>{a.title}</strong>
                            <small>{a.planId ? "关联计划" : "临时行动"}</small>
                          </div>
                        )),
                      )}
                      {!actualCount && (
                        <p className="empty-text">
                          一些计划外的小事，也值得记住。
                        </p>
                      )}
                    </section>
                  </div>
                  <section className="card reflection-card">
                    <div className="section-title">
                      <h2>
                        <Pencil size={19} />
                        写给这一周的自己
                      </h2>
                      <span className="soft-label">慢慢写，不着急</span>
                    </div>
                    {[
                      {
                        key: "memories" as const,
                        label: "本周值得记住的事",
                        placeholder:
                          "一个瞬间、一段对话，或一件让你微笑的小事…",
                      },
                      {
                        key: "growth" as const,
                        label: "我的小收获",
                        placeholder: "这一周，我发现自己…",
                      },
                      {
                        key: "next" as const,
                        label: "下周想尝试的一件事",
                        placeholder: "从一个小小的行动开始…",
                      },
                    ].map((item) => (
                      <label key={item.key}>
                        {item.label}
                        <textarea
                          maxLength={4000}
                          value={review[item.key]}
                          placeholder={item.placeholder}
                          onChange={(e) =>
                            update((d) => {
                              d.reviews[week] = {
                                ...review,
                                [item.key]: e.target.value,
                              };
                            })
                          }
                        />
                      </label>
                    ))}
                  </section>
                </>
              )}

              {view === "settings" && (
                <div className="settings-grid">
                  <div className="import-section"><DiaryImporter onImport={importDiary}/>{hasImportBackup && <button className="text-button" onClick={restoreImport}>恢复上次导入前的数据</button>}</div>
                  <section className="card">
                    <div className="section-title">
                      <h2>
                        <Settings2 size={19} />
                        记录偏好
                      </h2>
                    </div>
                    <label>
                      账户时区
                      <select
                        value={data.timezone}
                        onChange={(e) =>
                          update((d) => {
                            d.timezone = e.target.value;
                          })
                        }
                      >
                        <option value="Asia/Shanghai">
                          中国标准时间 · Asia/Shanghai
                        </option>
                        <option value="Asia/Tokyo">东京 · Asia/Tokyo</option>
                        <option value="Europe/London">
                          伦敦 · Europe/London
                        </option>
                        <option value="America/New_York">
                          纽约 · America/New_York
                        </option>
                      </select>
                    </label>
                    <p className="hint">
                      时区影响“今天”和提醒时刻，已经记录的日历日期不会移动。
                    </p>
                    <div className="settings-divider" />
                    <div className="section-title">
                      <h2>
                        <Bell size={19} />
                        轻轻提醒
                      </h2>
                      <span className="soft-label">仅应用内</span>
                    </div>
                    <p className="muted">
                      打开手帐时查看提醒，不会发送系统通知或邮件。
                    </p>
                    {[
                      {
                        key: "journal" as const,
                        time: "journalTime" as const,
                        label: "提醒写今天的手帐",
                      },
                      {
                        key: "check" as const,
                        time: "checkTime" as const,
                        label: "提醒完成每日主题 check",
                      },
                    ].map((r) => (
                      <div className="setting-row" key={r.key}>
                        <label className="switch-label">
                          <input
                            type="checkbox"
                            checked={data.reminder[r.key]}
                            onChange={(e) =>
                              update((d) => {
                                d.reminder[r.key] = e.target.checked;
                              })
                            }
                          />
                          <span>{r.label}</span>
                        </label>
                        <input
                          aria-label={r.label + "时间"}
                          type="time"
                          value={data.reminder[r.time]}
                          onChange={(e) =>
                            update((d) => {
                              d.reminder[r.time] = e.target.value;
                            })
                          }
                        />
                      </div>
                    ))}
                    <p className="hint">
                      计划和重要日期的提醒，在对应记录中单独设置。
                    </p>
                  </section>
                  <section className="card">
                    <div className="section-title">
                      <h2>
                        <Download size={19} />
                        保留你的每一页
                      </h2>
                    </div>
                    <p className="muted">
                      导出当前原型中的记录，包括计划、主题、重要日期和提醒设置。
                    </p>
                    <button className="secondary full" onClick={exportJSON}>
                      <Download size={17} />
                      导出完整 JSON
                    </button>
                    <button
                      className="secondary full"
                      onClick={() =>
                        download(
                          "techo-expenses.csv",
                          expenseCSV(data),
                          "text/csv;charset=utf-8",
                        )
                      }
                    >
                      <Wallet size={17} />
                      导出开销 CSV
                    </button>
                    <div className="settings-divider" />
                    <div className="prototype-info">
                      <span className="soft-label">当前阶段</span>
                      <h3>先体验，再一起完善。</h3>
                      <p>
                        这是使用示例数据的交互原型。数据保存在当前浏览器，真实登录与云端同步将在后续任务中接入。
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() =>
                        setConfirmation({
                          message:
                            "清空当前浏览器的原型数据？请先导出需要保留的内容。",
                          action: () => {
                            update((d) =>
                              Object.assign(d, emptyStore(data.timezone), {
                                revision: d.revision,
                              }),
                            );
                            setNotice("已清空，请保存更改");
                          },
                        })
                      }
                    >
                      清空原型数据
                    </button>
                    <button
                      className="text-button"
                      onClick={() =>
                        setConfirmation({
                          message:
                            "用示例数据替换当前输入？请先导出需要保留的内容。",
                          action: () => {
                            update((d) =>
                              Object.assign(d, seed(today), {
                                revision: d.revision,
                              }),
                            );
                            setNotice("已载入示例，请保存更改");
                          },
                        })
                      }
                    >
                      重新载入示例
                    </button>
                    <button
                      className="secondary full logout"
                      onClick={() => {
                        setSignedIn(false);
                        setAuthMode("signin");
                      }}
                    >
                      <LogOut size={17} />
                      预览登录页面
                    </button>
                  </section>
                </div>
              )}
            </>
          )}
        </div>
        <footer className={"save-bar " + (dirty ? "unsaved" : "")}>
          <span>
            {dirty ? (
              <>
                <span className="unsaved-dot" />
                有更改还没有保存
              </>
            ) : (
              <>
                <CircleCheck size={16} />
                {savedAt
                  ? "你的这一页，已经好好收下。"
                  : "把日常的小事，慢慢收集起来。"}
              </>
            )}
          </span>
          <button
            className="primary"
            disabled={!dirty || saving}
            onClick={save}
          >
            <Save size={17} />
            {saving ? "正在保存…" : "保存更改"}
          </button>
        </footer>
      </main>
      {notice && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {notice}
        </div>
      )}
      {(modal || confirmation) && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setModal(null);
              setConfirmation(null);
            }
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            ref={dialog}
          >
            {confirmation ? (
              <>
                <h2 id="modal-title">确认操作</h2>
                <p className="confirm-message">{confirmation.message}</p>
                <div className="modal-actions">
                  <button
                    className="secondary"
                    onClick={() => setConfirmation(null)}
                  >
                    取消
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      confirmation.action();
                      setConfirmation(null);
                    }}
                  >
                    确认
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="section-title">
                  <h2 id="modal-title">
                    {modal === "plan"
                      ? "一个小计划"
                      : modal === "actual"
                        ? "记下实际发生的事"
                        : modal === "meal"
                          ? "今天吃了什么"
                          : modal === "expense"
                            ? "记录一笔开销"
                            : modal === "date"
                              ? "标记重要日期"
                              : "给这一周一个方向"}
                  </h2>
                  <button
                    className="icon-button"
                    aria-label="关闭弹窗"
                    onClick={() => setModal(null)}
                  >
                    <X size={20} />
                  </button>
                </div>
                <form onSubmit={submit}>
                  {["plan", "actual", "date", "theme"].includes(modal!) && (
                    <label>
                      {modal === "theme" ? "本周主题" : "名称"}
                      <input
                        required
                        maxLength={120}
                        value={form.title || ""}
                        placeholder={
                          modal === "theme"
                            ? "比如：把注意力放回自己"
                            : "写下想记住的事"
                        }
                        onChange={(e) => field("title", e.target.value)}
                      />
                    </label>
                  )}
                  {modal === "plan" && (
                    <>
                      <div className="form-two">
                        <label>
                          计划日期
                          <input
                            required
                            type="date"
                            value={form.date}
                            onChange={(e) => field("date", e.target.value)}
                          />
                        </label>
                        <label>
                          提醒时间（可选）
                          <input
                            type="time"
                            value={form.time}
                            onChange={(e) => field("time", e.target.value)}
                          />
                        </label>
                      </div>
                      <p className="hint">
                        计划与实际分开记录。改期会保留原计划日期。
                      </p>
                      {form.id && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            update((d) => {
                              const p = d.plans.find((p) => p.id === form.id);
                              if (p) p.status = "cancelled";
                            });
                            setModal(null);
                          }}
                        >
                          取消这项计划
                        </button>
                      )}
                    </>
                  )}
                  {modal === "actual" && (
                    <>
                      <div className="form-two">
                        <label>
                          实际日期
                          <input
                            type="date"
                            max={today}
                            required
                            value={form.actualDate || date}
                            onChange={(e) =>
                              field("actualDate", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          发生时间（可选）
                          <input
                            type="time"
                            value={form.time}
                            onChange={(e) => field("time", e.target.value)}
                          />
                        </label>
                      </div>
                      <label>
                        补充记录
                        <textarea
                          maxLength={4000}
                          value={form.note || ""}
                          placeholder="当时的感受、想记住的细节…"
                          onChange={(e) => field("note", e.target.value)}
                        />
                      </label>
                      {form.planId && (
                        <p className="hint">
                          这条记录会关联原计划，实际发生日期独立保存。
                        </p>
                      )}
                    </>
                  )}
                  {modal === "meal" && (
                    <>
                      <label>
                        餐次
                        <select
                          value={form.kind || "早餐"}
                          onChange={(e) => field("kind", e.target.value)}
                        >
                          {["早餐", "午餐", "晚餐", "加餐"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        吃了什么
                        <input
                          required
                          maxLength={500}
                          value={form.text || ""}
                          placeholder="一碗热汤，或一份认真做的早餐"
                          onChange={(e) => field("text", e.target.value)}
                        />
                      </label>
                    </>
                  )}
                  {modal === "expense" && (
                    <>
                      <div className="form-two">
                        <label>
                          金额（人民币）
                          <input
                            required
                            inputMode="decimal"
                            placeholder="0.00"
                            value={form.amount || ""}
                            onChange={(e) => field("amount", e.target.value)}
                          />
                        </label>
                        <label>
                          分类
                          <select
                            value={form.category || "餐饮"}
                            onChange={(e) => field("category", e.target.value)}
                          >
                            {CATEGORIES.map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label>
                        备注
                        <input
                          maxLength={500}
                          value={form.note || ""}
                          placeholder="这笔开销用在了哪里"
                          onChange={(e) => field("note", e.target.value)}
                        />
                      </label>
                    </>
                  )}
                  {modal === "theme" && (
                    <label>
                      给自己的话
                      <textarea
                        maxLength={1000}
                        value={form.note || ""}
                        placeholder="不必是很大的目标，一个小小的方向就好。"
                        onChange={(e) => field("note", e.target.value)}
                      />
                    </label>
                  )}
                  {modal === "date" && (
                    <>
                      <label>
                        类型
                        <select
                          value={form.category || "自定义"}
                          onChange={(e) => {
                            field("category", e.target.value);
                            if (e.target.value === "预计生理期")
                              field("estimated", "yes");
                          }}
                        >
                          {["自定义", "生日", "节气", "预计生理期"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                      <div className="form-two">
                        <label>
                          开始日期
                          <input
                            required
                            type="date"
                            value={form.start}
                            onChange={(e) => {
                              field("start", e.target.value);
                              if (!form.end || form.end < e.target.value)
                                field("end", e.target.value);
                            }}
                          />
                        </label>
                        <label>
                          结束日期
                          <input
                            required
                            type="date"
                            min={form.start}
                            value={form.end}
                            onChange={(e) => field("end", e.target.value)}
                          />
                        </label>
                      </div>
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={form.estimated === "yes"}
                          onChange={(e) =>
                            field("estimated", e.target.checked ? "yes" : "")
                          }
                        />
                        这是一个预计日期范围
                      </label>
                      {form.category === "生日" && (
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={form.yearly === "yes"}
                            onChange={(e) =>
                              field("yearly", e.target.checked ? "yes" : "")
                            }
                          />
                          每年公历重复
                        </label>
                      )}
                      {form.yearly === "yes" &&
                        form.start.endsWith("02-29") && (
                          <label>
                            非闰年的生日
                            <select
                              value={form.leap || ""}
                              onChange={(e) => field("leap", e.target.value)}
                            >
                              <option value="">请选择</option>
                              <option value="02-28">2 月 28 日</option>
                              <option value="03-01">3 月 1 日</option>
                            </select>
                          </label>
                        )}
                      <div className="form-two">
                        <label>
                          提前提醒
                          <select
                            value={form.lead || "off"}
                            onChange={(e) => field("lead", e.target.value)}
                          >
                            <option value="off">不提醒</option>
                            <option value="0">当天</option>
                            <option value="1">提前 1 天</option>
                            <option value="3">提前 3 天</option>
                            <option value="7">提前 7 天</option>
                          </select>
                        </label>
                        <label>
                          提醒时刻
                          <input
                            type="time"
                            value={form.time || "09:00"}
                            onChange={(e) => field("time", e.target.value)}
                          />
                        </label>
                      </div>
                      <p className="hint">
                        仅在打开软件时提醒。预计范围由你手动填写，节气按所选年份填写日期。
                      </p>
                    </>
                  )}
                  {formError && (
                    <div className="form-error" role="alert">
                      {formError}
                    </div>
                  )}
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setModal(null)}
                    >
                      取消
                    </button>
                    <button type="submit" className="primary">
                      {form.id ? "更新记录" : "添加到手帐"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
