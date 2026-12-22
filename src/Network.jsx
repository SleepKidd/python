import React, { useState, useEffect } from "react";
import { Monitor, Router, Server, Network } from "lucide-react";
import { state } from "./store";
const icons = {
  ПК: Monitor,
  Шлюз: Router,
  Коммутатор: Network,
  Сервер: Server,
};
const dev = (type, ip = "", gw = "192.168.1.1") => ({
  type,
  ip,
  mask: 24,
  gw,
  second: "10.0.0.1",
  prefix: 24,
});
const start = [
  dev("ПК", "192.168.1.2"),
  dev("Коммутатор"),
  dev("Шлюз", "192.168.1.1"),
  dev("Сервер", "10.0.0.2", "10.0.0.1"),
  dev("ПК", "192.168.1.3"),
];
const wires = [
  [0, 1],
  [1, 2],
  [2, 3],
  [1, 4],
];
const valid = (s) =>
  s.split(".").length === 4 &&
  s.split(".").every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && +x < 256);
function same(a, b, m) {
  return (
    valid(a) &&
    valid(b) &&
    +m >= 0 &&
    +m <= 32 &&
    Number.isInteger(+m) &&
    m !== "" &&
    (!+m ||
      [a, b]
        .map((x) => x.split(".").reduce((n, t) => n * 256 + +t, 0) >>> (32 - m))
        .reduce((x, y) => x === y))
  );
}
function path(edges, nodes, from, to) {
  const queue = [[from]],
    seen = new Set();
  while (queue.length) {
    const p = queue.shift(),
      u = p.at(-1);
    if (u === to) return p;
    if (seen.has(u)) continue;
    seen.add(u);
    if (u !== from && nodes[u].type !== "Коммутатор") continue;
    for (const edge of edges)
      if (edge.includes(u)) queue.push([...p, edge.find((x) => x !== u)]);
  }
}
export function route(nodes, edges, a, b) {
  const s = nodes[a],
    t = nodes[b];
  if (
    a === b ||
    [s, t].some(
      (x) =>
        x.type === "Коммутатор" || !valid(x.ip) || !same(x.ip, x.ip, x.mask),
    )
  )
    throw Error("Выбери два разных узла с IPv4 и префиксом 0–32.");
  if ([s, t].some((x) => nodes.filter((y) => y.ip === x.ip).length > 1))
    throw Error("Конфликт IP-адресов");
  if (same(s.ip, t.ip, s.mask) && same(t.ip, s.ip, t.mask)) {
    let p = path(edges, nodes, a, b);
    if (p) return p;
    throw Error("Нет канала в локальной сети. Проверь кабели.");
  }
  for (const [i, r] of nodes.entries()) {
    if (r.type !== "Шлюз") continue;
    for (const [[x, m], [y, n]] of [
      [
        [r.ip, r.mask],
        [r.second, r.prefix],
      ],
      [
        [r.second, r.prefix],
        [r.ip, r.mask],
      ],
    ]) {
      if (
        s.gw === x &&
        t.gw === y &&
        same(s.ip, x, s.mask) &&
        same(t.ip, y, t.mask) &&
        same(x, s.ip, m) &&
        same(y, t.ip, n)
      ) {
        const p = path(edges, nodes, a, i),
          q = path(edges, nodes, i, b);
        if (p && q) return p.concat(q.slice(1));
      }
    }
  }
  throw Error(
    "Нет маршрута туда и обратно. Проверь оба шлюза, префиксы и кабели.",
  );
}
const scripts = {
  ping: [
    "ARP · Узнаём MAC ближайшего узла по IPv4.",
    "ARP · Получен адрес канального уровня.",
    "ICMP · Echo Request отправлен получателю.",
    "ICMP · Echo Reply вернулся. Связь есть.",
  ],
  arp: [
    "ARP Request · Кто владеет нужным адресом в этом сегменте?",
    "ARP Reply · Узел сообщает свой MAC. Запись попадает в кэш.",
  ],
  dns: [
    "DNS · Запрос A-записи для study.test.",
    "DNS · Учебный сервер возвращает IPv4.",
  ],
  tcp: [
    "SYN · Клиент предлагает соединение.",
    "SYN + ACK · Сервер подтверждает и предлагает свой номер.",
    "ACK · Клиент подтверждает. TCP-соединение установлено.",
  ],
  dhcp: [
    "Discover · Клиент ищет DHCP по широковещательному каналу.",
    "Offer · Шлюз предлагает свободный адрес.",
    "Request · Клиент запрашивает предложенный адрес.",
    "ACK · Шлюз подтверждает аренду.",
  ],
  web: [],
  udp: [
    "UDP · Одна датаграмма без установления соединения. Доставка не подтверждается.",
  ],
};
scripts.web = [
  ...scripts.dns,
  ...scripts.tcp,
  "TLS · Сервер предъявляет сертификат, стороны согласуют ключи.",
  "HTTPS · Запрос GET / внутри защищённого соединения.",
  "HTTP 200 · Браузер получил страницу.",
];
const titles = {
  ping: "Проверить связь",
  arp: "ARP",
  dns: "DNS",
  tcp: "TCP",
  dhcp: "Получить IP",
  web: "Открыть сайт",
  udp: "UDP",
};
export default function Net() {
  const [nodes, N] = useState(start),
    [edges, E] = useState(wires),
    [a, A] = useState(0),
    [b, B] = useState(3),
    [cmd, C] = useState("ping 10.0.0.2"),
    [log, L] = useState("Выбери действие или введи help."),
    [events, F] = useState([]),
    [i, I] = useState(0),
    [auto, U] = useState(false);
  const cur = events[i],
    s = nodes[a];
  useEffect(() => {
    if (auto && i < events.length - 1) {
      let t = setTimeout(() => I(i + 1), 1700);
      return () => clearTimeout(t);
    }
    U(false);
  }, [i, auto, events]);
  function clear() {
    F([]);
    I(0);
    U(false);
    L("Схема изменена. Повтори проверку.");
  }
  function patch(k, v) {
    clear();
    N(nodes.map((x, j) => (j === a ? { ...x, [k]: v } : x)));
  }
  function send(mode, target = b) {
    clear();
    try {
      let p, addr;
      if (mode === "dhcp") {
        const r = nodes.findIndex(
          (v, j) => v.type === "Шлюз" && path(edges, nodes, a, j),
        );
        if (s.type !== "ПК" || r < 0)
          throw Error("Нужны ПК и подключённый шлюз.");
        const g = nodes[r];
        addr = Array.from(
          { length: 253 },
          (_, j) => g.ip.split(".").slice(0, 3).join(".") + "." + (j + 2),
        ).find((x) => !nodes.some((n) => n.ip === x));
        if (!addr || +g.mask !== 24 || !valid(g.ip) || !g.ip.endsWith(".1"))
          throw Error(
            "Для учебного DHCP нужен шлюз .1/24 со свободными адресами.",
          );
        p = path(edges, nodes, a, r);
        N(
          nodes.map((v, j) =>
            j === a ? { ...v, ip: addr, mask: 24, gw: g.ip } : v,
          ),
        );
      } else p = route(nodes, edges, a, target);
      let local = p.slice(
        0,
        p.findIndex((x, j) => j > 0 && nodes[x].type === "Шлюз") + 1,
      );
      const steps = scripts[mode].map((text, j) => {
        const way = text.startsWith("ARP") && local.length ? local : p;
        return { text, way: j % 2 ? [...way].reverse() : way };
      });
      F(steps);
      U(
        state.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      L(mode === "dhcp" ? "Выдан " + addr : mode + " → " + nodes[target].ip);
    } catch (e) {
      L(e.message);
    }
  }
  function command(e) {
    e.preventDefault();
    const [m, x] = cmd.trim().toLowerCase().split(/\s+/);
    if (m === "ipconfig")
      L(s.type + " " + s.ip + "/" + s.mask + " · шлюз " + s.gw);
    else if (m === "help")
      L(
        "ipconfig, ping <IP>, arp, tcp, udp, dns, web, dhcp. Без адреса используется выбранная цель.",
      );
    else if (Object.hasOwn(scripts, m)) {
      const j = x ? nodes.findIndex((n) => n.ip === x) : b;
      if (j < 0) L("Такого устройства на схеме нет.");
      else {
        B(j);
        send(m, j);
      }
    } else L("Неизвестная команда. Введи help.");
  }
  const options = nodes.map((x, j) => (
    <option key={j} value={j}>
      {x.type} {j + 1} · {x.ip}
    </option>
  ));
  const joined = edges.some((e) => e.includes(a) && e.includes(b));
  const pos = (j) => [85 + 177 * (j % 4), 65 + 130 * Math.floor(j / 4)];
  const points = (arr) => arr.map((x) => pos(x).join(",")).join(" ");
  return (
    <>
      <p>
        Учебная модель IPv4. Реальных запросов нет. Поддерживаются локальные
        сегменты и один переход через шлюз. Цель может играть роль DNS и
        веб-сервера.
      </p>
      <div className="row">
        {Object.keys(icons).map((k) => (
          <button
            key={k}
            disabled={nodes.length >= 16}
            onClick={() => {
              clear();
              A(nodes.length);
              N([...nodes, dev(k)]);
            }}
          >
            + {k}
          </button>
        ))}
        <button
          onClick={() => {
            clear();
            A(0);
            B(3);
            N(start);
            E(wires);
          }}
        >
          Сначала
        </button>
      </div>
      <div className="card" style={{ overflow: "auto" }}>
        <svg
          style={{ minWidth: 575, width: "100%" }}
          viewBox={"0 0 710 " + Math.ceil(nodes.length / 4) * 130}
        >
          {edges.map((e, j) => (
            <polyline
              key={j}
              points={points(e)}
              fill="none"
              stroke="var(--dim)"
              strokeWidth="2"
            />
          ))}
          {cur && (
            <polyline
              points={points(cur.way)}
              stroke="var(--accent)"
              fill="none"
              strokeWidth="4"
            />
          )}
          {nodes.map(({ ip, type, mask }, j) => {
            let Icon = icons[type];
            return (
              <g
                key={j}
                transform={"translate(" + pos(j) + ")"}
                style={{
                  cursor: "pointer",
                  color: j === a ? "var(--accent)" : "var(--txt)",
                }}
                onClick={() => {
                  clear();
                  A(j);
                }}
              >
                <rect
                  x="-67"
                  y="-49"
                  width="134"
                  height="98"
                  rx="14"
                  fill="var(--bg)"
                  stroke={j === b ? "#efa952" : "currentColor"}
                />
                <Icon x="-10" y="-38" />
                <text
                  textAnchor="middle"
                  fill="currentColor"
                  y="6"
                  fontSize="13"
                >
                  {type} {j + 1}
                </text>
                <text
                  textAnchor="middle"
                  y="29"
                  fill="var(--dim)"
                  fontSize="13"
                >
                  {ip && ip + "/" + mask}
                </text>
              </g>
            );
          })}
          {cur && auto && (
            <circle key={i} r="8" fill="#63ffcd">
              <animateMotion
                dur="1.6s"
                fill="freeze"
                path={"M" + cur.way.map((x) => pos(x).join(" ")).join(" L")}
              />
            </circle>
          )}
        </svg>
        <div className="row">
          От
          <select
            aria-label="Источник"
            value={a}
            onChange={(e) => {
              clear();
              A(+e.target.value);
            }}
          >
            {options}
          </select>
          К
          <select
            aria-label="Цель"
            value={b}
            onChange={(e) => {
              clear();
              B(+e.target.value);
            }}
          >
            {options}
          </select>
          <button
            disabled={a === b}
            onClick={() => {
              clear();
              E(
                joined
                  ? edges.filter((e) => !(e.includes(a) && e.includes(b)))
                  : [...edges, [a, b]],
              );
            }}
          >
            {joined ? "Разъединить" : "Соединить"}
          </button>
        </div>
        {s.type !== "Коммутатор" && (
          <div className="row">
            {[
              ["ip", "IPv4"],
              ["mask", "Префикс"],
              ...(s.type === "Шлюз"
                ? [
                    ["second", "IPv4 №2"],
                    ["prefix", "Префикс №2"],
                  ]
                : [["gw", "Шлюз"]]),
            ].map(([k, t]) => (
              <label key={k}>
                {t}{" "}
                <input
                  size={k === "mask" || k === "prefix" ? 3 : 14}
                  value={s[k]}
                  onChange={(e) => patch(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="row">
        {Object.keys(scripts).map((k) => (
          <button key={k} onClick={() => send(k)}>
            {titles[k]}
          </button>
        ))}
      </div>
      <pre role="log">
        {log}
        {cur &&
          "\n" +
            (i + 1) +
            " / " +
            events.length +
            " · " +
            cur.text +
            "\nПуть: " +
            cur.way.map((x) => x + 1).join(" → ")}
      </pre>
      {cur && (
        <div className="row">
          <button
            onClick={() => {
              U(false);
              I(0);
            }}
          >
            Сначала
          </button>
          <button onClick={() => U(!auto)} disabled={i === events.length - 1}>
            {auto ? "Пауза" : "Авто"}
          </button>
          <button
            disabled={i === events.length - 1}
            onClick={() => {
              U(false);
              I(i + 1);
            }}
          >
            Следующий пакет
          </button>
        </div>
      )}
      <h3>Виртуальная консоль</h3>
      <form className="row" onSubmit={command}>
        <input
          className="grow"
          value={cmd}
          onChange={(e) => C(e.target.value)}
        />
        <button>Отправить</button>
      </form>
    </>
  );
}
