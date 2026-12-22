import React, { useEffect, useState } from "react";
import "./tools-glass.css";
import { lessons } from "./store";
const schemes = [
  ["Сумма от 1 до n", "s = 0", "n > 0", "s += n", "n -= 1", "s"],
  ["Количество цифр", "k = 1", "n >= 10", "k += 1", "n //= 10", "k"],
  ["Факториал", "f = 1", "n > 1", "f *= n", "n -= 1", "f"],
  ["Степень двойки", "x = 1", "n > 0", "x *= 2", "n -= 1", "x"],
];
export default function Flow() {
  const [n, N] = useState(5),
    [mode, M] = useState(0),
    [i, I] = useState(0),
    [speed, S] = useState(700),
    [auto, A] = useState(false);
  const [title, init, test, act, update, v] = schemes[mode],
    frames = [];
  let x = mode ? 1 : 0,
    k = n;
  const add = (id) => frames.push([id, k, x]);
  add(0);
  add(1);
  add(2);
  add(3);
  while (k >= (mode === 1 ? 10 : mode === 2 ? 2 : 1)) {
    x = [x + k, x + 1, x * k, x * 2][mode];
    add(4);
    k = mode === 1 ? Math.floor(k / 10) : k - 1;
    add(5);
    add(3);
  }
  add(6);
  add(7);
  const [active, num, val] = frames[i] || frames[0],
    end = i >= frames.length - 1;
  const blocks = [
    "Начало",
    "Ввод n",
    init,
    test,
    act,
    update,
    "Вывод " + v,
    "Конец",
  ];
  const lines = [
    "",
    "n = int(input())",
    init,
    "while " + test + ":",
    "    " + act,
    "    " + update,
    "print(" + v + ")",
    "",
  ];
  useEffect(() => {
    if (auto && !end) {
      let t = setTimeout(() => I(i + 1), speed);
      return () => clearTimeout(t);
    }
    A(false);
  }, [i, speed, auto]);
  function reset() {
    A(false);
    I(0);
  }
  return (
    <>
      <div className="row tool-toolbar flow-toolbar">
        <select
          aria-label="Алгоритм"
          value={mode}
          onChange={(e) => {
            reset();
            M(+e.target.value);
          }}
        >
          {schemes.map(([t], j) => (
            <option key={t} value={j}>
              {t}
            </option>
          ))}
        </select>
        <label>
          n = {n}{" "}
          <input
            type="range"
            min="0"
            max="18"
            value={n}
            onChange={(e) => {
              reset();
              N(+e.target.value);
            }}
          />
        </label>
      </div>
      <div className="grid pair flow-workspace">
        <div className="card flow-diagram-card">
          <svg
            className="flow-diagram"
            viewBox="0 0 390 535"
            aria-label="Блок-схема алгоритма"
          >
            <defs>
              <linearGradient id="flow-block-glass" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--diagram-top)" />
                <stop offset="1" stopColor="var(--diagram-bottom)" />
              </linearGradient>
              <linearGradient
                id="flow-block-active"
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop stopColor="var(--diagram-selected-top)" />
                <stop offset="1" stopColor="var(--diagram-selected-bottom)" />
              </linearGradient>
              <marker
                id="arrow"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0 0L6 3L0 6Z" fill="var(--dim)" />
              </marker>
              <marker
                id="arrow-active"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0 0L6 3L0 6Z" fill="var(--accent)" />
              </marker>
            </defs>
            {[
              "M145 48V74",
              "M145 116V144",
              "M145 186V206",
              "M145 294V319",
              "M145 361V389",
              "M68 410H26V195H145V206",
              "M234 250H311V388",
              "M311 431V467",
            ].map((d, j) => {
              const from = [0, 1, 2, 3, 4, 5, 3, 6][j];
              const to = [1, 2, 3, 4, 5, 3, 6, 7][j];
              const isActive =
                i > 0 && frames[i - 1][0] === from && active === to;
              return (
                <path
                  key={j}
                  d={d}
                  fill="none"
                  className={"flow-route" + (isActive ? " is-active" : "")}
                  stroke={isActive ? "var(--accent)" : "var(--dim)"}
                  strokeWidth={isActive ? "2.5" : "1.5"}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  markerEnd={isActive ? "url(#arrow-active)" : "url(#arrow)"}
                />
              );
            })}
            <text x="159" y="312" fill="var(--dim)">
              Да
            </text>
            <text x="255" y="239" fill="var(--dim)">
              Нет
            </text>
            {blocks.map((b, j) => (
              <g
                key={j}
                transform={
                  "translate(" +
                  (j > 5 ? 311 : 145) +
                  " " +
                  [27, 95, 165, 250, 340, 410, 410, 489][j] +
                  ")"
                }
                className={"flow-node" + (active === j ? " is-active" : "")}
                fill={
                  active === j
                    ? "url(#flow-block-active)"
                    : "url(#flow-block-glass)"
                }
                stroke={
                  active === j
                    ? "var(--accent)"
                    : "var(--edge-strong, var(--dim))"
                }
              >
                {j === 3 ? (
                  <path d="M-89 0L0 -44 89 0 0 44Z" />
                ) : j === 1 || j === 6 ? (
                  <path d="M-65 21L-51 -21H65L51 21Z" />
                ) : (
                  <rect
                    x="-76"
                    y="-21"
                    width="152"
                    height="42"
                    rx={j === 0 || j === 7 ? 22 : 2}
                  />
                )}
                <text
                  textAnchor="middle"
                  y="5"
                  stroke="none"
                  fill="var(--txt)"
                  fontWeight={active === j ? 700 : 550}
                  fontSize="13"
                >
                  {b}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <section className="card flow-controls">
          <h3>{title}</h3>
          <div className="row flow-playback">
            <button onClick={reset}>Сначала</button>
            <button className="primary" onClick={() => A(!auto)} disabled={end}>
              {auto ? "Пауза" : "Пуск"}
            </button>
            <button
              disabled={end}
              onClick={() => {
                A(false);
                I(i + 1);
              }}
            >
              Шаг →
            </button>
            <select
              aria-label="Скорость выполнения блок-схемы"
              value={speed}
              onChange={(e) => S(+e.target.value)}
            >
              {[1400, 700, 350].map((s, j) => (
                <option key={s} value={s}>
                  {["0.5×", "1×", "2×"][j]}
                </option>
              ))}
            </select>
          </div>
          <p className="flow-step" aria-live={auto ? "off" : "polite"}>
            Шаг {i + 1} из {frames.length} · {blocks[active]}
          </p>
          <progress
            aria-label="Выполнение алгоритма"
            value={i + 1}
            max={frames.length}
          />
          <pre className="flow-code">
            {lines.map(
              (l, j) =>
                l && (
                  <code
                    key={j}
                    className={
                      "flow-code-line" + (active === j ? " is-active" : "")
                    }
                  >
                    {l}
                  </code>
                ),
            )}
          </pre>
          <pre className="flow-variables">
            {"n = " +
              (i ? num : "—") +
              "\n" +
              v +
              " = " +
              (i > 1 ? val : "—") +
              (active === 3
                ? "\nУсловие: " + (frames[i + 1][0] === 4 ? "истина" : "ложь")
                : "") +
              (active > 5 ? "\nВывод: " + val : "")}
          </pre>
          <p>
            Ромб проверяет условие перед каждым повтором. Если оно ложно,
            управление сразу переходит к выводу.
          </p>
        </section>
      </div>
      <h2>Пошаговое выполнение примеров</h2>
      <p>
        Открой урок и нажми «По шагам» в редакторе, чтобы проследить изменения
        переменных.
      </p>
      {lessons
        .filter((l) => l.c === "p")
        .map((l) => (
          <a className="line" key={l.id} href={"#/lesson/" + l.id}>
            {l.title} →
          </a>
        ))}
    </>
  );
}
