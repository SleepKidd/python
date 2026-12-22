import { Trace } from "./Trace";
import React, { useEffect, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import "./tools-glass.css";
import { keymap } from "@codemirror/view";
import { Compartment, EditorState } from "@codemirror/state";
import { indentWithTab } from "@codemirror/commands";
import {
  Play,
  Square,
  Copy,
  RotateCcw,
  Download,
  StepForward,
  Maximize,
  Minimize,
  CodeXml,
  Terminal,
} from "lucide-react";
import { state, set, save, useData } from "./store";
import { compareTests, createWorkerSession } from "./editorSession";

// Only editor presentation is switched; a compartment keeps the same document,
// selection, undo history, trace and worker session alive across theme changes.
const codeSyntax = syntaxHighlighting(
  HighlightStyle.define([
    {
      tag: [tags.keyword, tags.modifier, tags.operatorKeyword],
      color: "var(--syntax-keyword)",
      fontWeight: "600",
    },
    {
      tag: [tags.string, tags.regexp, tags.escape],
      color: "var(--syntax-string)",
    },
    {
      tag: [tags.number, tags.atom, tags.bool, tags.null],
      color: "var(--syntax-number)",
    },
    {
      tag: [tags.comment, tags.meta],
      color: "var(--syntax-comment)",
      fontStyle: "italic",
    },
    {
      tag: [
        tags.function(tags.definition(tags.variableName)),
        tags.function(tags.variableName),
        tags.standard(tags.variableName),
      ],
      color: "var(--syntax-function)",
    },
    {
      tag: [tags.typeName, tags.className, tags.namespace, tags.self],
      color: "var(--syntax-type)",
    },
    { tag: tags.operator, color: "var(--syntax-operator)" },
    { tag: tags.invalid, color: "var(--red)" },
  ]),
);
function codeTheme(dark) {
  return [
    EditorView.theme(
      {
        "&": { color: "var(--txt)", backgroundColor: "var(--code-bg)" },
        ".cm-content": { caretColor: "var(--accent)", padding: "14px 0" },
        ".cm-line": { padding: "0 12px" },
        ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--accent)" },
        "&.cm-focused": { outline: "none" },
        "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
          {
            backgroundColor: "var(--code-selection) !important",
          },
        ".cm-gutters": {
          backgroundColor: "var(--code-gutter)",
          color: "var(--dim)",
          borderRight: "1px solid var(--edge)",
        },
        ".cm-activeLine, .cm-activeLineGutter": {
          backgroundColor: "var(--tint)",
        },
        ".cm-matchingBracket, .cm-nonmatchingBracket": {
          backgroundColor: "var(--code-selection)",
        },
        ".cm-tooltip, .cm-panels": {
          backgroundColor: "var(--panel-solid, var(--bg))",
          color: "var(--txt)",
          borderColor: "var(--edge-strong, var(--edge))",
        },
        ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
          backgroundColor: "var(--tint)",
          color: "var(--txt)",
        },
        ".cm-searchMatch": {
          backgroundColor: "var(--code-selection)",
          outline: "1px solid var(--accent)",
        },
        ".cm-foldPlaceholder": {
          color: "var(--dim)",
          backgroundColor: "var(--hover)",
          borderColor: "var(--edge)",
        },
      },
      { dark },
    ),
    codeSyntax,
  ];
}
const codeDark = codeTheme(true);
const codeLight = codeTheme(false);

const messages = {
  SyntaxError: "Проверь скобки, кавычки и двоеточия.",
  IndentationError: "Внутри блока нужен одинаковый отступ.",
  TabError: "Не смешивай пробелы и табуляцию в отступах.",
  ValueError: "Проверь формат значения и преобразования.",
  TypeError: "Проверь типы аргументов и операнды.",
  NameError: "Сверь регистр имени и порядок присваиваний.",
  IndexError: "Индексы начинаются с нуля и заканчиваются перед длиной.",
  KeyError: "Проверь наличие ключа в словаре.",
  EOFError: "Добавь строку ввода для каждого input().",
  ZeroDivisionError: "Отдельно обработай нулевой делитель.",
  AttributeError: "У объекта нет такого метода или поля.",
  FileNotFoundError:
    "Проверь путь и создай необходимый файл в текущем запуске. Файлы временные.",
  ModuleNotFoundError:
    "Эта библиотека не доступна во встроенной среде. Проверь имя или запусти код в локальном Python.",
  RecursionError: "Проверь базовый случай рекурсии и приближение к нему.",
};
function explain(error) {
  const last = error.trimEnd().split("\n").at(-1);
  return (
    Object.entries(messages).find(
      ([name]) => last.startsWith(name + ":") || last === name,
    )?.[1] || "Начни с последней строки ошибки."
  );
}

