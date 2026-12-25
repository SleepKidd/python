import React, { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Square,
} from "lucide-react";
import RuntimeScene from "./RuntimeScene.jsx";
import { createWorkerSession } from "./editorSession.js";
import { exampleParameters, applyParameters } from "./inlinePythonModel.js";
import "./inline-python.css";

export default function InlinePython({ data }) {
  const [alternate, setAlternate] = useState(false),
    [values, setValues] = useState({}),
    [input, setInput] = useState(data[10]?.exampleInput || "");
  const [customSource, setCustomSource] = useState(null);
  const source = customSource ?? (alternate ? data[10].example2 : data[3]);
  const parameters = useMemo(() => exampleParameters(source), [source]);
  const [session] = useState(() =>
    createWorkerSession({
      openWorker: () =>
        new Worker(import.meta.env.BASE_URL + "run.js?v=trace-objects-4"),
    }),
  );
  const [started, setStarted] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [steps, setSteps] = useState([]),
    [runSource, setRunSource] = useState(""),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1100);
  let effective = source,
    invalid = "";
  try {
    effective = applyParameters(source, parameters, values);
  } catch (error) {
    invalid = error.message;
  }
  function run() {
    session.stop();
    setPlaying(false);
    setSteps([]);
    setIndex(0);
    if (invalid) {
      setMessage(invalid);
      setBusy(false);
      return;
    }
    setBusy(true);
    setMessage("Загрузка Python…");
    setRunSource(effective);
    session.start(
      { code: effective, inputs: [input], trace: true },
      {
        ready: () => setMessage("Выполняем пример…"),
        failure: (error) => {
          setBusy(false);
          setMessage(error);
        },
        results: (results) => {
          const result = results[0];
          setBusy(false);
          setSteps(result.steps);
          setIndex(0);
          setPlaying(result.steps.length > 1);
          setMessage(
            result.error ||
              (result.steps.length >= 300
                ? "Показаны первые 300 событий выполнения."
                : result.steps.length
                  ? "Пример рассчитан."
                  : "Нет отображаемых шагов."),
          );
        },
      },
    );
  }
  useEffect(() => {
    session.stop();
    setBusy(false);
    setPlaying(false);
    setSteps([]);
    setIndex(0);
    if (!started) return;
    setMessage(invalid || "Данные изменились — пересчитываем пример…");
    const timer = setTimeout(run, 650);
    return () => {
      clearTimeout(timer);
      session.stop();
    };
  }, [started, effective, input, invalid]);
  useEffect(() => () => session.stop(), [session]);
  useEffect(() => {
    if (!playing) return;
    if (index >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(
      () => setIndex((current) => Math.min(current + 1, steps.length - 1)),
      speed,
    );
    return () => clearTimeout(timer);
  }, [playing, index, steps.length, speed]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, []);
  const jump = (value) => {
    setPlaying(false);
    setIndex(value);
  };
  return (
    <section
      id="python-inline"
      className="card inline-python"
      aria-label="Живой Python в уроке"
    >
      <span className="lesson-kicker">Измени данные → запусти → наблюдай</span>
      <h3>Лаборатория этого урока</h3>
      <p>
        Одна кнопка запускает пример и анимацию памяти. После первого запуска
        изменения данных пересчитываются автоматически. Открывать редактор не
        нужно.
      </p>
      {data[10]?.example2 && (
        <div
          className="segmented"
          role="group"
          aria-label="Пример для живого запуска"
        >
          {[false, true].map((value) => (
            <button
              type="button"
              key={String(value)}
              aria-pressed={alternate === value}
              className={alternate === value ? "chosen" : ""}
              onClick={() => {
                // The input effect owns cancellation. Re-selecting the active
                // example must not kill a run when its inputs did not change.
                setAlternate(value);
                setCustomSource(null);
                setValues({});
                setInput(
                  value
                    ? data[10].example2Input || ""
                    : data[10].exampleInput || "",
                );
              }}
            >
              {value ? "Второй пример" : "Первый пример"}
            </button>
          ))}
        </div>
      )}
      <div className="inline-parameters">
        {parameters.map((param) => (
          <label key={param.id}>
            <span>{param.label}</span>
            <input
              aria-label={"Исходное значение " + param.label}
              value={values[param.id] ?? param.value}
              onChange={(event) =>
                setValues({ ...values, [param.id]: event.target.value })
              }
              spellCheck={false}
            />
          </label>
        ))}
      </div>
      {parameters.length > 0 && (
        <p className="muted">
          Текстовые значения вводи в кавычках; для range можно указать одно, два
          или три целых числа через запятую.
        </p>
      )}
      {/\binput\s*\(|\bstdin\b/.test(source) && (
        <label className="inline-stdin">
          Ввод программы · каждое значение с новой строки
          <textarea
            aria-label="Данные ввода живого примера"
            rows={3}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
      )}
      <details>
        <summary>Код запускаемого примера</summary>
        <pre>{effective}</pre>
        <label className="inline-stdin">
          Дополнительная настройка примера прямо здесь
          <textarea
            aria-label="Код живого эксперимента"
            rows={7}
            spellCheck={false}
            value={effective}
            onChange={(event) => {
              setCustomSource(event.target.value);
              setValues({});
            }}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setCustomSource(null);
            setValues({});
          }}
        >
          Восстановить исходный пример
        </button>
      </details>
      {invalid && <p role="alert">{invalid}</p>}
      <div className="row inline-controls">
        <button
          className="primary"
          disabled={!!invalid || busy}
          onClick={() => {
            if (!started) setStarted(true);
            else run();
          }}
        >
          <Play />
          {busy
            ? "Запускаем…"
            : started
              ? "Запустить заново"
              : "Запустить анимацию"}
        </button>
        {busy && (
          <button
            onClick={() => {
              session.stop();
              setBusy(false);
              setMessage("Выполнение остановлено.");
            }}
          >
            <Square />
            Стоп
          </button>
        )}
        {!!steps.length && (
          <>
            <button
              disabled={index >= steps.length - 1 && !playing}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? "Пауза" : "Продолжить"}
            </button>
            <button
              aria-label="Предыдущий шаг живого примера"
              disabled={!index}
              onClick={() => jump(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Следующий шаг живого примера"
              disabled={index >= steps.length - 1}
              onClick={() => jump(index + 1)}
            >
              <ChevronRight />
            </button>
            <button aria-label="Сначала живой пример" onClick={() => jump(0)}>
              <RotateCcw />
            </button>
            <select
              aria-label="Темп живого примера"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            >
              <option value={1800}>Медленно</option>
              <option value={1100}>Обычно</option>
              <option value={500}>Быстро</option>
            </select>
          </>
        )}
      </div>
      <p role="status" className="inline-status">
        {message}{" "}
        {!!steps.length && (
          <span>
            {" "}
            ·{" "}
            {index === steps.length - 1
              ? "Конец воспроизведения"
              : playing
                ? "Воспроизведение"
                : "Пауза"}{" "}
            · Шаг {index + 1} из {steps.length}
          </span>
        )}
      </p>
      {!!steps.length && (
        <RuntimeScene
          steps={steps}
          index={index}
          source={runSource}
          jump={jump}
        />
      )}
      <p className="muted">
        Сначала Python вычисляет пример, затем показывается запись исполнения.
        Значения — перед строкой. Для больших программ отображаются до 300
        событий; числа повторов и вывод зависят от исходных данных.
      </p>
    </section>
  );
}
