import React from "react";
import "./tools-glass.css";
function shape(text) {
  const t = text.trim();
  return /^(if|elif|for|while)\b/.test(t)
    ? "condition"
    : /\b(input|print)\s*\(/.test(t)
      ? "io"
      : "action";
}
export function Trace({ steps, index, source, jump }) {
  const frame = steps[index];
  if (!frame) return null;
  const line = (s) =>
    s[3] === "return" ? "Выход из блока" : source.split("\n")[s[0] - 1] || "";
  return (
    <div className="trace tool-trace trace-runtime">
      {steps.map(
        (s, i) =>
          Math.abs(i - index) <= 2 && (
            <React.Fragment key={i}>
              {i > Math.max(0, index - 2) && <span>↓</span>}
              <button
                className={
                  (s[3] === "return" ? "end" : shape(line(s))) +
                  (index === i ? " current" : "")
                }
                aria-current={index === i ? "step" : undefined}
                onClick={() => jump(i)}
              >
                <b>{s[0]}</b>
                <code>{line(s)}</code>
              </button>
            </React.Fragment>
          ),
      )}
      <div className="row trace-values">
        {Object.entries(frame[1]).map(([key, v]) => (
          <code
            className={steps[index - 1]?.[1][key] !== v ? "changed" : ""}
            key={key}
          >
            {key} = {v}
          </code>
        ))}
      </div>
    </div>
  );
}
export function Scenario({ example, steps, explanations }) {
  const [i, I] = React.useState(0);
  const parts = example
    .split(/\n|(?<=[.!?])\s+(?=[А-ЯA-Z0-9])|\s+→\s+/)
    .filter(Boolean);
  const authored =
    explanations?.length === example.split("\n").length &&
    explanations.length > 1;
  const chain = authored
    ? example.split("\n")
    : parts.length < 2
      ? [example, steps]
      : parts;
  return (
    <section className="card trace-scenario">
      <div className="row spread">
        <b>Разбор по шагам</b>
        <span>
          {i + 1} / {chain.length}
        </span>
      </div>
      <progress aria-label="Разбор по шагам" value={i + 1} max={chain.length} />
      <div className="trace tool-trace">
        {chain.map((s, j) => (
          <React.Fragment key={j}>
            {j > 0 && <span>↓</span>}
            <button
              onClick={() => I(j)}
              aria-current={i === j ? "step" : undefined}
              className={
                (i === j ? "current " : "") +
                (j === 0 || j === chain.length - 1 ? "end" : "")
              }
            >
              {s}
            </button>
          </React.Fragment>
        ))}
      </div>
      <div className="scenario-current" role="status">
        <strong>
          Шаг {i + 1}: {chain[i]}
        </strong>
        <p>{authored ? explanations[i] : steps}</p>
      </div>
      <div className="row">
        <button onClick={() => I(Math.max(0, i - 1))} disabled={!i}>
          Назад
        </button>
        <button onClick={() => I((i + 1) % chain.length)}>
          {i === chain.length - 1 ? "Сначала" : "Шаг →"}
        </button>
      </div>
    </section>
  );
}
