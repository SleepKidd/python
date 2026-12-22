import { Trace } from "./Trace";
import React, { useEffect, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import {
  Play,
  Square,
  Copy,
  RotateCcw,
  Download,
  StepForward,
} from "lucide-react";
import { state, set, save, useData } from "./store";
const messages = {
  SyntaxError: "Проверь скобки, кавычки и двоеточия.",
  IndentationError: "Внутри блока нужен одинаковый отступ.",
  ValueError: "Проверь формат значения и преобразования.",
  TypeError: "Проверь типы аргументов и операнды.",
  NameError: "Сверь регистр имени и порядок присваиваний.",
  IndexError: "Индексы начинаются с нуля и заканчиваются перед длиной.",
  KeyError: "Проверь наличие ключа в словаре.",
  EOFError: "Добавь строку ввода для каждого input().",
  ZeroDivisionError: "Отдельно обработай нулевой делитель.",
  AttributeError: "У объекта нет такого метода или поля.",
};
export default function Editor({
  id = "free",
  initial = 'name = input()\nprint("Привет,", name)',
  task,
  onResult,
  defaultInput = "Алексей",
}) {
  const { font } = useData(),
    host = useRef(),
    worker = useRef(),
    timer = useRef(),
    view = useRef();
  const [stdin, I] = useState(
      task?.[2][0] ?? (id === "free" ? defaultInput : ""),
    ),
    [status, S] = useState(""),
    [out, O] = useState(""),
    [steps, T] = useState([]),
    [i, J] = useState(0),
    [speed, V] = useState(700),
    [auto, A] = useState(false);
  const stop = () => {
    clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = null;
  };
  useEffect(() => {
    const v = (view.current = new EditorView({
      parent: host.current,
      doc: state.code[id] ?? initial,
      extensions: [
        basicSetup,
        python(),
        oneDark,
        EditorView.lineWrapping,
        keymap.of([indentWithTab]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            set("code", id, u.state.doc.toString());
            A(false);
            T([]);
          }
        }),
      ],
    }));
    return () => {
      stop();
      v.destroy();
    };
  }, []);
  useEffect(() => {
    if (auto && i < steps.length - 1) {
      let t = setTimeout(() => J(i + 1), speed);
      return () => clearTimeout(t);
    } else A(false);
  }, [auto, i, speed, steps]);
  function finish(text) {
    stop();
    S("");
    O(text);
  }
  function run(check = false, trace = false) {
    stop();
    A(false);
    T([]);
    J(0);
    O("");
    S("Загрузка Python…");
    const runningCode = view.current.state.doc.toString();
    const w = (worker.current = new Worker(
      import.meta.env.BASE_URL + "run.js",
    ));
    const limit = (ms) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () =>
          finish(
            ms === 8000
              ? "Превышено 8 секунд. Проверь условие выхода из цикла."
              : "Не удалось загрузить Python за минуту.",
          ),
        ms,
      );
    };
    limit(60000);
    w.onerror = (e) => finish("Ошибка Worker. " + e.message);
    w.onmessage = ({ data: { ready, results, failure } }) => {
      if (worker.current !== w) return;
      if (ready) {
        limit(8000);
        S("Выполнение…");
        return;
      }
      if (failure || !Array.isArray(results)) {
        finish(failure || "Некорректный ответ");
        return;
      }
      let text = "";
      for (const [j, { out, error, steps }] of results.entries()) {
        if (trace && view.current.state.doc.toString() === runningCode)
          T(steps);
        if (error) {
          finish(
            out +
              "\n" +
              error +
              "\n" +
              (Object.entries(messages).find(([k]) => error.includes(k))?.[1] ||
                "Начни с последней строки ошибки."),
          );
          onResult?.(false);
          return;
        }
        if (check) {
          const expected = task[4][j];
          if (out !== expected) {
            finish(
              text +
                "Тест " +
                (j + 1) +
                " · Проверь результат\nВвод: " +
                task[2][j] +
                "\nОжидалось: " +
                expected +
                "\nПолучено: " +
                out,
            );
            onResult(false);
            return;
          }
          text += "✓ Тест " + (j + 1) + "\n";
        } else text = out || "Выполнено без вывода";
      }
      finish(text + (check ? "Все тесты пройдены" : ""));
      if (check) onResult(true);
    };
    w.postMessage({
      code: view.current.state.doc.toString(),
      inputs: check ? task[2] : [stdin],
      trace,
    });
  }
  const current = steps[i];
  return (
    <section className="editor">
      <div className="row">
        <strong>main.py</strong>
        <span className="grow" />{" "}
        <button disabled={font <= 12} onClick={() => save({ font: font - 1 })}>
          А−
        </button>
        <button disabled={font >= 26} onClick={() => save({ font: font + 1 })}>
          А+
        </button>
        <button
          title="Копировать код"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                view.current.state.doc.toString(),
              );
              O("Код скопирован");
            } catch {
              O("Скопируй код через Ctrl+A и Ctrl+C");
            }
          }}
        >
          <Copy />
        </button>
        <button
          title="Сохранить .py"
          onClick={() => {
            let a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([view.current.state.doc.toString()]),
            );
            a.download = "main.py";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          <Download />
        </button>
        <button
          title="Сбросить код"
          onClick={() => {
            if (confirm("Вернуть исходный код?")) {
              finish("");
              let v = view.current;
              v.dispatch({
                changes: { from: 0, to: v.state.doc.length, insert: initial },
              });
              I(task?.[2][0] ?? "");
            }
          }}
        >
          <RotateCcw />
        </button>
      </div>
      <div
        ref={host}
        style={{ fontSize: font, pointerEvents: status ? "none" : "auto" }}
      />
      <label>
        Ввод · по строке на каждый input()
        <textarea value={stdin} onChange={(e) => I(e.target.value)} />
      </label>
      <div className="row">
        <button className="primary" disabled={!!status} onClick={() => run()}>
          <Play />
          Запустить
        </button>
        {task && (
          <button disabled={!!status} onClick={() => run(true)}>
            Проверить
          </button>
        )}
        <button disabled={!!status} onClick={() => run(false, true)}>
          <StepForward />
          По шагам
        </button>
        <button disabled={!status} onClick={() => finish("Остановлено")}>
          <Square />
          Стоп
        </button>
      </div>
      {current && (
        <section>
          <div className="row">
            <button onClick={() => J(0)}>Сначала</button>
            <button onClick={() => A(!auto)}>{auto ? "Пауза" : "Авто"}</button>
            <button disabled={i === steps.length - 1} onClick={() => J(i + 1)}>
              Шаг →
            </button>
            <select value={speed} onChange={(e) => V(+e.target.value)}>
              {[1400, 700, 350].map((x, j) => (
                <option key={x} value={x}>
                  {["0.5×", "1×", "2×"][j]}
                </option>
              ))}
            </select>
            {i + 1} / {steps.length} · до 300 шагов
          </div>
          <Trace
            steps={steps}
            index={i}
            source={view.current.state.doc.toString()}
            jump={(j) => {
              A(false);
              J(j);
            }}
          />
          <pre>
            {current[3] === "return"
              ? "Выход из блока"
              : "Перед строкой " +
                current[0] +
                " → " +
                view.current.state.doc.line(current[0]).text}
            {"\n"}
            {Object.entries(current[1])
              .map(([k, v]) => k + " = " + v)
              .join("\n")}
            {"\nВывод: " + current[2]}
          </pre>
        </section>
      )}
      <div className="row">
        Консоль
        <span className="grow" />
        <button onClick={() => O("")}>Очистить</button>
      </div>
      <pre role="log">{status || out || "›"}</pre>
    </section>
  );
}
