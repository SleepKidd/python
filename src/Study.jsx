import { bugs } from "../content/debug";
import { Scenario } from "./Trace";
import Path from "./Path";
import React, { useEffect, useState, lazy } from "react";
import {
  Bookmark,
  Check,
  ArrowRight,
  ArrowLeft,
  Lightbulb,
  ChevronRight,
} from "lucide-react";
import {
  modules,
  lessons,
  find,
  course,
  state,
  useData,
  save,
  set,
  go,
  load,
} from "./store";
import { List, names, link } from "./main";
const Editor = lazy(() => import("./Editor"));
const mistake = (id) => set("errors", id, (state.errors[id] || 0) + 1);
function Quiz({ questions, id, exam = false }) {
  const [answers, A] = useState([]),
    [end, E] = useState(false);
  const [order] = useState(() =>
    questions.map(() => [1, 2, 3].sort(() => Math.random() - 0.5)),
  );
  const score = answers.filter((x) => x === 1).length;
  function choose(i, k) {
    let a = [...answers];
    a[i] = k;
    A(a);
    if (!exam && k !== 1) mistake(id);
  }
  return (
    <section>
      {questions.map((q, i) => (
        <div className="card" key={i}>
          <strong>
            {i + 1}. {q[0]}
          </strong>
          {order[i].map((k) => (
            <button
              key={k}
              className={
                "answer " +
                ((end || (!exam && answers[i])) && k === 1
                  ? "right"
                  : answers[i] === k
                    ? end || !exam
                      ? "wrong"
                      : "chosen"
                    : "")
              }
              disabled={end || (!exam && !!answers[i])}
              onClick={() => choose(i, k)}
            >
              {q[k]}
            </button>
          ))}
          {(end || (!exam && answers[i])) && (
            <p>
              {answers[i] === 1 ? "Верно. " : "Ответ — " + q[1] + ". "}
              {q[4]}
            </p>
          )}
        </div>
      ))}
      {exam && !end ? (
        <button
          className="primary"
          disabled={answers.filter(Boolean).length !== questions.length}
          onClick={() => {
            E(true);
            set("exams", id, Math.round((score * 100) / questions.length));
            answers.forEach((v, i) => {
              if (v !== 1) mistake(questions[i][5]);
            });
          }}
        >
          Завершить тест
        </button>
      ) : (
        <div className="row">
          Верно {score} из {questions.length}
          <button
            onClick={() => {
              A([]);
              E(false);
            }}
          >
            Пройти заново
          </button>
        </div>
      )}
    </section>
  );
}
function Task({ l, data, index }) {
  const id = l.id + "_" + index,
    task = data[9][index],
    [desc, solution, inputs, hints, outputs] = task;
  const [n, N] = useState(0),
    [answer, F] = useState(state.code[id] || ""),
    [msg, M] = useState("");
  function result(ok) {
    if (ok) {
      set("solved", id, true);
      M("✓ Задание выполнено");
    } else {
      mistake(l.id);
      M(
        l.c === "p"
          ? "Проверь вывод и типы данных."
          : "Сверь единицы измерения и формат ответа.",
      );
    }
  }
  const norm = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    <div className="card" id={"task" + index}>
      <h3>
        {index ? "Задача " + (index + 1) : "Разминка"}{" "}
        {state.solved[id] ? "✓" : ""}
      </h3>
      <p>{desc}</p>
      {l.c === "p" ? (
        <>
          <div className="grid pair">
            <div>
              Пример ввода<pre>{inputs[0] || "Без ввода"}</pre>
            </div>
            <div>
              Ожидаемый вывод<pre>{outputs[0] || "Пустая строка"}</pre>
            </div>
          </div>
          <Editor id={id} initial="" task={task} onResult={result} />
        </>
      ) : (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            result(norm(answer) === norm(solution));
          }}
        >
          <input
            required
            value={answer}
            onChange={(e) => {
              F(e.target.value);
              set("code", id, e.target.value);
            }}
            placeholder="Краткий ответ"
          />
          <button className="primary">Проверить</button>
        </form>
      )}
      <p aria-live="polite">{msg}</p>
      <button onClick={() => N(n + 1)} disabled={n === 6}>
        <Lightbulb />
        Подсказка · {n}/6
      </button>
      {n > 0 && l.c === "p" && state.code[id] && (
        <p>
          {inputs.some(Boolean) &&
          !state.code[id].includes("input(") &&
          !state.code[id].includes("stdin")
            ? "Проверь, откуда программа получает входные данные."
            : !state.code[id].includes("print(") &&
                !state.code[id].includes("stdout")
              ? "Сейчас в коде не видно вывода результата. Попробуй print()."
              : ""}
        </p>
      )}
      {hints.slice(0, n).map((s, i) => (
        <p key={i}>
          {i + 1}. {s}
        </p>
      ))}
      {n >= 5 && (
        <pre>
          {l.c !== "p"
            ? solution.length > 2
              ? "Начало ответа: " +
                solution[0] +
                "… · символов: " +
                solution.length
              : "Длина ответа: " +
                solution.length +
                " · " +
                (/^[0-9]+$/.test(solution) ? "число" : "текст")
            : solution
                .split("\n")
                .map((s) => s.replace(/([\p{L}\d_]+)(?=[^\p{L}\d_]*$)/u, "…"))
                .join("\n")}
        </pre>
      )}
      {n === 6 && (
        <>
          <h3>Разбор решения</h3>
          <pre>{solution}</pre>
          <p>
            {hints[2]} {hints[3]}
          </p>
          {outputs.map((v, i) => (
            <pre key={i}>{(inputs[i] || "Без ввода") + " → " + v}</pre>
          ))}
          <a
            className="sub"
            href={"#/practice/" + l.id + "/" + ((index + 1) % data[9].length)}
          >
            Попробовать другую задачу →
          </a>
        </>
      )}
    </div>
  );
}
function Lesson({ l, data, practice, sub }) {
  const [title, plain, theory, example, steps, error, q, a, quiz, tasks] = data;
  const m = modules.find((m) => m.id === l.m),
    items = course(l.c),
    i = items.indexOf(l),
    next = items[i + 1],
    prev = items[i - 1];

  useEffect(() => {
    if (!practice) {
      save({
        last: l.id,
        history: [l.id, ...state.history.filter((x) => x !== l.id)].slice(
          0,
          100,
        ),
      });
      const y = state.spots[l.id] || 0;
      let t = setTimeout(() => scrollTo(0, y), 150);
      const remember = () => set("spots", l.id, scrollY);
      window.addEventListener("pagehide", remember);
      let latest = y;
      const read = () => (latest = scrollY);
      window.addEventListener("scroll", read);
      return () => {
        clearTimeout(t);
        window.removeEventListener("pagehide", remember);
        window.removeEventListener("scroll", read);
        set("spots", l.id, latest);
      };
    }
  }, []);
  const jump = (k) => document.getElementById(k)?.scrollIntoView();

  return (
    <article>
      <div className="row spread">
        <a className="sub" href={"#/" + l.c}>
          {m.title} · {i + 1} / {items.length}
        </a>
        <button onClick={() => set("stars", l.id, !state.stars[l.id])}>
          <Bookmark fill={state.stars[l.id] ? "currentColor" : "none"} />
          {state.stars[l.id] ? "В закладках" : "В закладки"}
        </button>
      </div>
      <h1>{title}</h1>
      {practice ? (
        <>
          <a href={link(l)}>← К теории</a>
          <div className="row">
            {tasks.map((_, j) => (
              <a
                key={j}
                className={j === +sub ? "primary" : "btn"}
                href={"#/practice/" + l.id + "/" + j}
              >
                Задача {j + 1}
              </a>
            ))}
          </div>
          <Task index={tasks[+sub] ? +sub : 0} data={data} l={l} />
        </>
      ) : (
        <>
          <div className="row toc">
            {["Теория", "Пример", "Вопросы", "Тест", "Практика"].map((k) => (
              <button key={k} onClick={() => jump(k)}>
                {k}
              </button>
            ))}
          </div>
          <h2 id="Теория">Суть урока</h2>
          <p className="lead">{plain}</p>
          <p>{theory}</p>
          <h2 id="Пример">Разбор на примере</h2>
          {l.c === "p" ? (
            <Editor id={"example" + l.id} initial={example} />
          ) : (
            <>
              <pre>{example}</pre>
              <a className="sub" href="#/network">
                Открыть симулятор сети →
              </a>
            </>
          )}
          <p>{steps}</p>
          {l.c !== "p" && <Scenario example={example} steps={steps} />}
          <div className="notice">
            <b>Частая ошибка</b>
            <p>{error}</p>
          </div>
          <h2 id="Вопросы">Вопросы по теме</h2>
          <details open>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
          <h2 id="Тест">Проверь себя</h2>
          <Quiz questions={quiz} id={l.id} />
          <h2 id="Практика">Практика</h2>
          {tasks.map((_, j) => (
            <Task key={j} index={j} data={data} l={l} />
          ))}
          <Path l={l} />
          <h2>Запомни</h2>
          <p>
            {quiz[0][4]} {quiz[1][4]}
          </p>
          <div className="row">
            {prev && (
              <a className="btn" href={link(prev)}>
                <ArrowLeft />
                Назад
              </a>
            )}
            <button onClick={() => set("done", l.id, !state.done[l.id])}>
              <Check />
              {state.done[l.id] ? "Изучено" : "Отметить изученным"}
            </button>
            <a
              className="primary"
              href={
                m.items.at(-1) === l
                  ? "#/exams/" + m.id
                  : next
                    ? link(next)
                    : "#/projects"
              }
              onClick={() => set("done", l.id, true)}
            >
              {m.items.at(-1) === l ? "Экзамен" : "Следующий урок"}
              <ArrowRight />
            </a>
          </div>
        </>
      )}
    </article>
  );
}
function Repair({ m }) {
  const [hint, H] = useState(false);
  const b = bugs[modules.indexOf(m)];
  if (m.c !== "p" || !b) return null;
  const [initial, goal, inputs, outputs, tip] = b;
  return (
    <>
      <h2>Найди ошибку {state.solved["fix" + m.id] ? "✓" : ""}</h2>
      <p>{goal}</p>
      <pre>{"Ввод: " + (inputs[0] || "—") + "\nВывод: " + outputs[0]}</pre>
      <Editor
        id={"fix" + m.id}
        initial={initial}
        task={[goal, "", inputs, [], outputs]}
        onResult={(ok) =>
          ok ? set("solved", "fix" + m.id, true) : mistake(m.items[0].id)
        }
      />
      <button onClick={() => H(!hint)}>
        {hint ? "Скрыть" : "Подсказка к исправлению"}
      </button>
      {hint && <p>{tip}</p>}
    </>
  );
}
function Settings() {
  const d = state;
  return (
    <section className="card">
      <h3>Оформление</h3>
      <div className="row">
        {["auto", "light", "dark"].map((v, i) => (
          <button
            key={v}
            className={d.theme === v ? "chosen" : ""}
            onClick={() => save({ theme: v })}
          >
            {["Как в системе", "Светлая", "Тёмная"][i]}
          </button>
        ))}
      </div>
      <p>
        <label>
          <input
            type="checkbox"
            checked={!d.motion}
            onChange={() => save({ motion: !d.motion })}
          />{" "}
          Меньше анимаций
        </label>
      </p>
      <h3>Данные браузера</h3>
      <p>
        Файл содержит прогресс и код. Импорт заменяет данные этого браузера.
      </p>
      <div className="row">
        <button
          onClick={() => {
            let a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([JSON.stringify(d)]));
            a.download = "kontur.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          Экспорт JSON
        </button>
        <label className="btn">
          Импорт JSON
          <input
            hidden
            type="file"
            accept=".json"
            onChange={async (e) => {
              try {
                let p = JSON.parse(await e.target.files[0].text());
                if (confirm("Заменить текущий прогресс?")) {
                  restore(p);
                  location.reload();
                }
              } catch {
                alert("Файл не подходит");
              }
              e.target.value = "";
            }}
          />
        </label>
        <button
          onClick={() => {
            if (confirm("Удалить прогресс и весь сохранённый код?")) {
              restore();
              location.reload();
            }
          }}
        >
          Сбросить всё
        </button>
      </div>
    </section>
  );
}
import { restore } from "./store";
function Progress() {
  let d = state,
    completed = modules.filter((m) => m.items.every((l) => d.done[l.id]));
  return (
    <>
      <div className="grid">
        {[
          ["Изучено уроков", lessons.filter((l) => d.done[l.id]).length],
          [
            "Решено задач",
            Object.keys(d.solved).filter(
              (k) => d.solved[k] && !k.startsWith("projects"),
            ).length,
          ],
          ["Завершено модулей", completed.length],
        ].map(([t, n]) => (
          <div key={t} className="card">
            {t}
            <h2>{n}</h2>
          </div>
        ))}
      </div>
      {Object.keys(names).map((c) => {
        let items = course(c),
          n = items.filter((l) => d.done[l.id]).length;
        return (
          <div className="card" key={c}>
            <b>
              {names[c]} · {Math.round((n * 100) / items.length)}%
            </b>
            <progress value={n} max={items.length} />
            {modules
              .filter((m) => m.c === c)
              .map((m) => (
                <a key={m.id} href={"#/exams/" + m.id} className="line">
                  {completed.includes(m) ? "✓ " : ""}
                  {m.title}
                  <span>
                    Тест ·{" "}
                    {d.exams[m.id] === undefined ? "—" : d.exams[m.id] + "%"}
                  </span>
                </a>
              ))}
          </div>
        );
      })}
      <h2>Повтори сложные темы</h2>
      {Object.keys(d.errors).length
        ? Object.keys(d.errors)
            .filter(find)
            .sort((a, b) => d.errors[b] - d.errors[a])
            .map((k) => (
              <a key={k} href={link(find(k))} className="line">
                {find(k).title} · ошибок {d.errors[k]}
              </a>
            ))
        : "Ошибок пока нет"}
      <h2>Недавно открытые уроки</h2>
      {d.history.length ? (
        <List items={d.history.map(find).filter(Boolean)} />
      ) : (
        <a href="#/p">Начать курс →</a>
      )}
    </>
  );
}
function Library({ p }) {
  const [id, I] = useState(
      modules.find((m) => p !== "netref" || m.c === "n").id,
    ),
    [data, D] = useState([]),
    [q, Q] = useState("");
  const ms = modules.filter((m) =>
    p === "ref" ? m.c === "p" : p === "netref" ? m.c === "n" : true,
  );
  useEffect(() => {
    let alive = true;
    D([]);
    Promise.all(
      modules
        .find((m) => m.id === id)
        .items.map(async (l) => [l, await load(l.id)]),
    ).then((d) => alive && D(d));
    return () => (alive = false);
  }, [id]);
  return (
    <>
      <div className="row">
        <select
          value={id}
          onChange={(e) => {
            I(e.target.value);
            Q("");
          }}
        >
          {ms.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
        <input
          placeholder="Найти в модуле"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </div>
      {data
        .filter(([l, d]) =>
          d.slice(0, 8).join(" ").toLowerCase().includes(q.toLowerCase()),
        )
        .map(([l, d]) => (
          <details key={l.id}>
            <summary>
              {p === "faq" ? d[6] : p === "interview" ? d[8][1][0] : l.title}
            </summary>
            {p === "faq" ? (
              <p>{d[7]}</p>
            ) : p === "interview" ? (
              <p>
                {d[8][1][1]}. {d[8][1][4]}
              </p>
            ) : (
              <>
                <p>{d[2]}</p>
                {p !== "terms" && <pre>{d[3]}</pre>}
              </>
            )}
            <a className="sub" href={link(l)}>
              Перейти к уроку →
            </a>
          </details>
        ))}
    </>
  );
}
export default function Study({ p, id, sub }) {
  const l = find(id),
    m = modules.find((x) => x.id === id),
    [d, D] = useState(null),
    [err, E] = useState(false);
  useEffect(() => {
    if (l)
      load(id)
        .then(D)
        .catch(() => E(true));
    if (m && p === "exams")
      Promise.all(m.items.map((x) => load(x.id)))
        .then(D)
        .catch(() => E(true));
  }, []);
  if (err)
    return (
      <button onClick={() => location.reload()}>
        Не удалось загрузить. Повторить
      </button>
    );
  if (l)
    return d ? (
      <Lesson l={l} data={d} practice={p === "practice"} sub={sub} />
    ) : (
      <p>Загрузка…</p>
    );
  if (p === "settings") return <Settings />;
  if (p === "progress") return <Progress />;
  if (p === "stars") {
    let items = lessons.filter((l) => state.stars[l.id]);
    return items.length ? (
      <List items={items} />
    ) : (
      <p>
        Добавляй уроки кнопкой «В закладки». <a href="#/p">Открыть курс →</a>
      </p>
    );
  }
  if (p === "exams" && m)
    return d ? (
      <article>
        <h2>{m.title}</h2>
        <p>
          Ответь на вопросы, затем выполни самостоятельное задание. Процент
          теста и решение сохраняются отдельно.
        </p>
        <Quiz
          exam
          id={m.id}
          questions={d.flatMap((x, i) =>
            x[8].slice(1).map((q) => [...q, m.items[i].id]),
          )}
        />
        <Repair m={m} />
        <Task l={m.items.at(-1)} index={1} data={d.at(-1)} />
        <a
          className="primary"
          href={
            lessons[lessons.indexOf(m.items.at(-1)) + 1]
              ? link(lessons[lessons.indexOf(m.items.at(-1)) + 1])
              : "#/projects"
          }
        >
          Дальше →
        </a>
      </article>
    ) : (
      <p>Загрузка…</p>
    );
  if (names[p] || ["practice", "exams"].includes(p))
    return modules
      .filter((x) => !names[p] || x.c === p)
      .map((x, i) =>
        p === "exams" ? (
          <a className="line" key={x.id} href={"#/exams/" + x.id}>
            {names[x.c]} · {x.title}
            <ChevronRight />
          </a>
        ) : (
          <details open={i === 0 || x.id === find(state.last)?.m} key={x.id}>
            <summary>
              {i + 1}. {x.title} · {x.items.length}
            </summary>
            {p === "practice" ? (
              x.items.map((y) => (
                <a
                  className="line"
                  key={y.id}
                  href={"#/practice/" + y.id + "/0"}
                >
                  {y.title} · {y.count}
                </a>
              ))
            ) : (
              <List items={x.items} />
            )}
            <a className="sub" href={"#/exams/" + x.id}>
              Экзамен по модулю →
            </a>
          </details>
        ),
      );
  return <Library p={p} />;
}
