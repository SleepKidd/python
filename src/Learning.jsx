import React, { useEffect, useState } from "react";
import { modules, lessons, state, isMastered, find, load } from "./store";

const levels = [
  [
    "Первый код",
    "Понять, как выполняется программа, и работать с данными.",
    ["a0", "a1"],
  ],
  ["Управление программой", "Условия, логика и циклы.", ["a2", "a3"]],
  ["Свои инструменты", "Коллекции, строки и функции.", ["a4", "a5", "a6"]],
  [
    "Работа с приложениями",
    "Модули, файлы и систематическая отладка.",
    ["b0", "b1", "b2"],
  ],
  ["Структура и хранение", "ООП, алгоритмы, базы данных.", ["b3", "b4", "b5"]],
  [
    "Разработка и автоматизация",
    "Продвинутый Python, API и тесты.",
    ["b6", "b7"],
  ],
  [
    "Устройство сетей",
    "От локальных кабелей до вычисления подсетей.",
    ["n0", "n1", "n2", "n3", "n4"],
  ],
  [
    "Работа интернета",
    "Маршрутизация, транспорт, службы, диагностика.",
    ["n5", "n6", "n7", "n8", "n9"],
  ],
  [
    "Защита информации",
    "Доступ, криптография, защищённая разработка и реагирование.",
    ["s0", "s1", "s2", "s3", "s4", "s5"],
  ],
].map(([title, desc, ids]) => ({
  title,
  desc,
  modules: ids.map((id) => modules.find((m) => m.id === id)).filter(Boolean),
}));
const link = (l) => "#/lesson/" + l.id;
function Diagnostic() {
  const [started, S] = useState(false),
    [questions, Q] = useState([]),
    [answers, A] = useState({}),
    [error, E] = useState(false);
  useEffect(() => {
    if (!started) return;
    let active = true;
    Promise.all(
      levels.map(async (level) => {
        const module = level.modules.at(-1),
          l = module.items[Math.floor(module.items.length / 2)];
        const d = await load(l.id);
        return { lesson: l, question: d[8][1] };
      }),
    )
      .then((x) => active && Q(x))
      .catch(() => active && E(true));
    return () => {
      active = false;
    };
  }, [started]);
  if (!started)
    return (
      <button className="primary" onClick={() => S(true)}>
        Пройти диагностику · 9 вопросов
      </button>
    );
  if (error)
    return (
      <p role="alert">
        Диагностика не загрузилась.{" "}
        <button
          onClick={() => {
            E(false);
            S(false);
          }}
        >
          Повторить
        </button>
      </p>
    );
  if (!questions.length) return <p>Загружаем вопросы…</p>;
  const complete = Object.keys(answers).length === questions.length,
    score = Object.values(answers).filter((x) => x === 1).length;
  return (
    <section className="card">
      <h3>Диагностика знаний</h3>
      <p>
        Ориентир для выбора темы, а не экзамен. Результат не отмечает уроки
        освоенными.
      </p>
      {questions.map(({ lesson, question: q }, i) => (
        <div className="card" key={lesson.id}>
          <strong>
            {levels[i].title} · {q[0]}
          </strong>
          {[
            [2, 1, 3],
            [3, 2, 1],
            [1, 3, 2],
          ][i % 3].map((k) => (
            <button
              key={k}
              className={"answer " + (answers[i] === k ? "chosen" : "")}
              disabled={complete}
              onClick={() => A({ ...answers, [i]: k })}
            >
              {q[k]}
            </button>
          ))}
          {complete && (
            <p>
              {answers[i] === 1 ? "Верно. " : "Ответ: " + q[1] + ". "}
              {q[4]} <a href={link(lesson)}>Повторить тему →</a>
            </p>
          )}
        </div>
      ))}
      {complete && (
        <div role="status">
          <h3>
            Результат: {score} из {questions.length}
          </h3>
          <p>
            {score === questions.length
              ? "Все диагностические ответы верны. Закрепи знания практикой."
              : "Начни с первого вопроса, в котором ошибся, или со своего текущего уровня."}
          </p>
          <button onClick={() => A({})}>Пройти заново</button>
        </div>
      )}
    </section>
  );
}
export function Roadmap() {
  return (
    <>
      <p className="lead">
        От абсолютного нуля до базовых навыков разработки и защиты систем.
        Каждый уровень объединяет связанные модули.
      </p>
      <Diagnostic />
      {levels.map((level, i) => {
        const items = level.modules.flatMap((m) => m.items),
          n = items.filter((l) => isMastered(state, l)).length,
          first = items.find((l) => !isMastered(state, l)) || items[0];
        return (
          <section className="card" key={level.title}>
            <div className="row spread">
              <h2>
                {i + 1}. {level.title}
              </h2>
              <span className="muted">
                {n} / {items.length} освоено
              </span>
            </div>
            <p>{level.desc}</p>
            <progress value={n} max={items.length} />
            {level.modules.map((m) => (
              <a key={m.id} href={link(m.items[0])} className="line">
                <span>{m.title}</span>
                <small>
                  {m.items.filter((l) => isMastered(state, l)).length}/
                  {m.items.length}
                </small>
              </a>
            ))}
            <a className="primary" href={link(first)}>
              {n === items.length ? "Повторить уровень" : "Продолжить изучение"}{" "}
              →
            </a>
          </section>
        );
      })}
    </>
  );
}
export function Review() {
  const priority = [...lessons].sort(
    (a, b) => (state.errors[b.id] || 0) - (state.errors[a.id] || 0),
  );
  const tried = priority.filter(
    (l) =>
      state.errors[l.id] || state.done[l.id] || state.quiz[l.id] !== undefined,
  );
  const [id, I] = useState((tried[0] || lessons[0]).id),
    [data, D] = useState(null),
    [idx, N] = useState(0),
    [shown, S] = useState(false),
    [error, E] = useState(false);
  useEffect(() => {
    let active = true;
    D(null);
    N(0);
    S(false);
    E(false);
    load(id)
      .then((d) => active && D(d))
      .catch(() => active && E(true));
    return () => {
      active = false;
    };
  }, [id]);
  const m = modules.find((m) => m.items.some((l) => l.id === id));
  const q = data?.[8]?.[idx];
  function step(n) {
    N(n);
    S(false);
  }
  return (
    <>
      <p className="lead">
        Сначала вспомни ответ самостоятельно, затем открой объяснение. Карточки
        используют реальные вопросы курса.
      </p>
      <div className="card">
        <label>
          Тема
          <select value={id} onChange={(e) => I(e.target.value)}>
            {priority.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
                {state.errors[l.id] ? " · ошибок " + state.errors[l.id] : ""}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert">
            Не удалось загрузить карточки. Выбери другую тему или перезагрузи
            страницу.
          </p>
        )}
        {!data && !error && <p>Загрузка…</p>}
        {q && (
          <section aria-live="polite">
            <p className="muted">
              {m?.title} · карточка {idx + 1} из {data[8].length}
            </p>
            <h2>{q[0]}</h2>
            {shown ? (
              <>
                <p>
                  <b>{q[1]}</b>
                </p>
                <p>{q[4]}</p>
              </>
            ) : (
              <button className="primary" onClick={() => S(true)}>
                Показать ответ
              </button>
            )}
            <div className="row">
              <button onClick={() => step(idx - 1)} disabled={idx === 0}>
                ← Предыдущая
              </button>
              <button
                onClick={() => step(idx + 1)}
                disabled={idx === data[8].length - 1}
              >
                Следующая →
              </button>
              <a href={link(find(id))}>Открыть урок</a>
            </div>
          </section>
        )}
      </div>
      <h2>Что повторить</h2>
      {tried.length ? (
        tried.slice(0, 12).map((l) => (
          <button key={l.id} className="line" onClick={() => I(l.id)}>
            {l.title} · ошибок {state.errors[l.id] || 0}
          </button>
        ))
      ) : (
        <p>После выполнения тестов и задач здесь появятся рекомендации.</p>
      )}
    </>
  );
}
