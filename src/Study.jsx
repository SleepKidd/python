import InlinePython from "./InlinePython.jsx";
import LessonVisual, { TaskJourney } from "./LessonVisual.jsx";
import { bugs } from "../content/debug";
import { Scenario } from "./Trace";
import Path from "./Path";
import {
  LineBreakdown,
  Glossary,
  SymbolReference,
  LessonDemo,
  MicroPractice,
  ErrorReference,
} from "./LessonTools";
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
  isMastered,
  recordMistake,
  storageWarning,
  recoveryCopy,
} from "./store";
import { List, names, link } from "./main";
const NetworkLessonDemo = lazy(() =>
  import("./NetworkLessonDemo").then((module) => ({
    default: module.default,
  })),
);
const NetworkDemoCatalog = lazy(() =>
  import("./NetworkLessonDemo").then((module) => ({
    default: module.NetworkDemoCatalog,
  })),
);
const Editor = lazy(() => import("./Editor"));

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
    if (!exam) {
      if (k !== 1) recordMistake(id, "quiz", i, questions[i][0]);
      if (a.filter(Boolean).length === questions.length)
        set(
          "quiz",
          id,
          Math.max(
            state.quiz[id] || 0,
            Math.round(
              (a.filter((x) => x === 1).length * 100) / questions.length,
            ),
          ),
        );
    }
  }
  return (
    <section className="quiz">
      <div className="quiz-progress">
        <span>
          Ответы{" "}
          <b>
            {answers.filter(Boolean).length} / {questions.length}
          </b>
        </span>
        <progress
          aria-label="Отвечено вопросов"
          value={answers.filter(Boolean).length}
          max={questions.length}
        />
      </div>
      {questions.map((q, i) => (
        <div className="card quiz-card" key={i}>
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
              aria-pressed={answers[i] === k}
              disabled={end || (!exam && !!answers[i])}
              onClick={() => choose(i, k)}
            >
              {q[k]}
            </button>
          ))}
          {(end || (!exam && answers[i])) && (
            <p className="quiz-feedback">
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
              if (v !== 1)
                recordMistake(questions[i][5], "exam", i, questions[i][0]);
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
    [msg, M] = useState(""),
    [verdict, V] = useState(null);
  function result(ok, detail) {
    V(ok ? null : (detail ?? null));
    if (ok) {
      set("solved", id, true);
      M("✓ Задание выполнено");
    } else {
      recordMistake(l.id, "task", index, desc);
      M(
        l.c === "p"
          ? "Пока не получилось. Сравни вывод с ожидаемым или прочитай пояснение ошибки в редакторе."
          : "Ответ пока не совпал. Проверь условие и формат ответа; первая подсказка напомнит нужное правило.",
      );
    }
  }
  const norm = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    <div className="card task-card" id={"task" + index}>
      <h3>
        {data[9].length === 6
          ? [
              "Начальный",
              "Лёгкий",
              "Средний",
              "Сложный",
              "Закрепление",
              "Мини-проект",
            ][index]
          : index
            ? "Задача " + (index + 1)
            : "Разминка"}{" "}
        {state.solved[id] ? "✓" : ""}
      </h3>
      <TaskJourney solved={!!state.solved[id]} />
      <p className="task-description">{desc}</p>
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
      {n > 0 && verdict && (
        <div className="notice">
          <strong>Подсказка по последней проверке</strong>
          <p>
            {verdict.kind === "mismatch"
              ? "Сравни программу с входом, на котором она ошиблась. Проверь порядок действий и формат вывода."
              : verdict.kind === "run-timeout"
                ? "Проверь, меняется ли условие завершения цикла и нет ли слишком большого числа повторений."
                : "Посмотри на последнюю строку сообщения об ошибке: там Python указывает, что пошло не так. Затем найди номер строки кода выше."}
          </p>
          {verdict.kind === "mismatch" && (
            <>
              <p>Ввод теста {verdict.index + 1}</p>
              <pre>{verdict.input || "Без ввода"}</pre>
              <p>Ожидалось / получено</p>
              <pre>{verdict.expected + " / " + verdict.actual}</pre>
            </>
          )}
        </div>
      )}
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
      {n > 0 && (
        <div className="hints">
          {hints.slice(0, Math.min(n, 5)).map((s, i) => (
            <p key={i}>
              <b>
                {
                  [
                    "Вспомни теорию",
                    "Подходящая команда или правило",
                    "С чего начать",
                    "План решения",
                    "Часть решения",
                  ][i]
                }
                :
              </b>{" "}
              {s}
            </p>
          ))}
        </div>
      )}
      {n === 5 && hints.length < 5 && (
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
          {l.c === "p" ? (
            <LineBreakdown
              example={solution}
              steps={hints.slice(2, 4).join("\n")}
              solution
            />
          ) : (
            <pre>{solution}</pre>
          )}
          <p>
            {hints[2]} {hints[3]}
          </p>
          {data[10]?.retry && (
            <p>
              <b>Теперь попробуй без подсказки:</b> {data[10].retry}
            </p>
          )}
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
function SecondExample({ l, extra }) {
  const [opened, O] = useState(false);
  return (
    <section className="card">
      <h3>Чуть более сложный пример</h3>
      <pre>{extra.example2}</pre>
      <p>{extra.example2Explanation}</p>
      {extra.example2Prediction != null && (
        <details>
          <summary>Посмотреть, что выведет код</summary>
          <pre>{extra.example2Prediction}</pre>
        </details>
      )}
      {l.c === "p" && (
        <>
          <button onClick={() => O((v) => !v)} aria-expanded={opened}>
            {opened ? "Скрыть редактор примера" : "Попробовать в редакторе"}
          </button>
          {opened && (
            <Editor
              id={"example2" + l.id}
              initial={extra.example2}
              defaultInput={extra.example2Input ?? ""}
            />
          )}
        </>
      )}
    </section>
  );
}
function Lesson({ l, data, practice, sub }) {
  const [
    title,
    plain,
    theory,
    example,
    steps,
    error,
    q,
    a,
    quiz,
    tasks,
    extra,
  ] = data;
  const [deep, Deep] = useState(true),
    [prediction, P] = useState(""),
    [reveal, R] = useState(false);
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
    <article className={"learning-article subject-" + l.c}>
      <div className="lesson-heading">
        <span className="lesson-kicker">
          {practice ? "Мастерская решений" : "Исследуй · разбирайся · пробуй"}
        </span>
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
        <progress
          aria-label="Позиция в курсе"
          value={i + 1}
          max={items.length}
        />
      </div>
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
            {["Теория", "Пример", "Вопросы", "Практика", "Тест"].map((k) => (
              <button key={k} onClick={() => jump(k)}>
                {k}
              </button>
            ))}
          </div>
          {l.id === "a0-0" && (
            <section className="card lesson-goal">
              <h3>Если ты здесь впервые</h3>
              <p>
                Начни прямо с этого урока. Ничего устанавливать не нужно: ниже
                есть готовый редактор, где можно запускать Python. Сначала
                прочитай объяснение, потом попробуй пример, выполни маленькие
                задания и ответь на вопросы.
              </p>
              <p>
                Не бойся неправильных ответов: ошибки не ломают твой компьютер,
                а помогают понять, чего ещё не хватает.
              </p>
            </section>
          )}
          <section className="theory-panel">
            <h2 id="Теория">Что сегодня изучаем</h2>
            <p className="lead">{extra?.goal || title}</p>
            {extra?.why && (
              <>
                <h3>Зачем это нужно</h3>
                <p>{extra.why}</p>
              </>
            )}
            <LessonVisual key={l.id} title={title} course={l.c} data={data} />
            <h3>Простыми словами</h3>
            <p>{plain}</p>
            {extra?.analogy && (
              <>
                <h3>Пример из жизни</h3>
                <p>{extra.analogy}</p>
              </>
            )}
            <Glossary context={title + " " + plain + " " + theory} />
            <div className="segmented" role="group" aria-label="Режим теории">
              <button
                onClick={() => Deep(false)}
                aria-pressed={!deep}
                className={!deep ? "chosen" : ""}
              >
                Кратко
              </button>
              <button
                onClick={() => Deep(true)}
                aria-pressed={deep}
                className={deep ? "chosen" : ""}
              >
                Подробно
              </button>
            </div>
            {deep && <p className="theory-text">{theory}</p>}
          </section>
          {l.c === "p" && <InlinePython key={l.id} data={data} />}
          {l.c === "n" && <NetworkLessonDemo id={l.id} />}
          <h2 id="Пример">Разбор на примере</h2>
          <LessonDemo id={l.id} />
          {l.c === "p" ? (
            <>
              <LineBreakdown
                example={example}
                lines={extra?.lines}
                steps={steps}
              />
              {extra?.prediction != null && (
                <details className="card">
                  <summary>Предскажи результат исходного примера</summary>
                  <p>
                    Прочитай исходную программу и запиши предполагаемый вывод до
                    запуска. Сверка использует результат выполнения именно этого
                    примера, а не изменённого черновика.
                  </p>
                  <pre>{example}</pre>
                  <label>
                    Твой прогноз
                    <textarea
                      value={prediction}
                      onChange={(e) => {
                        P(e.target.value);
                        R(false);
                      }}
                      rows={3}
                    />
                  </label>
                  <button disabled={!prediction.trim()} onClick={() => R(true)}>
                    Сверить прогноз
                  </button>
                  {reveal && (
                    <div role="status">
                      <strong>
                        {prediction.trimEnd() === extra.prediction
                          ? "Верно"
                          : "Сравни с результатом эталона"}
                      </strong>
                      <pre>{extra.prediction}</pre>
                      <p>{steps}</p>
                    </div>
                  )}
                </details>
              )}
              <p className="lesson-guide">
                Редактор ниже запускает настоящий Python. Нажми «По шагам»,
                чтобы открыть панель памяти, путь выполнения цикла и вывод на
                каждом шаге. Нажми «Запустить», чтобы увидеть результат, или «По
                шагам», чтобы проследить изменения значений.
              </p>
              <div id="python-process" className="python-process-target" />
              <Editor
                id={"example" + l.id}
                initial={example}
                defaultInput={extra?.exampleInput ?? ""}
              />
            </>
          ) : (
            <>
              <pre>{example}</pre>
              {l.c === "n" && (
                <a className="sub" href="#/network">
                  Открыть симулятор сети →
                </a>
              )}
            </>
          )}
          <p>{steps}</p>
          {extra?.example2 && <SecondExample l={l} extra={extra} />}
          {l.c !== "p" && (
            <Scenario
              example={example}
              steps={steps}
              explanations={extra?.lines}
            />
          )}

          <div className="notice">
            <b>Частая ошибка</b>
            <p>{error}</p>
          </div>
          <h2 id="Вопросы">Вопросы по теме</h2>
          <details open>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
          {extra?.faq?.map(([question, answer], index) => (
            <details key={index}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
          <h2 id="Практика">Практика</h2>
          <MicroPractice id={l.id} />
          {tasks.map((_, j) => (
            <Task key={j} index={j} data={data} l={l} />
          ))}
          <h2 id="Тест">Проверь себя</h2>
          <Quiz questions={quiz} id={l.id} />
          <Path l={l} />
          <div className="notice info" role="status">
            <b>{isMastered(state, l) ? "Тема освоена" : "Освоение темы"}</b>
            <p>
              Тест: {state.quiz[l.id] ?? 0}% (нужно не менее 80%). Задачи:{" "}
              {tasks.filter((_, n) => state.solved[l.id + "_" + n]).length} из{" "}
              {tasks.length}. Отметка о прочтении не заменяет проверку знаний.
            </p>
          </div>
          <h2>Запомни</h2>
          <p>{extra?.summary || quiz[0][4] + " " + quiz[1][4]}</p>
          <div className="row">
            {prev && (
              <a className="btn" href={link(prev)}>
                <ArrowLeft />
                Назад
              </a>
            )}
            <button onClick={() => set("done", l.id, !state.done[l.id])}>
              <Check />
              {state.done[l.id] ? "Прочитано" : "Отметить прочитанным"}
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
          ok
            ? set("solved", "fix" + m.id, true)
            : recordMistake(m.items[0].id, "repair", 0, goal)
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
  function download(name, contents) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([contents], { type: "application/json" }),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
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
      {storageWarning && (
        <p className="notice" role="alert">
          {storageWarning}
        </p>
      )}
      {recoveryCopy() && (
        <div className="notice">
          <p>
            Сохранена копия повреждённых данных. Она не импортируется
            автоматически.
          </p>
          <button
            onClick={() => download("kontur-recovery.json", recoveryCopy())}
          >
            Скачать исходную копию
          </button>
        </div>
      )}
      <p>
        Файл содержит прогресс и код. Импорт заменяет данные этого браузера.
      </p>
      <div className="row">
        <button
          onClick={() => {
            download("kontur.json", JSON.stringify(d));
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
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 25 * 1024 * 1024)
                  throw Error("Файл больше 25 МБ");
                const p = JSON.parse(await file.text());
                if (confirm("Заменить текущий прогресс?")) {
                  restore(p);
                  location.reload();
                }
              } catch (error) {
                alert(
                  "Импорт отменён. Текущий прогресс сохранён. " + error.message,
                );
              }
              e.target.value = "";
            }}
          />
        </label>
        <button
          onClick={() => {
            if (confirm("Удалить прогресс и весь сохранённый код?")) {
              try {
                restore();
                location.reload();
              } catch {
                alert("Не удалось сбросить данные. Текущий прогресс сохранён.");
              }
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
    completed = modules.filter(
      (m) =>
        m.items.every((l) => isMastered(d, l)) && (d.exams[m.id] ?? 0) >= 80,
    );
  return (
    <>
      <div className="grid metrics-grid">
        {[
          ["Прочитано уроков", lessons.filter((l) => d.done[l.id]).length],
          ["Освоено уроков", lessons.filter((l) => isMastered(d, l)).length],
          [
            "Решено задач",
            Object.keys(d.solved).filter(
              (k) => d.solved[k] && /^([abns]\d+-\d+)_\d+$/.test(k),
            ).length,
          ],
          ["Завершено модулей", completed.length],
        ].map(([t, n]) => (
          <div key={t} className="card metric">
            {t}
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      {Object.keys(names).map((c) => {
        let items = course(c),
          n = items.filter((l) => isMastered(d, l)).length;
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
      <h2>Журнал ошибок</h2>
      {d.review.length ? (
        <div className="card">
          {d.review
            .filter((e) => find(e.lesson))
            .slice(0, 30)
            .map((e, i) => (
              <a
                className="line"
                key={e.time + "-" + i}
                href={
                  e.kind === "task"
                    ? "#/practice/" + e.lesson + "/" + e.item
                    : link(find(e.lesson))
                }
              >
                <span>
                  <b>{find(e.lesson).title}</b>
                  <br />
                  {e.prompt || "Вернуться к материалу"}
                </span>
                <small>{new Date(e.time).toLocaleDateString("ru")}</small>
              </a>
            ))}
        </div>
      ) : (
        <p className="muted">
          Здесь появятся вопросы и задачи, на которых возникли сложности.
        </p>
      )}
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
    [q, Q] = useState(""),
    [failed, Fail] = useState(false);
  const ms = modules.filter((m) =>
    p === "ref" ? m.c === "p" : p === "netref" ? m.c === "n" : true,
  );
  useEffect(() => {
    let alive = true;
    D([]);
    Fail(false);
    Promise.all(
      modules
        .find((m) => m.id === id)
        .items.map(async (l) => [l, await load(l.id)]),
    )
      .then((d) => alive && D(d))
      .catch(() => alive && Fail(true));
    return () => (alive = false);
  }, [id]);
  return (
    <>
      {p === "netref" && <NetworkDemoCatalog />}
      {p === "terms" && (
        <>
          <Glossary />
          <SymbolReference />
          <h2>Понятия по модулям курса</h2>
        </>
      )}
      {p === "ref" && <SymbolReference />}
      {p === "faq" && <ErrorReference />}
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
      {failed && (
        <p role="alert">
          Не удалось загрузить справочник. Выбери другой модуль или обнови
          страницу.
        </p>
      )}
      {!data.length && !failed && (
        <p className="loading" role="status">
          Загрузка…
        </p>
      )}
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
      <p className="loading" role="status">
        Загрузка…
      </p>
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
      <p className="loading" role="status">
        Загрузка…
      </p>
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
          <details
            className="module-card"
            open={i === 0 || x.id === find(state.last)?.m}
            key={x.id}
          >
            <summary>
              <span className="module-title">
                <span>
                  {i + 1}. {x.title}
                </span>
                <span className="count">
                  {x.items.filter((l) => isMastered(state, l)).length} /{" "}
                  {x.items.length}
                </span>
              </span>
            </summary>
            <progress
              aria-label={"Освоение модуля " + x.title}
              value={x.items.filter((l) => isMastered(state, l)).length}
              max={x.items.length}
            />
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
