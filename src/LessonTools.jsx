import React, { useState } from "react";
import "./lesson-tools.css";
import { messages, commonMistakes } from "./pythonHelp";

// The code shown here is the original example, not the student's edited draft.
function lineClues(line) {
  const s = line.trim();
  if (!s) return "Пустая строка отделяет части программы для удобства чтения.";
  if (s.startsWith("#"))
    return "После # до конца строки находится комментарий: Python не выполняет его как команду.";
  const clues = [];
  if (/^\s+/.test(line))
    clues.push("Отступ показывает, что эта строка относится к блоку выше.");
  if (/\bprint\s*\(/.test(s))
    clues.push(
      "print() показывает переданные ему значения. Скобки обозначают вызов; значения внутри них — аргументы.",
    );
  if (/\binput\s*\(/.test(s))
    clues.push("input() получает одну строку текста из данных ввода.");
  if (/^\w+\s*=(?!=)/u.test(s))
    clues.push(
      "Сначала Python вычисляет правую часть равенства, затем связывает имя слева с полученным значением.",
    );
  if (/^(if|elif)\b/.test(s))
    clues.push(
      "Python проверяет условие после этого слова. Если оно истинно, выполняется связанный блок с отступом.",
    );
  if (/^else\s*:/.test(s))
    clues.push(
      "Этот блок выполняется, если предыдущие условия цепочки не подошли.",
    );
  if (/^for\b/.test(s))
    clues.push(
      "Цикл получает следующее значение из перебираемых данных и выполняет блок для него.",
    );
  if (/^while\b/.test(s))
    clues.push("Перед каждым повтором цикла проверяется условие.");
  if (/^def\b/.test(s))
    clues.push(
      "Эта строка определяет функцию. Код в её теле выполняется при вызове, а не только из-за объявления.",
    );
  if (/^return\b/.test(s))
    clues.push(
      "return завершает текущий вызов функции и передаёт результат вызывающему коду.",
    );
  if (/^import\b|^from\b/.test(s))
    clues.push("Импорт открывает доступ к именам из другого модуля.");
  if (/^class\b/.test(s))
    clues.push(
      "class начинает определение класса — описания поведения и свойств его экземпляров.",
    );
  if (/^try\s*:/.test(s))
    clues.push("Python попытается выполнить блок с отступом ниже.");
  if (/^except\b/.test(s))
    clues.push(
      "Это обработчик подходящего исключения, возникшего при выполнении try.",
    );
  if (/^with\b/.test(s))
    clues.push(
      "with управляет входом и выходом из контекста работы с ресурсом.",
    );
  return clues.join(" ");
}

export function LineBreakdown({ example, lines, steps, solution = false }) {
  const source = example.split("\n");
  const [selected, select] = useState(0);
  const explanation = lines?.[selected] || lineClues(source[selected]);
  return (
    <section className="card line-breakdown" aria-label="Построчный разбор">
      <h3>Разбираем код по строкам</h3>
      <p className="muted">
        Нажми на строку, чтобы узнать, что она означает.{" "}
        {solution
          ? "Это один из возможных вариантов решения. Попробуй переписать его самостоятельно в редакторе выше."
          : "Здесь показан исходный пример — изменить его можно в редакторе ниже."}
      </p>
      <div className="code-lines" role="group" aria-label="Строки примера">
        {source.map((line, i) => (
          <button
            key={i}
            onClick={() => select(i)}
            aria-pressed={i === selected}
            aria-label={`Строка ${i + 1}: ${line || "пустая строка"}`}
            className={i === selected ? "chosen" : ""}
          >
            <span>{i + 1}</span>
            <code>{line || " "}</code>
          </button>
        ))}
      </div>
      <div className="line-explanation" aria-live="polite">
        <b>Строка {selected + 1}</b>
        <p>
          {explanation ||
            "Для этой строки используй общий разбор примера ниже."}
        </p>
        {!lines?.[selected] && (
          <details>
            <summary>Общий смысл примера</summary>
            <p>{steps}</p>
          </details>
        )}
      </div>
    </section>
  );
}

const definitions = [
  [
    "Код",
    "Текст инструкций, написанный по правилам языка программирования.",
    "a0-0",
    ["код", "инструкц"],
  ],
  [
    "Алгоритм",
    "Конечная последовательность понятных шагов для решения задачи. Алгоритм можно записать словами, схемой или кодом.",
    "a0-1",
    ["алгоритм"],
  ],
  [
    "Python",
    "Язык программирования и название его популярной реализации. Встроенный редактор запускает Python в браузере.",
    "a0-2",
    ["python"],
  ],
  [
    "Интерпретатор",
    "Программа, которая обрабатывает и выполняет код по правилам языка.",
    "a0-3",
    ["интерпретатор"],
  ],
  [
    "Терминал",
    "Окно для ввода текстовых команд операционной системе. Не путай с редактором кода.",
    "a0-4",
    ["терминал"],
  ],
  [
    "Функция",
    "Именованное или доступное по ссылке действие, которое можно вызвать. Например, print() выводит данные.",
    "a6-0",
    ["функци", "print(", "input("],
  ],
  [
    "Аргумент",
    "Значение, переданное функции при вызове. В print(5) аргумент — число 5.",
    "a6-2",
    ["аргумент"],
  ],
  [
    "Переменная",
    "Имя, через которое можно обращаться к значению. В Python имя может начать указывать на другой объект.",
    "a1-2",
    ["переменн", "присваив"],
  ],
  [
    "Строка (str)",
    "Значение, содержащее текст. В исходном коде обычный текст записывают в кавычках.",
    "a1-7",
    ["строк", "кавыч"],
  ],
  [
    "Тип",
    "Определяет, какие значения бывают и какие действия с ними разрешены.",
    "a1-4",
    ["тип", "int(", "float("],
  ],
  [
    "Условие",
    "Проверка, результат которой истинный или ложный. От неё зависит выбор действий.",
    "a2-1",
    ["услови", "if"],
  ],
  [
    "Цикл",
    "Повторение блока действий. Повтор может зависеть от количества элементов или условия.",
    "a3-0",
    ["цикл", "while", "for"],
  ],
  [
    "Индекс",
    "Номер позиции элемента. В списках и строках Python счёт начинается с нуля.",
    "a4-1",
    ["индекс"],
  ],
  [
    "Список",
    "Упорядоченная изменяемая коллекция значений. Элементы заключают в квадратные скобки.",
    "a4-0",
    ["список", "списк"],
  ],
  [
    "Модуль и библиотека",
    "Модуль — часть программы со своими именами. Библиотека — набор готовых средств для решения задач.",
    "b0-0",
    ["модул", "библиотек"],
  ],
  [
    "Исключение",
    "Сообщение о проблеме при выполнении программы, которую можно обработать.",
    "b2-0",
    ["исключени", "error", "ошибк"],
  ],
  [
    "Сеть",
    "Устройства и связи между ними, по которым передают данные.",
    "n0-0",
    ["сеть", "сетев"],
  ],
  [
    "Протокол",
    "Согласованные правила обмена сообщениями между устройствами или программами.",
    "n0-0",
    ["протокол"],
  ],
  [
    "Сервер",
    "Программа, которая предоставляет услугу или данные другим программам — клиентам. Сервером называют и устройство, на котором она работает.",
    "n0-1",
    ["сервер"],
  ],
  [
    "Пакет",
    "Единица данных с управляющей информацией, которая передаётся по сети.",
    "n0-0",
    ["пакет"],
  ],
  [
    "IP-адрес",
    "Числовой адрес сетевого интерфейса, помогающий доставить пакеты в нужную сеть и к нужному получателю.",
    "n3-1",
    ["ip", "ipv4", "ipv6"],
  ],
  [
    "MAC-адрес",
    "Адрес сетевого интерфейса, используемый при локальной доставке кадров. Может меняться или быть случайным.",
    "n2-3",
    ["mac"],
  ],
  [
    "Шлюз",
    "Устройство, через которое пакеты отправляют в другие сети.",
    "n1-2",
    ["шлюз", "маршрутизатор"],
  ],
  [
    "DNS",
    "Система, которая по имени, например study.test, помогает получить сетевой адрес и другие записи.",
    "n7-1",
    ["dns"],
  ],
  [
    "DHCP",
    "Протокол, который автоматически выдаёт устройствам IP-адрес и другие параметры сети на определённый срок.",
    "n7-0",
    ["dhcp"],
  ],
  [
    "Конфиденциальность",
    "Информация раскрывается только тем, кому разрешён доступ.",
    "s0-0",
    ["конфиденциальност"],
  ],
  [
    "Целостность",
    "Данные не меняются и не уничтожаются без разрешения.",
    "s0-0",
    ["целостност"],
  ],
  [
    "Доступность",
    "Данные или услуги доступны тем, кому они нужны, в нужное время.",
    "s0-0",
    ["доступност"],
  ],
  [
    "Аутентификация",
    "Проверка того, что предъявитель действительно владеет нужным средством подтверждения личности.",
    "s1-0",
    ["аутентификац"],
  ],
  [
    "Шифрование",
    "Преобразование данных с помощью ключа так, чтобы без нужного ключа содержание нельзя было прочитать.",
    "s2-1",
    ["шифр", "криптограф"],
  ],
  [
    "Хеш",
    "Результат преобразования данных в значение фиксированной длины. Обычно не предназначен для обратного восстановления исходных данных.",
    "s2-3",
    ["хеш", "хэш"],
  ],
];
export function Glossary({ context }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const source = context?.toLowerCase() || "";
  const words = source.match(/[\p{L}\p{N}_]+/gu) || [];
  const matches = (t) =>
    t.includes("(")
      ? source.includes(t)
      : words.some((w) => (t.length < 4 ? w === t : w.startsWith(t)));
  const candidates = context
    ? definitions.filter((d) => d[3].some(matches)).slice(0, 7)
    : definitions;
  const filtered = candidates.filter(
    (d) =>
      !q || d[0].toLowerCase().includes(q) || d[1].toLowerCase().includes(q),
  );
  if (!candidates.length) return null;
  const entries = (
    <div className="glossary-list">
      {filtered.map(([term, meaning, id]) => (
        <details key={term}>
          <summary>{term}</summary>
          <p>{meaning}</p>
          <a className="sub" href={`#/lesson/${id}`}>
            Урок с подробностями
          </a>
        </details>
      ))}
    </div>
  );
  if (context)
    return (
      <details className="lesson-glossary">
        <summary>
          Незнакомые термины: {candidates.map((d) => d[0]).join(", ")}
        </summary>
        {entries}
        <a className="sub" href="#/terms">
          Открыть словарь
        </a>
      </details>
    );
  return (
    <section className="lesson-glossary">
      <label>
        Найти термин
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Например, IP-адрес"
        />
      </label>
      {entries}
      {!filtered.length && <p>Не нашли такой термин. Попробуй другое слово.</p>}
    </section>
  );
}

const symbols = [
  [
    "( )",
    "Скобки: вызывают функцию или группируют вычисления.",
    "print(2 + 3)",
  ],
  [
    "\" \" / ' '",
    "Кавычки: обозначают текст, а не имя переменной.",
    'print("Привет")',
  ],
  ["=", "Присваивание: связать имя с вычисленным значением.", "age = 10"],
  ["==", "Сравнение на равенство: результат True или False.", "age == 10"],
  ["+ − * /", "Сложение, вычитание (-), умножение и деление.", "2 * 3"],
  ["#", "Комментарий: текст для человека до конца строки.", "# Считаем книги"],
  [":", "Начало блока в if, for, def и других конструкциях.", "if age == 10:"],
  ["[ ]", "Создание списка или обращение к элементу по индексу.", "books[0]"],
  [",", "Разделяет значения, например аргументы функции.", "print(2, 3)"],
  [".", "Обращение к атрибуту или методу объекта.", "name.lower()"],
];
export function SymbolReference() {
  return (
    <details className="card">
      <summary>Справочник символов Python</summary>
      <div className="symbol-list">
        {symbols.map(([sign, meaning, ex]) => (
          <div key={sign}>
            <code>{sign}</code>
            <span>{meaning}</span>
            <code>{ex}</code>
          </div>
        ))}
      </div>
    </details>
  );
}

const sequences = {
  "n0-0": {
    title: "Как сообщение проходит по сети",
    items: [
      "Ноутбук готовит сообщение для принтера.",
      "Сообщение передаётся по доступному каналу.",
      "Принтер получает сообщение и отвечает о приёме.",
    ],
  },
  "n7-0": {
    title: "Как DHCP выдаёт адрес",
    items: [
      "Discover: устройство ищет сервер DHCP.",
      "Offer: сервер предлагает IP-адрес и параметры.",
      "Request: устройство сообщает, какое предложение выбирает.",
      "ACK: сервер подтверждает аренду; теперь устройство применяет настройки.",
    ],
  },
  "n7-1": {
    title: "Как имя превращается в адрес",
    items: [
      "Браузер запрашивает адрес study.test у DNS-резолвера.",
      "Резолвер проверяет свои записи и кэш.",
      "Резолвер возвращает IP-адрес, если запись найдена.",
      "Браузер может использовать полученный адрес для соединения.",
    ],
  },
  "n7-5": {
    title: "Рекурсивный поиск DNS без сохранённого ответа",
    items: [
      "Клиент задаёт вопрос своему рекурсивному резолверу.",
      "Корневой DNS указывает, где искать сервер зоны верхнего уровня.",
      "Сервер зоны верхнего уровня сообщает, где искать авторитетный сервер домена.",
      "Авторитетный сервер передаёт запись, а резолвер сохраняет её на срок TTL и отвечает клиенту.",
    ],
  },
  "n6-1": {
    title: "Установление TCP-соединения",
    items: [
      "Клиент → сервер: SYN (запрос на соединение).",
      "Сервер → клиент: SYN-ACK (подтверждение и собственный запрос).",
      "Клиент → сервер: ACK (подтверждение).",
      "При успешном обмене стороны могут отправлять данные.",
    ],
  },
  "a0-1": {
    title: "Алгоритм приготовления чая",
    items: [
      "Наполнить чайник водой.",
      "Вскипятить воду.",
      "Положить чай в чашку и залить водой.",
      "Подождать, пока чай заварится.",
    ],
  },
};
function StepSequence({ model }) {
  const [step, setStep] = useState(0);
  return (
    <section className="card lesson-demo">
      <h3>{model.title}</h3>
      <div className="demo-chain">
        {model.items.map((item, index) => (
          <React.Fragment key={item}>
            {index !== 0 && <span aria-hidden="true">↓</span>}
            <button
              aria-current={index === step ? "step" : undefined}
              className={index === step ? "chosen" : ""}
              onClick={() => setStep(index)}
            >
              {item}
            </button>
          </React.Fragment>
        ))}
      </div>
      <div className="scenario-current" role="status">
        <strong>Текущий шаг {step + 1}</strong>
        <p>{model.items[step]}</p>
      </div>
      <div className="row">
        <button onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
          Назад
        </button>
        <button
          onClick={() => setStep((s) => s + 1)}
          disabled={step === model.items.length - 1}
        >
          Следующий шаг
        </button>
        <button onClick={() => setStep(0)}>Сначала</button>
        <span>
          Шаг {step + 1} из {model.items.length}
        </span>
      </div>
    </section>
  );
}

function VariableDemo() {
  const [value, setValue] = useState(10);
  return (
    <section className="card lesson-demo">
      <h3>Переменная: имя и значение</h3>
      <div className="demo-visual">
        <code>age</code>
        <span>→</span>
        <strong aria-live="polite">{value}</strong>
      </div>
      <div className="row">
        <button onClick={() => setValue(10)}>age = 10</button>
        <button onClick={() => setValue(11)}>age = 11</button>
        <button onClick={() => setValue((v) => v + 1)}>age = age + 1</button>
      </div>
      <p>
        Имя age остаётся тем же, но теперь оно связано с другим числом. В Python
        число не переписывается внутри коробки: имя связывается с результатом
        вычисления.
      </p>
    </section>
  );
}
function ConditionDemo() {
  const [value, setValue] = useState(8);
  const yes = value >= 10;
  return (
    <section className="card lesson-demo">
      <h3>Как выбирается ветвь</h3>
      <label>
        Возраст: {value}
        <input
          type="range"
          min="0"
          max="18"
          value={value}
          onChange={(e) => setValue(+e.target.value)}
        />
      </label>
      <div className="demo-visual">
        <code>{value} &gt;= 10</code>
        <span>→</span>
        <strong>
          {String(yes).replace("true", "True").replace("false", "False")}
        </strong>
      </div>
      <div className="branch-demo">
        <div className={yes ? "demo-active" : ""}>
          <code>if age &gt;= 10:</code>
          <p>Выполняем первую ветвь.</p>
        </div>
        <div className={!yes ? "demo-active" : ""}>
          <code>else:</code>
          <p>Выполняем вторую ветвь.</p>
        </div>
      </div>
      <p>
        В этом примере выполняется только одна из двух ветвей. Светлая рамка
        показывает выбранную.
      </p>
    </section>
  );
}
function LoopDemo() {
  const [count, setCount] = useState(3),
    [step, setStep] = useState(0);
  return (
    <section className="card lesson-demo">
      <h3>Повторение по шагам</h3>
      <label>
        Сколько раз повторить: {count}
        <input
          type="range"
          min="1"
          max="5"
          value={count}
          onChange={(e) => {
            setCount(+e.target.value);
            setStep(0);
          }}
        />
      </label>
      <pre>{`for i in range(${count}):\n    print(i)`}</pre>
      <div className="demo-visual">
        {Array.from({ length: count }, (_, i) => (
          <span
            className={i < step ? "demo-active demo-cell" : "demo-cell"}
            key={i}
          >
            {i}
          </span>
        ))}
      </div>
      <p aria-live="polite">
        {step === count
          ? "Цикл закончен: значений больше нет."
          : `Следующее значение i: ${step}`}
      </p>
      <div className="row">
        <button onClick={() => setStep((s) => s + 1)} disabled={step === count}>
          Выполнить повтор
        </button>
        <button onClick={() => setStep(0)}>Сначала</button>
      </div>
      <pre aria-label="Вывод демонстрации">
        {Array.from({ length: step }, (_, i) => i).join("\n") ||
          "Пока ничего не выведено"}
      </pre>
    </section>
  );
}
function ListDemo() {
  const [values, setValues] = useState([3, 5, 7]);
  return (
    <section className="card lesson-demo">
      <h3>Как меняется список</h3>
      <div className="demo-visual">
        {values.map((v, i) => (
          <div className="demo-cell" key={i}>
            <small>Индекс {i}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="row">
        <button
          disabled={values.length >= 8}
          onClick={() => setValues((v) => [...v, 9])}
        >
          append(9)
        </button>
        <button
          disabled={!values.length}
          onClick={() => setValues((v) => v.slice(0, -1))}
        >
          pop()
        </button>
        <button
          disabled={!values.length}
          onClick={() => setValues((v) => [0, ...v.slice(1)])}
        >
          items[0] = 0
        </button>
        <button onClick={() => setValues([3, 5, 7])}>Сначала</button>
      </div>
      <p>
        Список сейчас: <code aria-live="polite">[{values.join(", ")}]</code>.
        Номер позиции начинается с нуля, а при удалении последнего элемента
        длина уменьшается.
      </p>
    </section>
  );
}
function FunctionDemo() {
  const [a, A] = useState(2),
    [b, B] = useState(3),
    [step, S] = useState(0);
  return (
    <section className="card lesson-demo">
      <h3>Как функция получает аргументы</h3>
      <pre>
        {"def add(x, y):\n    return x + y\n\n" + `print(add(${a}, ${b}))`}
      </pre>
      <div className="row">
        <label>
          a:{" "}
          <input
            type="number"
            min="0"
            max="99"
            value={a}
            onChange={(e) => {
              A(Math.max(0, Math.min(99, +e.target.value)));
              S(0);
            }}
          />
        </label>
        <label>
          b:{" "}
          <input
            type="number"
            min="0"
            max="99"
            value={b}
            onChange={(e) => {
              B(Math.max(0, Math.min(99, +e.target.value)));
              S(0);
            }}
          />
        </label>
      </div>
      <div className="demo-visual" aria-live="polite">
        {step === 0 ? (
          <code>
            add({a}, {b})
          </code>
        ) : step === 1 ? (
          <>
            <strong>x = {a}</strong>
            <strong>y = {b}</strong>
          </>
        ) : (
          <>
            <code>
              return {a} + {b}
            </code>
            <span>→</span>
            <strong>{a + b}</strong>
          </>
        )}
      </div>
      <p>
        {
          [
            "Вызов передаёт два значения.",
            "Параметры x и y — имена полученных значений внутри функции.",
            "return возвращает сумму; print показывает её.",
          ][step]
        }
      </p>
      <div className="row">
        <button disabled={step === 2} onClick={() => S((s) => s + 1)}>
          Дальше
        </button>
        <button onClick={() => S(0)}>Сначала</button>
      </div>
    </section>
  );
}
function SearchDemo() {
  const data = [4, 8, 2, 7, 5];
  const [target, T] = useState(7),
    [pos, P] = useState(-1);
  const found = pos >= 0 && data[pos] === target,
    finished = pos === data.length;
  return (
    <section className="card lesson-demo">
      <h3>Как работает линейный поиск</h3>
      <label>
        Ищем число{" "}
        <select
          value={target}
          onChange={(e) => {
            T(+e.target.value);
            P(-1);
          }}
        >
          {[2, 7, 9].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <div className="demo-visual">
        {data.map((v, i) => (
          <span
            className={
              "demo-cell " +
              (pos === i ? "demo-active" : i < pos ? "demo-visited" : "")
            }
            key={i}
          >
            {v}
          </span>
        ))}
      </div>
      <p aria-live="polite">
        {found
          ? `Найдено в позиции ${pos}.`
          : finished
            ? "Не найдено: проверены все числа."
            : pos < 0
              ? "Начинаем с первого элемента."
              : `${data[pos]} не равно ${target}. Переходим дальше.`}
      </p>
      <div className="row">
        <button disabled={found || finished} onClick={() => P((p) => p + 1)}>
          Проверить следующий элемент
        </button>
        <button onClick={() => P(-1)}>Сначала</button>
      </div>
    </section>
  );
}
export function LessonDemo({ id }) {
  if (sequences[id]) return <StepSequence model={sequences[id]} />;
  if (id === "a1-2" || id === "a1-3") return <VariableDemo />;
  if (["a2-2", "a2-3"].includes(id)) return <ConditionDemo />;
  if (["a3-1", "a3-3"].includes(id)) return <LoopDemo />;
  if (id === "a4-3") return <ListDemo />;
  if (["a6-3", "a6-4"].includes(id)) return <FunctionDemo />;
  if (id === "b4-0") return <SearchDemo />;
  return null;
}

const extraPractice = {
  "a0-0": {
    kind: "fill",
    prompt: "Заполни пропуск, чтобы программа показала число 6:",
    before: "____(6)",
    answer: "print",
    explain:
      "print — готовая функция для вывода. Число внутри скобок передаётся ей.",
  },
  "a0-1": {
    kind: "order",
    prompt: "Собери инструкцию, как найти книгу на полке.",
    items: [
      "Открыть книгу.",
      "Найти нужную книгу по названию.",
      "Взять найденную книгу с полки.",
    ],
    order: [1, 2, 0],
    explain: "Сначала находим нужную книгу, потом берём её, затем открываем.",
  },
  "a1-0": {
    kind: "fill",
    prompt: "Исправь пропуск: программа должна показать слово Привет.",
    before: "print(____)",
    answer: '"Привет"',
    alternatives: ["'Привет'"],
    explain: "Текст нужно заключить в парные кавычки — одинарные или двойные.",
  },
  "a1-2": {
    kind: "fill",
    prompt: "Вставь знак, который связывает имя score с числом 5.",
    before: "score ____ 5",
    answer: "=",
    explain: "Знак = выполняет присваивание, а не проверяет равенство.",
  },
  "a1-5": {
    kind: "fill",
    prompt:
      "Найди ошибку: в Python функцию преобразования в целое число называют не integer, а…",
    before: '____("42")',
    answer: "int",
    explain: "int() создаёт целое число из подходящего текста.",
  },
  "a2-0": {
    kind: "fill",
    prompt: "Какой знак проверяет равенство двух значений?",
    before: "5 ____ 5",
    answer: "==",
    explain: "== сравнивает два значения; одиночный = служит для присваивания.",
  },
  "a6-4": {
    kind: "self",
    prompt: "Объясни своими словами, чем return отличается от print.",
    explain:
      "return заканчивает текущий вызов функции и возвращает значение другим частям программы. print() отображает значения в выводе, но возвращает None.",
  },
  "n7-0": {
    kind: "order",
    prompt: "Расставь четыре сообщения DHCP по порядку.",
    items: [
      "ACK — подтверждение",
      "Discover — поиск",
      "Request — выбор предложения",
      "Offer — предложение",
    ],
    order: [1, 3, 2, 0],
    explain:
      "Discover → Offer → Request → ACK. Настройки применяются после подтверждения.",
  },
};
export function MicroPractice({ id }) {
  const model = extraPractice[id],
    [answer, A] = useState(""),
    [order, O] = useState([]),
    [checked, C] = useState(false);
  if (!model) return null;
  const correct =
    model.kind === "fill"
      ? [model.answer, ...(model.alternatives || [])].includes(answer.trim())
      : model.kind === "order"
        ? order.join(",") === model.order.join(",")
        : null;
  return (
    <section className="card micro-practice">
      <h3>Короткая проверка перед практикой</h3>
      <p>{model.prompt}</p>
      {model.kind === "fill" && (
        <>
          <pre>{model.before}</pre>
          <label>
            Что вставить
            <input
              value={answer}
              onChange={(e) => {
                A(e.target.value);
                C(false);
              }}
            />
          </label>
        </>
      )}
      {model.kind === "self" && (
        <>
          <label>
            Твоё объяснение
            <textarea
              value={answer}
              onChange={(e) => {
                A(e.target.value);
                C(false);
              }}
            />
          </label>
          <p className="muted">
            Это самостоятельная проверка: сравни свои мысли с объяснением.
          </p>
        </>
      )}
      {model.kind === "order" && (
        <>
          <div className="demo-order">
            {order.map((index, i) => (
              <p key={index}>
                {i + 1}. {model.items[index]}
              </p>
            ))}
          </div>
          <div className="row">
            {model.items.map((item, index) => (
              <button
                disabled={order.includes(index)}
                key={index}
                onClick={() => {
                  O((prev) => [...prev, index]);
                  C(false);
                }}
              >
                {item}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              O([]);
              C(false);
            }}
          >
            Очистить порядок
          </button>
        </>
      )}
      <button
        className="primary"
        disabled={
          model.kind === "order"
            ? order.length !== model.items.length
            : !answer.trim()
        }
        onClick={() => C(true)}
      >
        {model.kind === "self" ? "Сравнить с объяснением" : "Проверить ответ"}
      </button>
      {checked && (
        <div className="notice" role="status">
          <b>
            {correct === null
              ? "Сравни:"
              : correct
                ? "Верно!"
                : "Пока не получилось."}
          </b>
          <p>
            {correct === false
              ? "Перечитай объяснение темы и попробуй снова."
              : model.explain}
          </p>
        </div>
      )}
    </section>
  );
}

export function ErrorReference() {
  const [query, Q] = useState("");
  const q = query.trim().toLowerCase();
  const found = commonMistakes.filter(([name, , , tip]) =>
    [name, messages[name], tip].some((s) => s.toLowerCase().includes(q)),
  );
  return (
    <section className="card">
      <h2>Почему мой код не работает?</h2>
      <p>
        Python сообщает, где обнаружил проблему. Найди название ошибки в
        последней строке сообщения и сравни свой код с примером.
      </p>
      <label>
        Название ошибки или слово из объяснения
        <input
          value={query}
          onChange={(e) => Q(e.target.value)}
          placeholder="Например, SyntaxError"
        />
      </label>
      {found.map(([name, wrong, correct, tip]) => (
        <details key={name}>
          <summary>{name}</summary>
          <p>{messages[name]}</p>
          <h4>
            {name === "EOFError"
              ? "Программа, которая ждёт две строки"
              : "Код с ошибкой"}
          </h4>
          <pre>{wrong}</pre>
          {name !== "EOFError" && (
            <>
              <h4>Один из вариантов исправления</h4>
              <pre>{correct}</pre>
            </>
          )}
          <p>{tip}</p>
        </details>
      ))}
      {!found.length && (
        <p>
          Для этого запроса нет примера. Попробуй скопировать только название
          ошибки.
        </p>
      )}
      <a className="sub" href="#/editor">
        Попробовать в редакторе
      </a>
    </section>
  );
}
