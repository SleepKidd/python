import StructureScene from "./StructureScene.jsx";
import React from "react";
import { ArrowRight, Database, Repeat2, Terminal } from "lucide-react";
import "./runtime-scene.css";

export default function RuntimeScene({ steps, index, source, jump }) {
  const frame = steps[index];
  if (!frame) return null;
  const previous = steps[index - 1];
  const lines = source.split("\n");
  const values = Object.entries(frame[1]);
  const sameFrame =
    frame[4] && previous?.[4]
      ? frame[4].frameId === previous[4].frameId
      : false;
  const old = sameFrame ? previous[1] : {};
  const visits = steps
    .slice(0, index + 1)
    .filter(
      (event) =>
        event[0] === frame[0] &&
        event[3] === "line" &&
        (!frame[4] || event[4]?.frameId === frame[4].frameId),
    ).length;
  const loop = /^\s*(for|while)\b/.test(lines[frame[0] - 1] || "");
  return (
    <section className="runtime-scene" aria-label="Реальное состояние Python">
      <div className="runtime-caption">
        <span>
          <Database /> Память Python
        </span>
        <span>
          Событие {index + 1} / {steps.length} ·{" "}
          {frame[4]?.scope === "<module>"
            ? "Основная программа"
            : frame[4]?.scope || "Локальные значения"}
        </span>
      </div>
      <div className="runtime-instruction">
        <span>
          {frame[3] === "return"
            ? "Выход из блока"
            : frame[3] === "call"
              ? "Вход в функцию " + frame[4]?.scope
              : "Перед выполнением строки " + frame[0]}
        </span>
        <code>{lines[frame[0] - 1]}</code>
      </div>
      {loop && (
        <div className="runtime-loop">
          <Repeat2 />
          <span>Возврат к циклу · посещение заголовка №{visits}</span>
          <small>
            Включает последнюю проверку завершения; это не число выполненных
            итераций.
          </small>
        </div>
      )}
      <StructureScene steps={steps} index={index} />
      <div className="memory-grid">
        {values.map(([name, value]) => {
          const changed = old[name] !== value;
          return (
            <div
              key={name + ":" + value}
              className={"memory-cell" + (changed ? " memory-changed" : "")}
              data-variable={name}
              data-value={value}
            >
              <div className="memory-label">
                <strong>{name}</strong>
                <small>
                  {!(name in old)
                    ? "появилось"
                    : changed
                      ? "изменилось"
                      : "без изменений"}
                </small>
              </div>
              <div className="memory-value">
                {changed && name in old && (
                  <>
                    <del>{old[name]}</del>
                    <ArrowRight aria-hidden="true" />
                  </>
                )}
                <code>{value}</code>
              </div>
            </div>
          );
        })}
        {!values.length && (
          <p className="muted">
            На этом шаге ещё нет отображаемых локальных значений.
          </p>
        )}
      </div>
      <p className="runtime-note">
        Значения получены из Python перед строкой или при выходе из блока.
        Функции имеют свои локальные переменные. Длинные значения и коллекции
        показаны сокращённо.
      </p>
      <div
        className="runtime-tape"
        role="group"
        aria-label="Фактический путь исполнения"
      >
        {steps.map(
          (event, j) =>
            Math.abs(j - index) <= 5 && (
              <button
                key={j}
                className={j === index ? "active" : ""}
                title={
                  (event[3] === "return"
                    ? "Выход: "
                    : "Строка " + event[0] + ": ") + (lines[event[0] - 1] || "")
                }
                aria-current={j === index ? "step" : undefined}
                onClick={() => jump(j)}
              >
                <small>{j + 1}</small>
                <span>
                  {event[3] === "return" ? "Выход" : "Стр. " + event[0]}
                </span>
              </button>
            ),
        )}
      </div>
      <div className="runtime-output">
        <strong>
          <Terminal /> Вывод к этому шагу
        </strong>
        <pre>{frame[2] || "Пока нет вывода"}</pre>
      </div>
    </section>
  );
}
