import React, { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  CodeXml,
  Network,
  ShieldCheck,
  FlaskConical,
  Terminal,
  Workflow,
  SquareCheckBig,
  Library,
  BookText,
  BookOpen,
  MessageCircleQuestion,
  GraduationCap,
  Folders,
  MessagesSquare,
  Settings,
  Search,
  Bookmark,
  Moon,
  Sun,
  Menu,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Layers,
  PanelLeft,
  Router,
  X,
  Play,
  CalendarDays,
  UserRound,
  Check,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./interface.css";
import "./visual.css";
import { Art, Python } from "./Art";
import {
  modules,
  lessons,
  find,
  course,
  state,
  useData,
  save,
  go,
  isMastered,
  storageWarning,
} from "./store";
import Study from "./Study";
import Account, { AccountStatus } from "./Account.jsx";
import { Roadmap, Review } from "./Learning";
const NetworkLab = lazy(() => import("./Network")),
  Flow = lazy(() => import("./Flow")),
  Works = lazy(() => import("./Works")),
  Editor = lazy(() => import("./Editor"));
const pages = {
  home: ["Главная", LayoutDashboard],
  progress: ["Мой прогресс", ChartNoAxesCombined],
  stars: ["Закладки", Bookmark],
  roadmap: ["Маршрут обучения", Layers],
  review: ["Карточки повторения", BookOpen],
  p: ["Python", CodeXml],
  n: ["Компьютерные сети", Network],
  s: ["Инфобезопасность", ShieldCheck],
  practice: ["Практика", SquareCheckBig],
  labs: ["Лабораторные", FlaskConical],
  editor: ["Редактор Python", Terminal],
  flow: ["Блок-схемы", Workflow],
  network: ["Симулятор сети", Router],
  exams: ["Экзамены", GraduationCap],
  projects: ["Проекты", Folders],
  interview: ["Собеседование", MessagesSquare],
  ref: ["Команды Python", BookOpen],
  netref: ["Сети и протоколы", Library],
  terms: ["Словарь", BookText],
  faq: ["Частые вопросы", MessageCircleQuestion],
  settings: ["Настройки", Settings],
  account: ["Аккаунт", UserRound],
};
const groups = {
  p: "Курсы",
  practice: "Инструменты",
  exams: "Проверка знаний",
  ref: "Справочники",
};
export const names = {
  p: "Python",
  n: "Компьютерные сети",
  s: "Информационная безопасность",
};
export const link = (l) => "#/lesson/" + l.id;
export function List({ items }) {
  return items.map((l) => (
    <a className="line" key={l.id} href={link(l)}>
      <span className="lesson-link">
        <span
          className={
            "lesson-status" +
            (isMastered(state, l)
              ? " learned"
              : state.done[l.id]
                ? " read"
                : "")
          }
          title={
            isMastered(state, l)
              ? "Освоено"
              : state.done[l.id]
                ? "Прочитано"
                : "Не начато"
          }
        >
          {isMastered(state, l) ? (
            <Check />
          ) : state.done[l.id] ? (
            <BookOpen />
          ) : (
            <BookText />
          )}
        </span>
        <span>{l.title}</span>
      </span>
      <ChevronRight />
    </a>
  ));
}
function Dashboard() {
  const l = find(state.last) || lessons[0],
    m = modules.find((x) => x.id === l.m),
    moduleMastered = m.items.filter((item) => isMastered(state, item)).length;
  return (
    <>
      <div className="row spread dashboard-heading">
        <div>
          <span className="page-kicker">Твоя учебная платформа</span>
          <h1>Обзор обучения</h1>
        </div>
        <span className="row muted">
          <CalendarDays />
          {new Date().toLocaleDateString("ru", {
            day: "numeric",
            month: "long",
            weekday: "long",
          })}
        </span>
      </div>
      <div className="hero">
        <Art />
        <div className="hero-signal" aria-hidden="true">
          <span className="signal-orbit" />
          <span className="signal-chip">
            <CodeXml /> учись · создавай · исследуй
          </span>
        </div>
        <div className="intro">
          <div className="eyebrow">
            <span className="dot" />{" "}
            {state.last ? "Продолжить обучение" : "Начало обучения"}
          </div>
          <h2>
            {names[l.c]}
            {l.m === "a0" ? " с нуля" : ""}
          </h2>
          <p>
            Модуль{" "}
            {String(modules.filter((x) => x.c === l.c).indexOf(m) + 1).padStart(
              2,
              "0",
            )}{" "}
            &nbsp; / &nbsp; {l.title}
          </p>
          <a className="primary" href={link(l)}>
            {state.last ? "Продолжить урок" : "Начать обучение"}
            <ArrowRight />
          </a>
          <div className="hero-progress">
            <div className="row spread">
              <span>Прогресс модуля</span>
              <strong>
                {moduleMastered} из {m.items.length}
              </strong>
            </div>
            <progress
              aria-label="Прогресс текущего модуля"
              value={moduleMastered}
              max={m.items.length}
            />
          </div>
        </div>
      </div>
      <div className="learning-guide" aria-label="Как учиться в Контуре">
        {[
          [
            "01",
            "Разберись в теме",
            "Короткие уроки и наглядные примеры",
            "roadmap",
            BookOpen,
          ],
          [
            "02",
            "Попробуй сам",
            "Задания, код и интерактивные инструменты",
            "practice",
            CodeXml,
          ],
          [
            "03",
            "Закрепи знания",
            "Вернись к материалу и проверь себя",
            "review",
            SquareCheckBig,
          ],
        ].map(([step, title, description, route, Icon]) => (
          <a className="guide-step" href={"#/" + route} key={step}>
            <span className="guide-number">{step}</span>
            <Icon aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </a>
        ))}
      </div>
      <div className="spread row">
        <h2>Мои курсы</h2>
        <a className="sub" href="#/progress">
          Весь прогресс <ArrowRight />
        </a>
      </div>
      <div className="grid">
        {Object.keys(names).map((c, i) => {
          let items = course(c),
            n = items.filter((x) => isMastered(state, x)).length,
            Icon = [Python, Network, ShieldCheck][i];
          return (
            <a key={c} className={"card course " + c} href={"#/" + c}>
              <div className="spread row">
                <div className="badge">
                  <Icon size={29} />
                </div>
                <ArrowUpRight />
              </div>
              <div className={"course-visual visual-" + c} aria-hidden="true">
                {c === "p" ? (
                  <div className="mini-code">
                    <span className="mini-dots">● ● ●</span>
                    <code>
                      <span>def</span> learn():
                      <br />
                      &nbsp; curiosity = <b>True</b>
                      <br />
                      &nbsp; <span>return</span> "Новые возможности"
                    </code>
                  </div>
                ) : c === "n" ? (
                  <div className="mini-network">
                    <i />
                    <i />
                    <i />
                    <span className="network-core">
                      <Network />
                    </span>
                    <i />
                    <i />
                    <i />
                  </div>
                ) : (
                  <div className="mini-security">
                    <span />
                    <span />
                    <ShieldCheck />
                    <small>Думай. Проверяй. Защищай.</small>
                  </div>
                )}
              </div>
              <h3>{names[c]}</h3>
              <p className="course-meta">
                Модулей: {modules.filter((m) => m.c === c).length} · Уроков:{" "}
                {items.length}
              </p>
              <div className="spread row muted course-progress">
                <span>
                  Освоено · {n} из {items.length}
                </span>
                <b>{Math.round((n * 100) / Math.max(1, items.length))}%</b>
              </div>
              <progress
                aria-label={"Прогресс курса " + names[c]}
                value={n}
                max={items.length}
              />
            </a>
          );
        })}
      </div>
      <div className="grid pair">
        <a href="#/roadmap" className="card row">
          <Layers /> Маршрут обучения <ChevronRight />
        </a>
        <a href="#/review" className="card row">
          <BookOpen /> Повторить материал <ChevronRight />
        </a>
      </div>
      <h2>Быстрый доступ</h2>
      <div className="grid">
        {["editor", "network", "flow"].map((k) => {
          let [t, I] = pages[k];
          return (
            <a className="card row" key={k} href={"#/" + k}>
              <I />
              {t}
              <ChevronRight />
            </a>
          );
        })}
      </div>
    </>
  );
}
function App() {
  const data = useData(),
    [hash, H] = useState(location.hash),
    [open, B] = useState(false),
    [query, Q] = useState(null),
    [dark, D] = useState(matchMedia("(prefers-color-scheme: dark)").matches);
  const [p = "home", id, sub] = hash.slice(2).split("/"),
    page = pages[p] ? p : "home",
    l = find(id),
    active = p === "lesson" && l ? l.c : page;
  const night = data.theme === "dark" || (data.theme === "auto" && dark);
  useEffect(() => {
    let media = matchMedia("(prefers-color-scheme: dark)");
    media.onchange = (e) => D(e.matches);
    window.onhashchange = () => {
      H(location.hash);
      Q(null);
      B(false);
      scrollTo(0, 0);
    };
    window.onkeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        Q("");
      }
      if (e.key === "Escape") {
        Q(null);
        B(false);
      }
    };
  }, []);
  useEffect(() => {
    document.title = (l?.title || pages[page][0]) + " · Контур";
    document.documentElement.className =
      (night ? "dark" : "light") + (data.motion ? "" : " still");
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#0c1118" : "#e9eef2");
  }, [hash, night, data.motion]);
  const match = (t) => t.toLowerCase().includes(query?.trim().toLowerCase());
  const searchPages =
    query === null ? [] : Object.entries(pages).filter(([k, [t]]) => match(t));
  const searchLessons =
    query === null
      ? []
      : modules.flatMap((m) =>
          match(m.title) ? m.items : m.items.filter((l) => match(l.title)),
        );
  function content() {
    if (p === "account") return <Account />;
    if (p === "lesson" && !l)
      return (
        <section className="card">
          <h1>Урок не найден</h1>
          <p>Проверь ссылку или выбери урок из курса.</p>
          <a className="primary" href="#/roadmap">
            Открыть маршрут обучения
          </a>
        </section>
      );
    if (p === "roadmap") return <Roadmap />;
    if (p === "review") return <Review />;
    if (p === "editor")
      return (
        <>
          <p>
            Введи данные перед запуском. Черновик сохраняется автоматически.
            Запускай только проверенный код.
          </p>
          <Editor />
        </>
      );
    if (p === "network") return <NetworkLab />;
    if (p === "flow") return <Flow />;
    if (["labs", "projects"].includes(p)) return <Works page={p} id={id} />;
    if ((p === "lesson" && l) || page !== "home")
      return <Study p={p} id={id} sub={sub} />;
    return <Dashboard />;
  }
  return (
    <div className={open ? "shell open" : "shell"}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Перейти к содержимому
      </a>
      {open && <div className="shade mobile" onClick={() => B(false)} />}
      <aside>
        <a className="brand" href="#/home">
          <span className="brand-mark">
            <Layers />
          </span>
          Контур
        </a>
        <nav id="platform-navigation" aria-label="Разделы платформы">
          {Object.entries(pages).map(([k, [t, Icon]]) => (
            <React.Fragment key={k}>
              {groups[k] && <small>{groups[k]}</small>}
              <a
                className={active === k ? "active" : ""}
                aria-current={active === k ? "page" : undefined}
                href={"#/" + k}
              >
                <Icon />
                <span className="nav-label">{t}</span>
              </a>
            </React.Fragment>
          ))}
        </nav>
        <footer>SleepKidd Studio</footer>
      </aside>
      <div className="wrap">
        <header>
          <button
            title="Меню"
            aria-label="Меню разделов"
            aria-expanded={open}
            aria-controls="platform-navigation"
            onClick={() => B(!open)}
          >
            <PanelLeft />
          </button>
          <div className="crumb">
            <a href="#/home">Платформа</a>
            <ChevronRight />
            <a href={"#/" + active}>{pages[active][0]}</a>
          </div>
          <span className="mobile-page-title">
            {l ? "Урок" : pages[active][0]}
          </span>
          <span className="grow" />
          <button className="search" onClick={() => Q("")} title="Поиск">
            <Search />
            <span>Поиск по платформе</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            title="Сменить тему"
            onClick={() => save({ theme: night ? "light" : "dark" })}
          >
            {night ? <Sun /> : <Moon />}
          </button>
          <a
            className="avatar"
            href="#/account"
            title="Профиль"
            aria-label="Мой аккаунт"
          >
            <UserRound />
          </a>
        </header>
        <main key={hash} id="main-content" tabIndex={-1}>
          <AccountStatus />
          {storageWarning && (
            <div className="notice" role="alert">
              {storageWarning} <a href="#/settings">Настройки</a>
            </div>
          )}
          {page !== "home" && !l && <h1>{pages[page][0]}</h1>}
          <Suspense
            fallback={
              <p className="loading" role="status">
                Загрузка…
              </p>
            }
          >
            {content()}
          </Suspense>
        </main>
      </div>
      <nav className="mobile-dock" aria-label="Быстрые переходы">
        {[
          ["home", "Главная", LayoutDashboard],
          ["roadmap", "Учиться", BookOpen],
          ["practice", "Практика", CodeXml],
          ["account", "Аккаунт", UserRound],
        ].map(([route, title, Icon]) => (
          <a
            key={route}
            href={"#/" + route}
            aria-current={page === route ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{title}</span>
          </a>
        ))}
      </nav>
      {query !== null && (
        <div className="shade" onClick={() => Q(null)}>
          <div
            className="modal card"
            role="dialog"
            aria-modal="true"
            aria-label="Поиск по платформе"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <input
                className="grow"
                autoFocus
                aria-label="Урок, модуль или раздел"
                placeholder="Урок, модуль или раздел"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <button aria-label="Закрыть поиск" onClick={() => Q(null)}>
                <X />
              </button>
            </div>
            <div
              className="search-results"
              onClick={(e) => {
                if (e.target.closest("a")) Q(null);
              }}
            >
              {!query.trim() && (
                <p className="search-hint">
                  Найди нужную тему или выбери раздел. Например: «циклы» или
                  «IP».
                </p>
              )}
              {searchPages.length > 0 && (
                <p className="search-group">Разделы</p>
              )}
              {(query.trim()
                ? searchPages
                : searchPages.filter(([k]) =>
                    ["roadmap", "practice", "editor", "account"].includes(k),
                  )
              ).map(([k, [t]]) => (
                <a className="line" href={"#/" + k} key={k}>
                  {t}
                </a>
              ))}
              {query.trim() && searchLessons.length > 0 && (
                <>
                  <p className="search-group">Уроки · {searchLessons.length}</p>
                  <List items={searchLessons} />
                </>
              )}
              {searchPages.length === 0 && searchLessons.length === 0 && (
                <p className="muted" role="status">
                  Ничего не найдено
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
