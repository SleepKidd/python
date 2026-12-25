import React, { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  Lightbulb,
  Check,
  CodeXml,
  ScanLine,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { lessonVisual } from "./lessonVisualModel.js";
import "./lesson-visual.css";

export default function LessonVisual({ title, course, data }) {
  const model = lessonVisual(title, course, data);
  const [selected, select] = useState(0),
    [playing, play] = useState(false),
    [speed, setSpeed] = useState(2200),
    [alternate, setAlternate] = useState(false);
  const frames = alternate
    ? model.alternate.split("\n").map((source, i) => ({
        source,
        number: i + 1,
        shape: /→/.test(source) ? "exchange" : "action",
        indent: 0,
      }))
    : model.frames;
  const mapRef = useRef(null);
  const frame = frames[selected] || frames[0];
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (selected >= frames.length - 1) play(false);
      else select(selected + 1);
    }, speed);
    const visibility = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [playing, speed, frames.length, selected]);
  useEffect(() => {
    const map = mapRef.current,
      node = map?.querySelector('[aria-pressed="true"]');
    if (
      node &&
      (node.offsetTop < map.scrollTop ||
        node.offsetTop + node.offsetHeight > map.scrollTop + map.clientHeight)
    )
      map.scrollTop = Math.max(0, node.offsetTop - 16);
  }, [selected, alternate]);
  const jump = (index) => {
    play(false);
    select(index);
  };
  const explanation = alternate
    ? model.alternateExplanation
    : frame.explanation;
  return (
    <section
      className={
        "lesson-visual diagram-authored" + (playing ? " is-playing" : "")
      }
      aria-label="Наглядная схема темы"
    >
      <div className="visual-caption">
        <span>
          <ScanLine /> Разбор конкретного примера
        </span>
        <small>
          {selected + 1} / {frames.length}
        </small>
      </div>
      <h3>{model.title}</h3>
      <p className="visual-goal">{model.goal}</p>
      {model.alternate && (
        <div
          className="segmented visual-examples"
          role="group"
          aria-label="Выбор примера"
        >
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              className={alternate === value ? "chosen" : ""}
              aria-pressed={alternate === value}
              onClick={() => {
                play(false);
                select(0);
                setAlternate(value);
              }}
            >
              {value ? "Другой пример" : "Основной пример"}
            </button>
          ))}
        </div>
      )}
      {course === "p" && (
        <button
          className="primary"
          type="button"
          onClick={() =>
            document.getElementById("python-inline")?.scrollIntoView()
          }
        >
          <Play /> К живому выполнению Python
        </button>
      )}
      <p className="concept-footnote">
        {course === "p"
          ? "Обзор строк исходного примера, а не трасса исполнения: цикл может повторять строки, а условие — пропускать их. Настоящее выполнение доступно в редакторе ниже."
          : "Шаги учебного сценария из этого урока. Это иллюстрация, а не наблюдение за реальной сетью или устройством."}
      </p>
      <div
        ref={mapRef}
        className="authored-map"
        role="group"
        aria-label="Шаги схемы"
      >
        {frames.map((item, index) => (
          <React.Fragment key={index}>
            {index > 0 && (
              <span className="map-connector" aria-hidden="true">
                ↓
              </span>
            )}
            <button
              type="button"
              className={
                "authored-node " +
                item.shape +
                (selected === index ? " selected" : "")
              }
              style={{ "--indent": item.indent || 0 }}
              aria-pressed={selected === index}
              onClick={() => jump(index)}
            >
              <span className="concept-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <strong>
                <code>{item.source || "Пустая строка"}</code>
              </strong>
              {selected === index && (
                <span className="map-marker" aria-hidden="true">
                  ●
                </span>
              )}
            </button>
          </React.Fragment>
        ))}
      </div>
      <div
        className="visual-player"
        role="group"
        aria-label="Управление разбором"
      >
        <button
          type="button"
          aria-label="Предыдущий шаг схемы"
          disabled={!selected}
          onClick={() => jump(selected - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="primary"
          disabled={frames.length === 1}
          aria-pressed={playing}
          onClick={() => {
            if (!playing && selected === frames.length - 1) select(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? "Пауза" : "Воспроизвести"}
        </button>
        <button
          type="button"
          aria-label="Следующий шаг схемы"
          disabled={selected === frames.length - 1}
          onClick={() => jump(selected + 1)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Сначала схему"
          onClick={() => jump(0)}
        >
          <RotateCcw />
        </button>
        <label>
          Темп
          <select
            aria-label="Темп разбора"
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
          >
            <option value={3500}>Медленно</option>
            <option value={2200}>Обычно</option>
            <option value={1200}>Быстро</option>
          </select>
        </label>
      </div>
      <div
        className="concept-detail"
        role="status"
        aria-live={playing ? "off" : "polite"}
      >
        <Lightbulb />
        <div>
          <strong>
            {alternate
              ? "Строка " + frame.number + " второго примера"
              : "Пояснение к строке " + frame.number}
          </strong>
          {alternate && (
            <pre className="selected-example-line">
              {frame.source || "Пустая строка"}
            </pre>
          )}
          <p>{explanation}</p>
        </div>
      </div>
      <details className="visual-takeaway">
        <summary>Главная мысль и результат примера</summary>
        <p>{model.summary}</p>
        {(alternate ? model.alternatePrediction : model.prediction) != null && (
          <pre>{alternate ? model.alternatePrediction : model.prediction}</pre>
        )}
      </details>
    </section>
  );
}

export function TaskJourney({ solved }) {
  return (
    <div
      className={"task-journey" + (solved ? " completed" : "")}
      aria-label="Этапы решения задания"
    >
      <span>
        <ScanLine /> Разбери условие
      </span>
      <ArrowRight aria-hidden="true" />
      <span>
        <CodeXml /> Собери решение
      </span>
      <ArrowRight aria-hidden="true" />
      <span>
        <Check /> {solved ? "Выполнено" : "Проверь результат"}
      </span>
    </div>
  );
}
