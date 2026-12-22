import React, { useState, lazy } from "react";
import { labs, projects } from "../content/works";
import { state, set } from "./store";
const Editor = lazy(() => import("./Editor"));
export default function Works({ page, id }) {
  const [hint, H] = useState(0),
    [a, A] = useState(""),
    [msg, M] = useState("");
  const isLab = page === "labs",
    items = isLab ? labs : projects,
    key = page + id;
  if (!items[id])
    return items.map(([name], i) => (
      <a key={i} href={"#/" + page + "/" + i} className="line">
        {i + 1}. {name} {state.solved[page + i] ? "✓" : "→"}
      </a>
    ));
  const [title, desc, steps, check, help] = items[id],
    net = isLab ? +id >= 40 : +id === 7,
    hints = (isLab ? check : help).split("|");
  return (
    <article>
      <a className="sub" href={"#/" + page}>
        ← Весь список
      </a>
      <h2>
        {title} {state.solved[key] ? "✓" : ""}
      </h2>
      <p>{desc}</p>
      {!isLab && (
        <>
          <h3>Этапы разработки</h3>
          {[...steps.split("|"), "Самопроверка. " + check].map((s, i) => (
            <p key={i}>
              <label>
                <input
                  type="checkbox"
                  checked={!!state.checks[key + i]}
                  onChange={(e) => {
                    set("checks", key + i, e.target.checked);
                    set(
                      "solved",
                      key,
                      [0, 1, 2, 3].every((n) => state.checks[key + n]),
                    );
                  }}
                />{" "}
                {s}
              </label>
            </p>
          ))}
        </>
      )}
      {net ? (
        <>
          <a
            className="primary"
            href="#/network"
            target="_blank"
            rel="noopener"
          >
            Открыть симулятор в новой вкладке
          </a>
          {isLab && (
            <p>
              <input
                placeholder="Ответ"
                value={a}
                onChange={(e) => A(e.target.value)}
              />
              <button
                onClick={() => {
                  let ok = a.trim().toLowerCase() === steps.toLowerCase();
                  if (ok) set("solved", key, true);
                  M(ok ? "Верно" : "Сверь путь пакета с условием");
                }}
              >
                Проверить
              </button>{" "}
              {msg}
            </p>
          )}
        </>
      ) : (
        <Editor
          id={key}
          initial=""
          task={isLab ? [desc, "", [""], [], [steps]] : null}
          onResult={(ok) => {
            if (ok) set("solved", key, true);
          }}
        />
      )}
      <p>
        <button disabled={hint === hints.length} onClick={() => H(hint + 1)}>
          Подсказка · {hint}/{hints.length}
        </button>
      </p>
      {hints.slice(0, hint).map((s) => (
        <p key={s}>{s}</p>
      ))}
      {items[+id + 1] && <a href={"#/" + page + "/" + (+id + 1)}>Дальше →</a>}
    </article>
  );
}
