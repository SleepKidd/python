import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Cloud,
  Cpu,
  Database,
  Layers,
  Lightbulb,
  Monitor,
  Network,
  Package,
  Pause,
  Play,
  RotateCcw,
  Router,
  Server,
  Wifi,
} from "lucide-react";
import {
  networkDemos,
  defaultParameters,
  diagramPositions,
  messageEdges,
  packetPosition,
} from "./networkDemos";
import { modules } from "./store";
import "./network-demos.css";

const icons = {
  pc: Monitor,
  server: Server,
  router: Router,
  switch: Network,
  cloud: Cloud,
  wifi: Wifi,
  layer: Layers,
  device: Cpu,
};
const STEP_MS = 4800;

function DataRows({ title, rows }) {
  if (!rows?.length) return null;
  return (
    <section className="net-data">
      <h4>{title}</h4>
      <dl>
        {rows.map(([label, value], i) => (
          <React.Fragment key={i}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

function Diagram({ nodes, steps, step, packetRef }) {
  const arrowId = useId();
  const points = useMemo(() => diagramPositions(nodes), [nodes]);
  const edges = useMemo(() => messageEdges(steps), [steps]);
  const from = points[step.from],
    to = points[step.to];
  const exchange = from && to && step.from !== step.to;
  const active = new Set([step.from, step.to, ...(step.active ?? [])]);
  const [midX, midY] = exchange ? packetPosition(from, to, 0.36) : [50, 50];
  const name = (id) => nodes.find((n) => n.id === id)?.label;
  return (
    <>
      <div
        className={"net-diagram net-diagram-" + nodes.length}
        aria-hidden="true"
      >
        <svg
          className="net-edges"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <marker
              id={arrowId}
              markerWidth="6"
              markerHeight="6"
              refX="4.2"
              refY="2.5"
              orient="auto"
              markerUnits="strokeWidth"
              viewBox="0 0 5 5"
            >
              <path d="M0 0 L5 2.5 L0 5 Z" fill="currentColor" />
            </marker>
          </defs>
          {edges.map(([a, b]) => (
            <line
              key={a + ":" + b}
              x1={points[a][0]}
              y1={points[a][1]}
              x2={points[b][0]}
              y2={points[b][1]}
              vectorEffect="non-scaling-stroke"
              className="net-edge"
            />
          ))}
          {exchange && (
            <line
              x1={from[0] + (to[0] - from[0]) * 0.15}
              y1={from[1] + (to[1] - from[1]) * 0.15}
              x2={from[0] + (to[0] - from[0]) * 0.85}
              y2={from[1] + (to[1] - from[1]) * 0.85}
              vectorEffect="non-scaling-stroke"
              className="net-edge-active"
              markerEnd={`url(#${arrowId})`}
            />
          )}
        </svg>
        {nodes.map((node) => {
          const Icon = icons[node.kind] ?? Cpu;
          return (
            <div
              key={node.id}
              className={
                "net-node" + (active.has(node.id) ? " net-node-active" : "")
              }
              style={{
                left: points[node.id][0] + "%",
                top: points[node.id][1] + "%",
              }}
            >
              <span className="net-node-icon">
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <b>{node.label}</b>
            </div>
          );
        })}
        {exchange && (
          <div
            ref={packetRef}
            className="net-packet"
            style={{
              left: midX + "%",
              top: midY + "%",
              "--packet-mid-x": midX + "%",
              "--packet-mid-y": midY + "%",
            }}
          >
            <Package size={16} strokeWidth={2} />
            <span className="packet-label">{step.packet || "Данные"}</span>
          </div>
        )}
      </div>
      <div className="net-direction" aria-live="off">
        {exchange ? (
          <>
            <span>{name(step.from)}</span>
            <ArrowRight size={17} aria-label="передаёт в" />
            <span>{name(step.to)}</span>
          </>
        ) : (
          <span>
            {step.active?.length
              ? "Активно: " + step.active.map(name).join(", ")
              : "Действие внутри системы"}
          </span>
        )}
        {step.packet && (
          <strong className="net-message">
            <Package size={15} />
            {step.packet}
          </strong>
        )}
      </div>
      <details className="net-participants">
        <summary>Кто участвует в обмене?</summary>
        <dl>
          {nodes.map((n) => (
            <React.Fragment key={n.id}>
              <dt>{n.label}</dt>
              <dd>{n.detail}</dd>
            </React.Fragment>
          ))}
        </dl>
        <p className="muted">
          Линии показывают логический обмен сообщениями, а не физическую схему
          соединения кабелями.
        </p>
      </details>
    </>
  );
}

function Challenge({ task }) {
  const [selected, select] = useState(null),
    [checked, check] = useState(false),
    [hint, showHint] = useState(0),
    [revealed, reveal] = useState(false);
  const done = checked && selected === task.correct;
  const reset = () => {
    select(null);
    check(false);
    showHint(0);
    reveal(false);
  };
  return (
    <section className="net-challenge" aria-label="Проверка эксперимента">
      <h4>
        <CircleHelp size={18} /> Проверь себя после опыта
      </h4>
      <p>{task.prompt}</p>
      <fieldset disabled={done || revealed} className="net-choice-list">
        <legend className="net-sr-only">Выбери один ответ</legend>
        {task.options.map((option, i) => (
          <label
            key={option}
            className={
              "net-choice" +
              (selected === i ? " net-choice-selected" : "") +
              ((done || revealed) && i === task.correct
                ? " net-choice-correct"
                : "")
            }
          >
            <input
              type="radio"
              name="network-experiment-answer"
              checked={selected === i}
              onChange={() => {
                select(i);
                check(false);
              }}
            />
            <span>{option}</span>
            {(done || revealed) && i === task.correct && <Check size={17} />}
          </label>
        ))}
      </fieldset>
      <div className="net-challenge-actions">
        {!done && !revealed && (
          <>
            <button
              className="primary"
              disabled={selected === null || checked}
              onClick={() => check(true)}
            >
              Проверить ответ
            </button>
            <button
              disabled={hint >= task.hints.length}
              onClick={() => showHint((h) => h + 1)}
            >
              <Lightbulb size={17} /> Подсказка · {hint}/{task.hints.length}
            </button>
          </>
        )}
        {!done && !revealed && hint === task.hints.length && (
          <button onClick={() => reveal(true)}>Разобрать ответ</button>
        )}
        {(done || revealed) && (
          <button onClick={reset}>
            <RotateCcw size={16} /> Попробовать снова
          </button>
        )}
      </div>
      <div aria-live="polite" className="net-feedback">
        {checked && !done && !revealed && (
          <p className="net-incorrect">
            Пока не получилось. Вернись к схеме или открой подсказку и выбери
            другой ответ.
          </p>
        )}
        {hint > 0 && !done && !revealed && (
          <ol>
            {task.hints.slice(0, hint).map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ol>
        )}
        {(done || revealed) && (
          <p className="net-correct">
            <strong>{done ? "Верно! " : "Разбор: "}</strong>
            {task.explanation}
          </p>
        )}
      </div>
      <small className="muted">
        Это дополнительная тренировка. Основные задания и тест урока по-прежнему
        находятся ниже.
      </small>
    </section>
  );
}

function Player({ model }) {
  const [values, setValues] = useState(() => defaultParameters(model));
  const result = useMemo(() => model.build(values), [model, values]);
  const { steps, summary } = result;
  const [index, setIndex] = useState(0),
    [mode, setMode] = useState("ready"),
    [speed, setSpeed] = useState(1);
  const current = steps[index] ?? steps[0];
  const scrubRef = useRef(null);
  const started = useRef(false);
  const packetRef = useRef(null),
    elapsed = useRef(0.36);
  const positions = useMemo(() => diagramPositions(model.nodes), [model.nodes]);
  const playing = mode === "playing";
  const last = index === steps.length - 1;
  const paint = () => {
    const from = positions[current.from],
      to = positions[current.to];
    if (!packetRef.current || !from || !to) return;
    const [x, y] = packetPosition(from, to, elapsed.current);
    packetRef.current.style.left = x + "%";
    packetRef.current.style.top = y + "%";
    if (scrubRef.current)
      scrubRef.current.value = String(Math.round(elapsed.current * 100));
  };
  useLayoutEffect(paint, [index, mode, result]);
  useEffect(() => {
    if (!playing) return;
    let raf,
      previous = null;
    function tick(now) {
      if (previous !== null)
        elapsed.current = Math.min(
          1,
          elapsed.current + Math.min(now - previous, 200) / (STEP_MS / speed),
        );
      previous = now;
      paint();
      if (elapsed.current >= 1) {
        if (last) setMode("done");
        else {
          elapsed.current = 0;
          setIndex(index + 1);
        }
      } else raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, index, speed, result]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden)
        setMode((mode) => (mode === "playing" ? "paused" : mode));
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, []);
  function seek(i) {
    elapsed.current = 0.36;
    setMode("ready");
    setIndex(Math.max(0, Math.min(i, steps.length - 1)));
  }
  function resetParameters() {
    setValues(defaultParameters(model));
    seek(0);
  }
  function change(id, value) {
    setValues((v) => ({ ...v, [id]: value }));
    seek(0);
    if (started.current) {
      elapsed.current = 0;
      setMode("playing");
    }
  }
  function start() {
    started.current = true;
    if (mode === "paused") {
      setMode("playing");
      return;
    }
    elapsed.current = 0;
    if (last && index > 0) setIndex(0);
    setMode("playing");
  }
  return (
    <section
      className={
        "card lesson-demo network-demo" + (playing ? " net-playing" : "")
      }
      aria-label="Интерактивный сетевой эксперимент"
    >
      <div className="net-demo-intro">
        <span className="net-demo-icon">
          <Network size={24} />
        </span>
        <div>
          <h3>{model.title}</h3>
          <span className="net-demo-category">
            Учебная модель · без подключения к реальной сети
          </span>
        </div>
      </div>
      <p>{model.why}</p>
      <p className="muted">
        Запусти опыт одной кнопкой. После запуска изменение условий
        автоматически пересчитывает и воспроизводит обмен.
      </p>
      <p className="net-analogy">
        <strong>Представь: </strong>
        {model.analogy}
      </p>
      {model.params.length > 0 && (
        <fieldset className="net-parameters">
          <legend>Измени условия опыта</legend>
          <div className="net-param-grid">
            {model.params.map((param) => (
              <label key={param.id}>
                <span>{param.label}</span>
                <select
                  value={values[param.id]}
                  onChange={(e) => change(param.id, e.target.value)}
                >
                  {param.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="net-parameter-footer">
            <small className="muted">
              Изменение условий начинает новый опыт.
            </small>
            <button onClick={resetParameters}>Исходные условия</button>
          </div>
        </fieldset>
      )}
      <div className="net-stage">
        <div className="net-stage-header">
          <strong aria-live="polite">
            Шаг {index + 1} из {steps.length}
          </strong>
          <span className="muted">
            {playing
              ? "Воспроизведение"
              : mode === "paused"
                ? "Пауза"
                : last
                  ? "Последний шаг"
                  : "Готово к запуску"}
          </span>
        </div>
        <progress
          aria-label="Ход эксперимента"
          value={index + 1}
          max={steps.length}
        />
        <div
          className="net-controls"
          role="group"
          aria-label="Управление опытом"
        >
          {playing ? (
            <button className="primary" onClick={() => setMode("paused")}>
              <Pause size={17} />
              Пауза
            </button>
          ) : (
            <button className="primary" onClick={start}>
              <Play size={17} />
              {mode === "paused"
                ? "Продолжить"
                : last && index > 0
                  ? "Повторить"
                  : "Запустить"}
            </button>
          )}
          <button onClick={() => seek(index - 1)} disabled={index === 0}>
            <ArrowLeft size={16} />
            Назад
          </button>
          <button onClick={() => seek(index + 1)} disabled={last}>
            Следующий шаг
            <ArrowRight size={16} />
          </button>
          <button onClick={() => seek(0)}>
            <RotateCcw size={16} />
            Сначала
          </button>
          <label className="net-speed">
            Скорость
            <select
              aria-label="Скорость воспроизведения"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.5, 1, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString("ru-RU")}×
                </option>
              ))}
            </select>
          </label>
        </div>
        <Diagram
          nodes={model.nodes}
          steps={steps}
          step={current}
          packetRef={packetRef}
        />
        {current.from && current.to && current.from !== current.to && (
          <label className="packet-scrubber">
            Положение пакета на текущем переходе
            <input
              ref={scrubRef}
              type="range"
              min="0"
              max="100"
              defaultValue="36"
              aria-label="Положение пакета"
              onChange={(event) => {
                elapsed.current = Number(event.target.value) / 100;
                setMode("paused");
                paint();
              }}
            />
            <span>От отправителя к получателю · можно перемещать вручную</span>
          </label>
        )}
        <div className="net-step" aria-live={playing ? "off" : "polite"}>
          <h4>{current.title}</h4>
          <p>{current.explain}</p>
        </div>
        <div className="net-data-grid">
          <DataRows title="Что передаётся" rows={current.details} />
          <DataRows title="Состояние участников" rows={current.state} />
        </div>
        <details className="net-timeline">
          <summary>Все шаги опыта ({steps.length})</summary>
          <ol>
            {steps.map((s, i) => (
              <li key={i}>
                <button
                  className={index === i ? "net-step-current" : ""}
                  aria-current={index === i ? "step" : undefined}
                  onClick={() => seek(i)}
                >
                  <span>{i + 1}</span>
                  {s.title}
                  <ChevronRight size={16} />
                </button>
              </li>
            ))}
          </ol>
        </details>
        {last && (
          <div className="net-summary">
            <strong>Результат опыта</strong>
            <p>{summary}</p>
          </div>
        )}
      </div>
      <Challenge task={model.challenge} />
    </section>
  );
}

export default function NetworkLessonDemo({ id }) {
  const model = networkDemos[id];
  return model ? <Player key={id} model={model} /> : null;
}

export function NetworkDemoCatalog() {
  const [query, setQuery] = useState("");
  const count = Object.keys(networkDemos).length;
  const term = query.toLocaleLowerCase("ru-RU").trim();
  const groups = modules
    .filter((m) => m.c === "n")
    .map((m) => ({
      ...m,
      items: m.items.filter(
        (l) =>
          networkDemos[l.id] &&
          (!term ||
            [l.title, networkDemos[l.id].title, networkDemos[l.id].why, m.title]
              .join(" ")
              .toLocaleLowerCase("ru-RU")
              .includes(term)),
      ),
    }))
    .filter((m) => m.items.length);
  return (
    <details className="card net-catalog">
      <summary>
        <span>
          <Network size={21} />
          <strong>Интерактивные сетевые эксперименты</strong>
        </span>
        <span className="muted">{count}</span>
      </summary>
      <p>
        Выбери тему, прочитай объяснение и запусти опыт в самом уроке. Все
        условные адреса и пакеты существуют только в учебной модели.
      </p>
      <label className="net-catalog-search">
        Найти эксперимент
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Например, DNS или подсети"
        />
      </label>
      {groups.length ? (
        groups.map((m) => (
          <section key={m.id}>
            <h3>{m.title}</h3>
            {m.items.map((l) => (
              <a href={"#/lesson/" + l.id} key={l.id} className="line">
                <span>
                  {l.title}
                  <small>{networkDemos[l.id].title}</small>
                </span>
                <ChevronRight size={17} />
              </a>
            ))}
          </section>
        ))
      ) : (
        <p role="status">Ничего не найдено. Попробуй другое слово.</p>
      )}
    </details>
  );
}