export default function Editor({
  id = "free",
  initial = 'name = input()\nprint("Привет,", name)',
  task,
  onResult,
  defaultInput = "Алексей",
}) {
  const data = useData();
  const { font } = data;
  const inputDefault = task?.[2]?.[0] ?? (id === "free" ? defaultInput : "");
  const stdin = data.stdin?.[id] ?? inputDefault;
  const host = useRef(null),
    panel = useRef(null),
    view = useRef(null);
  const [session] = useState(() =>
    createWorkerSession({
      openWorker: () => new Worker(import.meta.env.BASE_URL + "run.js"),
    }),
  );
  const [editable] = useState(() => new Compartment());
  const [appearance] = useState(() => new Compartment());
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const dark = data.theme === "dark" || (data.theme === "auto" && systemDark);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [status, S] = useState(""),
    [out, O] = useState(""),
    [steps, T] = useState([]),
    [traceSource, TS] = useState(""),
    [i, J] = useState(0),
    [speed, V] = useState(700),
    [auto, A] = useState(false),
    [full, F] = useState(false),
    [notice, Notice] = useState("");

  function lock(value) {
    view.current?.dispatch({
      effects: editable.reconfigure([
        EditorState.readOnly.of(value),
        EditorView.editable.of(!value),
      ]),
    });
  }
  useEffect(() => {
    const v = (view.current = new EditorView({
      parent: host.current,
      doc: state.code[id] ?? initial,
      extensions: [
        basicSetup,
        python(),
        appearance.of(dark ? codeDark : codeLight),
        EditorView.lineWrapping,
        editable.of([
          EditorState.readOnly.of(false),
          EditorView.editable.of(true),
        ]),
        EditorView.contentAttributes.of({ "aria-label": "Код Python" }),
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
    S("");
    O("");
    T([]);
    J(0);
    A(false);
    return () => {
      session.stop();
      v.destroy();
      if (view.current === v) view.current = null;
    };
  }, [id, initial, session, editable, appearance]);
  useEffect(() => {
    view.current?.dispatch({
      effects: appearance.reconfigure(dark ? codeDark : codeLight),
    });
  }, [dark, appearance]);
  useEffect(() => {
    function changed() {
      F(document.fullscreenElement === panel.current);
    }
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement === panel.current)
        document.exitFullscreen?.().catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (auto && i < steps.length - 1) {
      const timer = setTimeout(
        () => J((previous) => Math.min(previous + 1, steps.length - 1)),
        speed,
      );
      return () => clearTimeout(timer);
    }
    A(false);
  }, [auto, i, speed, steps]);

  async function toggleFullscreen() {
    Notice("");
    try {
      if (document.fullscreenElement === panel.current) {
        await document.exitFullscreen();
      } else if (panel.current?.requestFullscreen) {
        await panel.current.requestFullscreen();
      } else {
        Notice("Полноэкранный режим не поддерживается этим браузером.");
      }
    } catch {
      Notice("Не удалось открыть полноэкранный режим.");
    }
  }
  function finish(text) {
    session.stop();
    lock(false);
    S("");
    O(text);
  }
  function run(check = false, trace = false) {
    // React state updates are asynchronous; the session itself is the run lock.
    if (session.active || !view.current) return;
    if (check && (!task?.[2]?.length || task[2].length !== task?.[4]?.length)) {
      O("Для задания не настроены тесты. Проверь описание задачи.");
      return;
    }
    const source = view.current.state.doc.toString();
    const inputs = check ? [...task[2]] : [stdin];
    A(false);
    T([]);
    J(0);
    O("");
    Notice("");
    TS(source);
    S("Загрузка Python…");
    lock(true);
    session.start(
      { code: source, inputs, trace },
      {
        ready: () => S("Выполнение…"),
        failure: (message, kind) => {
          finish(message);
          if (kind === "run-timeout")
            onResult?.(false, { kind, error: message });
        },
        results: (results) => {
          if (trace) T(results[0].steps);
          if (check) {
            const verdict = compareTests(results, inputs, task[4]);
            if (verdict.kind === "invalid") {
              finish("Некорректные данные проверки. Попробуй ещё раз.");
              return;
            }
            if (verdict.kind === "passed") {
              finish(
                results.map((_, n) => "✓ Тест " + (n + 1)).join("\n") +
                  "\nВсе тесты пройдены",
              );
              onResult?.(true, { kind: "passed", total: results.length });
              return;
            }
            const n = verdict.index;
            const tested = results
              .slice(0, n)
              .map((_, j) => "✓ Тест " + (j + 1) + "\n")
              .join("");
            const prefix =
              tested +
              "Тест " +
              (n + 1) +
              " · " +
              (verdict.kind === "error"
                ? "Ошибка выполнения"
                : "Проверь результат") +
              "\nВвод: " +
              inputs[n] +
              "\n";
            const r = results[n];
            finish(
              prefix +
                (verdict.kind === "error"
                  ? r.out + "\n" + r.error + "\n" + explain(r.error)
                  : "Ожидалось: " + task[4][n] + "\nПолучено: " + r.out),
            );
            onResult?.(false, {
              kind: verdict.kind,
              index: n,
              input: inputs[n],
              expected: task[4][n],
              actual: r.out,
              error: r.error,
            });
            return;
          }
          const r = results[0];
          finish(
            r.error
              ? (r.rawOut ?? r.out) + "\n" + r.error + "\n" + explain(r.error)
              : (r.rawOut ?? r.out) || "Выполнено без вывода",
          );
          if (r.error)
            onResult?.(false, {
              kind: "error",
              input: inputs[0],
              actual: r.out,
              error: r.error,
            });
        },
      },
    );
  }

  const current = steps[i];
  const sourceLine = traceSource.split("\n")[current?.[0] - 1] || "";
  return (
    <section
      className="editor tools-editor"
      aria-busy={!!status}
      ref={panel}
      style={
        full
          ? {
              overflow: "auto",
              margin: 0,
              border: 0,
              borderRadius: 0,
              padding: "clamp(14px, 3vw, 36px)",
              maxHeight: "100vh",
            }
          : undefined
      }
    >
      <div className="row editor-toolbar">
        <strong className="editor-file">
          <CodeXml aria-hidden="true" size={18} />
          main.py
        </strong>
        <span className="grow" />
        <button
          aria-label="Уменьшить шрифт"
          disabled={font <= 12}
          onClick={() => save({ font: font - 1 })}
        >
          А−
        </button>
        <button
          aria-label="Увеличить шрифт"
          disabled={font >= 26}
          onClick={() => save({ font: font + 1 })}
        >
          А+
        </button>
        <button
          title="Копировать код"
          aria-label="Копировать код"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                view.current.state.doc.toString(),
              );
              Notice("Код скопирован");
            } catch {
              Notice("Скопируй код через Ctrl+A и Ctrl+C");
            }
          }}
        >
          <Copy />
        </button>
        <button
          title="Сохранить .py"
          aria-label="Сохранить .py"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([view.current.state.doc.toString()], {
                type: "text/x-python;charset=utf-8",
              }),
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
          aria-label="Сбросить код"
          disabled={!!status}
          onClick={() => {
            if (confirm("Вернуть исходный код?")) {
              finish("");
              A(false);
              T([]);
              J(0);
              Notice("");
              const v = view.current;
              v.dispatch({
                changes: { from: 0, to: v.state.doc.length, insert: initial },
              });
              set("code", id, initial);
              set("stdin", id, inputDefault);
            }
          }}
        >
          <RotateCcw />
        </button>
        <button
          title={
            full ? "Выйти из полноэкранного режима" : "Полноэкранный режим"
          }
          aria-label={
            full ? "Выйти из полноэкранного режима" : "Полноэкранный режим"
          }
          onClick={toggleFullscreen}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className="editor-host" ref={host} style={{ fontSize: font }} />
      <label className="editor-input">
        Ввод · по строке на каждый input()
        <textarea
          disabled={!!status}
          value={stdin}
          onChange={(e) => set("stdin", id, e.target.value)}
        />
      </label>
      <div className="row editor-actions">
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
        <section className="editor-trace">
          <div className="row">
            <button
              onClick={() => {
                A(false);
                J(0);
              }}
            >
              Сначала
            </button>
            <button disabled={i === steps.length - 1} onClick={() => A(!auto)}>
              {auto ? "Пауза" : "Авто"}
            </button>
            <button
              disabled={i === 0}
              onClick={() => {
                A(false);
                J(i - 1);
              }}
            >
              ← Шаг
            </button>
            <button
              disabled={i === steps.length - 1}
              onClick={() => {
                A(false);
                J(i + 1);
              }}
            >
              Шаг →
            </button>
            <select
              aria-label="Скорость выполнения"
              value={speed}
              onChange={(e) => V(+e.target.value)}
            >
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
            source={traceSource}
            jump={(j) => {
              A(false);
              J(j);
            }}
          />
          <pre>
            {current[3] === "return"
              ? "Выход из блока"
              : "Перед строкой " + current[0] + " → " + sourceLine}
            {"\n"}
            {Object.entries(current[1])
              .map(([k, v]) => k + " = " + v)
              .join("\n")}
            {"\nВывод: " + current[2]}
          </pre>
          {steps.length >= 300 && (
            <p>
              Показаны только первые 300 событий. Полный вывод доступен в
              консоли.
            </p>
          )}
        </section>
      )}
      <div className="row editor-console-header">
        <strong>
          <Terminal size={17} aria-hidden="true" /> Консоль
        </strong>
        <span className="grow" />
        <button onClick={() => O("")}>Очистить</button>
      </div>
      <pre
        className={"tool-console" + (status ? " console-busy" : "")}
        role="log"
        aria-live="polite"
      >
        {status || out || "›"}
      </pre>
    </section>
  );
}
