import React, { useState, useEffect } from "react";
import "./tools-glass.css";
import { Monitor, Router, Server, Network } from "lucide-react";
import { state } from "./store";
import {
  makeDevice as dev,
  initialNodes as start,
  initialEdges as wires,
  attached,
  toggleCable,
  routeDetails,
  route,
  offerDhcp,
  applyDhcp,
  protocolEvents,
  dhcpEvents,
} from "./networkModel.js";
export { route };
const icons = {
  ПК: Monitor,
  Шлюз: Router,
  Коммутатор: Network,
  Сервер: Server,
};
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
    [ap, AP] = useState(0),
    [bp, BP] = useState(0),
    [cmd, C] = useState("ping 10.0.0.2"),
    [log, L] = useState("Выбери действие или введи help."),
    [events, F] = useState([]),
    [i, I] = useState(0),
    [auto, U] = useState(false);
  const cur = events[i],
    s = nodes[a],
    t = nodes[b];
  useEffect(() => {
    if (cur?.lease) N((current) => applyDhcp(current, cur.lease));
  }, [cur]);
  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => {
      if (i < events.length - 1) I(i + 1);
      else U(false);
    }, 1700);
    return () => clearTimeout(timer);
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
  function send(mode, target = b, targetPort = bp) {
    clear();
    try {
      let steps;
      if (mode === "dhcp") {
        const offer = offerDhcp(nodes, edges, a);
        steps = dhcpEvents(offer);
        L("Кандидат DHCP: " + offer.ip + ". Настройки применятся на шаге ACK.");
      } else {
        const detail = routeDetails(nodes, edges, a, target, {
          sourcePort: ap,
          targetPort,
          reply: mode !== "udp" && mode !== "arp",
          nextHopOnly: mode === "arp",
        });
        steps = protocolEvents(mode, detail);
        L(
          mode === "arp"
            ? "ARP ближайшего узла → " + detail.forward.nextIp
            : mode.toUpperCase() + " → " + detail.destinationIp,
        );
      }
      F(steps);
      U(
        state.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    } catch (e) {
      L(e.message);
    }
  }
  function pickSource(j) {
    clear();
    A(j);
    AP(0);
  }
  function pickTarget(j) {
    clear();
    B(j);
    BP(0);
  }
  function command(e) {
    e.preventDefault();
    const [m, x, ...rest] = cmd.trim().toLowerCase().split(/\s+/);
    if (rest.length) {
      L("Укажи команду и не более одного аргумента. Введи help.");
      return;
    }
    if (m === "ipconfig" && !x) {
      if (s.type === "Коммутатор")
        L("Коммутатор · управление IP не моделируется.");
      else if (s.type === "Шлюз")
        L(
          `Интерфейс 1: ${s.ip}/${s.mask} · Интерфейс 2: ${s.second}/${s.prefix}`,
        );
      else
        L(
          s.type +
            " " +
            (s.ip || "адрес не назначен") +
            "/" +
            s.mask +
            " · шлюз " +
            s.gw,
        );
    } else if (m === "help" && !x)
      L(
        "ipconfig, ping <IP>, arp [IP], tcp [IP], udp [IP], dns [study.test|IP], web [study.test|IP], dhcp. Без адреса используется выбранная цель.",
      );
    else if (Object.hasOwn(titles, m)) {
      if (m === "dhcp") {
        if (x) L("Команда dhcp не принимает аргументов.");
        else send(m);
        return;
      }
      let j = b,
        port = bp;
      if (x && !(["dns", "web"].includes(m) && x === "study.test")) {
        const matches = nodes.flatMap((n, k) => [
          ...(n.type !== "Коммутатор" && n.ip === x ? [{ k, port: 0 }] : []),
          ...(n.type === "Шлюз" && n.second === x ? [{ k, port: 1 }] : []),
        ]);
        if (matches.length !== 1) {
          L(
            matches.length
              ? "Этот IP назначен нескольким интерфейсам: выбери цель в списке."
              : "Такого интерфейса на схеме нет.",
          );
          return;
        }
        ({ k: j, port } = matches[0]);
      }
      B(j);
      BP(port);
      send(m, j, port);
    } else L("Неизвестная команда или аргумент. Введи help.");
  }
  const options = nodes.map((x, j) => (
    <option key={j} value={j}>
      {x.type} {j + 1} · {x.ip}
    </option>
  ));
  const joined = attached(edges, a, b, ap, bp);
  const pos = (j) => [85 + 177 * (j % 4), 65 + 130 * Math.floor(j / 4)];
  const points = (arr) => arr.map((x) => pos(x).join(",")).join(" ");
  return (
    <>
      <p>
        Учебная модель IPv4; реальные запросы не выполняются. Коммутатор
        объединяет устройства в локальный сегмент, а шлюз имеет два независимых
        интерфейса. Модель поддерживает локальные сети и один переход через
        шлюз. DNS и веб используют выбранную цель как условный учебный сервер;
        это демонстрация протоколов, а не работа с настоящим сайтом.
      </p>
      <div className="row tool-toolbar net-device-toolbar">
        {Object.keys(icons).map((k) => (
          <button
            key={k}
            disabled={nodes.length >= 16}
            onClick={() => {
              clear();
              A(nodes.length);
              AP(0);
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
            AP(0);
            B(3);
            BP(0);
            N(start);
            E(wires);
          }}
        >
          Сначала
        </button>
      </div>
      <div className="card network-board">
        <div className="row spread network-board-heading">
          <strong>Схема сети</strong>
          <div className="row diagram-legend">
            <span>
              <i className="legend-source" aria-hidden="true" /> Источник
            </span>
            <span>
              <i className="legend-target" aria-hidden="true" /> Цель
            </span>
          </div>
        </div>
        <div
          className="network-canvas"
          tabIndex={0}
          role="region"
          aria-label="Схема сети с горизонтальной прокруткой"
        >
          <svg
            className="network-diagram"
            style={{ minWidth: 575, width: "100%" }}
            viewBox={"0 0 710 " + Math.ceil(nodes.length / 4) * 130}
            aria-label="Интерактивная топология сети"
          >
            <defs>
              <linearGradient id="net-device-glass" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--diagram-top)" />
                <stop offset="1" stopColor="var(--diagram-bottom)" />
              </linearGradient>
              <linearGradient
                id="net-device-active"
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop stopColor="var(--diagram-selected-top)" />
                <stop offset="1" stopColor="var(--diagram-selected-bottom)" />
              </linearGradient>
            </defs>
            {edges.map((e, j) => (
              <polyline
                key={j}
                points={points(e.slice(0, 2))}
                fill="none"
                className="network-cable"
                stroke="var(--edge-strong, var(--dim))"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {cur && (
              <g
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline
                  points={points(cur.way)}
                  stroke="var(--accent)"
                  strokeOpacity=".16"
                  strokeWidth="9"
                />
                <polyline
                  points={points(cur.way)}
                  className="network-route"
                  stroke="var(--accent)"
                  strokeWidth="3"
                />
              </g>
            )}
            {nodes.map(({ ip, type, mask, second, prefix }, j) => {
              let Icon = icons[type];
              return (
                <g
                  key={j}
                  transform={"translate(" + pos(j) + ")"}
                  className={
                    "net-node" +
                    (j === a ? " is-source" : "") +
                    (j === b ? " is-target" : "")
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={"Выбрать " + type + " " + (j + 1)}
                  onClick={() => pickSource(j)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pickSource(j);
                    }
                  }}
                >
                  <rect
                    x="-67"
                    y="-49"
                    width="134"
                    height="98"
                    rx="14"
                    className="net-node-surface"
                    fill={
                      j === a
                        ? "url(#net-device-active)"
                        : "url(#net-device-glass)"
                    }
                    stroke="var(--edge-strong, var(--dim))"
                  />
                  <rect
                    x="-63"
                    y="-45"
                    width="126"
                    height="90"
                    rx="11"
                    fill="none"
                    className="net-node-rim"
                    aria-hidden="true"
                  />
                  <Icon x="-10" y="-38" className="net-device-icon" />
                  <text
                    textAnchor="middle"
                    fill="currentColor"
                    y="6"
                    fontSize="13"
                    fontWeight="650"
                  >
                    {type} {j + 1}
                  </text>
                  <text
                    textAnchor="middle"
                    y="29"
                    fill="var(--dim)"
                    fontSize="13"
                  >
                    {ip && (type === "Шлюз" ? "1: " : "") + ip + "/" + mask}
                  </text>
                  {type === "Шлюз" && (
                    <text
                      textAnchor="middle"
                      y="43"
                      fill="var(--dim)"
                      fontSize="12"
                    >
                      {"2: " + second + "/" + prefix}
                    </text>
                  )}
                </g>
              );
            })}
            {cur &&
              auto &&
              state.motion &&
              !matchMedia("(prefers-reduced-motion: reduce)").matches && (
                <g key={i} aria-hidden="true" className="network-packet">
                  <circle r="10" fill="var(--accent)" opacity=".22" />
                  <circle
                    r="5.5"
                    fill="var(--accent)"
                    stroke="var(--highlight, #fff)"
                    strokeWidth="1.5"
                  />
                  <animateMotion
                    dur="1.6s"
                    fill="freeze"
                    path={"M" + cur.way.map((x) => pos(x).join(" ")).join(" L")}
                  />
                </g>
              )}
          </svg>
        </div>
        <p className="network-scroll-hint">
          Прокрути схему по горизонтали, чтобы увидеть все устройства.
        </p>
        <div className="row network-fields">
          От
          <select
            aria-label="Источник"
            value={a}
            onChange={(e) => pickSource(+e.target.value)}
          >
            {options}
          </select>
          {s.type === "Шлюз" && (
            <select
              aria-label="Интерфейс источника"
              value={ap}
              onChange={(e) => {
                clear();
                AP(+e.target.value);
              }}
            >
              <option value={0}>Интерфейс 1</option>
              <option value={1}>Интерфейс 2</option>
            </select>
          )}
          К
          <select
            aria-label="Цель"
            value={b}
            onChange={(e) => pickTarget(+e.target.value)}
          >
            {options}
          </select>
          {t.type === "Шлюз" && (
            <select
              aria-label="Интерфейс цели"
              value={bp}
              onChange={(e) => {
                clear();
                BP(+e.target.value);
              }}
            >
              <option value={0}>Интерфейс 1</option>
              <option value={1}>Интерфейс 2</option>
            </select>
          )}
          <button
            disabled={a === b}
            onClick={() => {
              clear();
              try {
                E(toggleCable(nodes, edges, a, b, ap, bp));
              } catch (e) {
                L(e.message);
              }
            }}
          >
            {joined ? "Разъединить" : "Соединить"}
          </button>
        </div>
        <details>
          <summary>Кабели и интерфейсы ({edges.length})</summary>
          <ul>
            {edges.map(([x, y, xp = 0, yp = 0], j) => (
              <li key={j}>
                {nodes[x].type} {x + 1}
                {nodes[x].type === "Шлюз"
                  ? ` (интерфейс ${xp + 1})`
                  : ""} ↔ {nodes[y].type} {y + 1}
                {nodes[y].type === "Шлюз" ? ` (интерфейс ${yp + 1})` : ""}
              </li>
            ))}
          </ul>
        </details>
        {s.type !== "Коммутатор" && (
          <div className="row network-config">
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
                  aria-label={t}
                  value={s[k]}
                  onChange={(e) => patch(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="row tool-toolbar network-protocols">
        {Object.keys(titles).map((k) => (
          <button key={k} onClick={() => send(k)}>
            {titles[k]}
          </button>
        ))}
      </div>
      <pre className="tool-console network-log" role="log" aria-live="polite">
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
        <div className="row network-playback">
          <progress
            aria-label="Передача пакетов"
            value={i + 1}
            max={events.length}
          />
          <button
            onClick={() => {
              U(false);
              I(0);
            }}
          >
            Сначала
          </button>
          <button
            onClick={() => U(!auto)}
            disabled={!auto && i === events.length - 1}
          >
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
      <form className="row network-command" onSubmit={command}>
        <input
          className="grow"
          aria-label="Виртуальная команда"
          value={cmd}
          onChange={(e) => C(e.target.value)}
        />
        <button>Отправить</button>
      </form>
    </>
  );
}
