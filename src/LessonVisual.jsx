import React, { useState } from "react";
import {
  ArrowRight,
  GitBranch,
  Repeat2,
  Lightbulb,
  Check,
  CodeXml,
  ScanLine,
} from "lucide-react";
import { lessonVisual } from "./lessonVisualModel.js";
import "./lesson-visual.css";

export default function LessonVisual({ title, course }) {
  const model = lessonVisual(title, course);
  const [selected, select] = useState(0);
  const Icon =
    model.kind === "branch"
      ? GitBranch
      : model.kind === "loop"
        ? Repeat2
        : ScanLine;
  return (
    <section
      className={"lesson-visual diagram-" + model.kind}
      aria-label="Наглядная схема темы"
    >
      <div className="visual-caption">
        <span>
          <Icon /> Наглядно
        </span>
        <small>Выбери шаг, чтобы узнать больше</small>
      </div>
      <h3>{model.title}</h3>
      <div className="concept-track" role="group" aria-label="Шаги схемы">
        {model.nodes.map(([name], index) => (
          <React.Fragment key={name}>
            {index > 0 && (
              <ArrowRight className="concept-arrow" aria-hidden="true" />
            )}
            <button
              type="button"
              className={
                "concept-node" + (selected === index ? " selected" : "")
              }
              aria-pressed={selected === index}
              onClick={() => select(index)}
            >
              <span className="concept-index">0{index + 1}</span>
              <strong>{name}</strong>
              {model.kind === "branch" && index > 0 && (
                <small>{index === 1 ? "Ветка «да»" : "Ветка «нет»"}</small>
              )}
            </button>
          </React.Fragment>
        ))}
      </div>
      {model.kind === "loop" && (
        <div className="loop-back" aria-hidden="true">
          <Repeat2 /> Возврат к проверке
        </div>
      )}
      {model.kind === "branch" && (
        <p className="branch-note">
          Из условия выбирается одна из двух веток; они не выполняются друг за
          другом.
        </p>
      )}
      <div className="concept-detail" role="status">
        <Lightbulb />
        <p>
          <strong>{model.nodes[selected][0]}.</strong>{" "}
          {model.nodes[selected][1]}
        </p>
      </div>
      <p className="concept-footnote">{model.note}</p>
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
        {solved ? <Check /> : <Check />}{" "}
        {solved ? "Выполнено" : "Проверь результат"}
      </span>
    </div>
  );
}
