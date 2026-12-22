// A deterministic teaching model; no socket, fetch or actual network calls.
// A cable is [node, node, sourcePort, targetPort]. Switches have one broadcast
// domain, PCs/servers one NIC, and the router has two independent NICs.
const SWITCH = "Коммутатор";
const ROUTER = "Шлюз";
const endpoint = (node, port = 0) => ({ node, port });
const eq = (a, b) => a.node === b.node && a.port === b.port;
const key = (e) => `${e.node}:${e.port}`;
export const makeDevice = (type, ip = "", gw = "192.168.1.1") => ({
  type,
  ip,
  mask: 24,
  gw,
  second: "10.0.0.1",
  prefix: 24,
});
export const initialNodes = [
  makeDevice("ПК", "192.168.1.2"),
  makeDevice(SWITCH),
  makeDevice(ROUTER, "192.168.1.1"),
  makeDevice("Сервер", "10.0.0.2", "10.0.0.1"),
  makeDevice("ПК", "192.168.1.3"),
];
export const initialEdges = [
  [0, 1, 0, 0],
  [1, 2, 0, 0],
  [2, 3, 1, 0],
  [1, 4, 0, 0],
];
export const ipv4 = (s) =>
  typeof s === "string" &&
  /^((0|[1-9]\d{0,2})\.){3}(0|[1-9]\d{0,2})$/.test(s) &&
  s.split(".").every((x) => Number(x) < 256);
export const prefix = (n) =>
  (typeof n === "number" ||
    (typeof n === "string" && /^(0|[1-9]\d?)$/.test(n))) &&
  Number.isInteger(+n) &&
  +n >= 0 &&
  +n <= 32;
const ipNum = (s) =>
  s.split(".").reduce((n, octet) => n * 256 + Number(octet), 0);
const subnet = (ip, p) => Math.floor(ipNum(ip) / 2 ** (32 - +p));
export const sameSubnet = (a, b, p) =>
  ipv4(a) && ipv4(b) && prefix(p) && subnet(a, p) === subnet(b, p);
export function isHost(ip, p) {
  if (!ipv4(ip) || !prefix(p)) return false;
  const first = Number(ip.split(".")[0]);
  if (first === 0 || first === 127 || first >= 224) return false;
  if (+p > 30) return true; // /31 point-to-point, /32 host.
  const size = 2 ** (32 - +p),
    offset = ipNum(ip) % size;
  return offset !== 0 && offset !== size - 1;
}
function ports(nodes, i) {
  const type = nodes[i]?.type;
  return type === ROUTER
    ? [endpoint(i), endpoint(i, 1)]
    : type
      ? [endpoint(i)]
      : [];
}
function config(nodes, ep) {
  const n = nodes[ep.node];
  if (!n || n.type === SWITCH || !ports(nodes, ep.node).some((p) => eq(p, ep)))
    throw Error("Выбери узел с сетевым интерфейсом.");
  return {
    ip: ep.port ? n.second : n.ip,
    mask: ep.port ? n.prefix : n.mask,
    gw: n.gw,
    type: n.type,
  };
}
function validConfig(nodes, ep) {
  const c = config(nodes, ep);
  if (!isHost(c.ip, c.mask))
    throw Error(
      `Устройство ${ep.node + 1}, интерфейс ${ep.port + 1}: нужен корректный IPv4 узла и префикс 0–32 (не сетевой/широковещательный адрес).`,
    );
  return c;
}
const ends = ([a, b, ap = 0, bp = 0]) => [endpoint(a, ap), endpoint(b, bp)];
const adjacent = (edges, ep) =>
  edges.flatMap((e) => {
    const [a, b] = ends(e);
    return eq(ep, a) ? [b] : eq(ep, b) ? [a] : [];
  });
export function attached(edges, a, b, ap = 0, bp = 0) {
  return edges.some((e) => {
    const [x, y] = ends(e);
    return (
      (eq(x, endpoint(a, ap)) && eq(y, endpoint(b, bp))) ||
      (eq(y, endpoint(a, ap)) && eq(x, endpoint(b, bp)))
    );
  });
}
export function toggleCable(nodes, edges, a, b, ap = 0, bp = 0) {
  const x = endpoint(a, ap),
    y = endpoint(b, bp);
  if (
    a === b ||
    !ports(nodes, a).some((p) => eq(p, x)) ||
    !ports(nodes, b).some((p) => eq(p, y))
  )
    throw Error("Выбери два разных устройства и существующие интерфейсы.");
  if (attached(edges, a, b, ap, bp))
    return edges.filter((e) => !attached([e], a, b, ap, bp));
  for (const ep of [x, y])
    if (nodes[ep.node].type !== SWITCH && adjacent(edges, ep).length)
      throw Error(
        `Интерфейс ${ep.port + 1} устройства ${ep.node + 1} занят. Сначала отключи кабель или используй коммутатор.`,
      );
  return [...edges, [a, b, ap, bp]];
}
// Broadcasts may traverse switches but never a host or another router interface.
function l2Paths(nodes, edges, from) {
  const queue = [[from]],
    seen = new Map();
  while (queue.length) {
    const path = queue.shift(),
      ep = path.at(-1);
    if (!nodes[ep.node] || seen.has(key(ep))) continue;
    seen.set(key(ep), path);
    if (eq(from, ep) || nodes[ep.node].type === SWITCH)
      for (const next of adjacent(edges, ep)) queue.push([...path, next]);
  }
  return seen;
}
function linkPath(nodes, edges, from, to) {
  return l2Paths(nodes, edges, from).get(key(to));
}
function addressesOnLink(nodes, edges, ep) {
  return [...l2Paths(nodes, edges, ep).values()]
    .map((p) => p.at(-1))
    .filter((p) => nodes[p.node].type !== SWITCH)
    .map((p) => [p, config(nodes, p)]);
}
function noConflict(nodes, edges, ep) {
  const c = validConfig(nodes, ep);
  if (
    addressesOnLink(nodes, edges, ep).filter(([, other]) => other.ip === c.ip)
      .length > 1
  )
    throw Error(`Конфликт IP-адресов ${c.ip} в одном сегменте.`);
  return c;
}
const pathNodes = (path) => path.map((p) => p.node);
const onLink = (a, b) => sameSubnet(a.ip, b.ip, a.mask);
function availableRouterPort(nodes, ep) {
  const other = endpoint(ep.node, 1 - ep.port),
    a = validConfig(nodes, ep),
    b = validConfig(nodes, other);
  if (sameSubnet(a.ip, b.ip, Math.min(+a.mask, +b.mask)))
    throw Error(
      "Подсети двух интерфейсов шлюза пересекаются; в этой учебной модели они должны отличаться.",
    );
  return other;
}
function directed(nodes, edges, from, to, nextHopOnly = false) {
  const s = noConflict(nodes, edges, from),
    t = validConfig(nodes, to);
  const failure = () =>
    Error("Нет маршрута: проверь кабели, подсети и адрес ближайшего шлюза.");
  if (from.node === to.node) throw Error("Выбери два разных устройства.");
  // An on-link destination must be found using ARP on that very segment.
  // An alternative route via a router is not a fallback for a broken local link.
  if (onLink(s, t)) {
    const p = linkPath(nodes, edges, from, to);
    if (!p) throw failure();
    noConflict(nodes, edges, to);
    return { way: pathNodes(p), segments: [pathNodes(p)], nextIp: t.ip };
  }
  // A router itself can emit through its other directly connected interface.
  if (s.type === ROUTER) {
    const other = availableRouterPort(nodes, from),
      q = noConflict(nodes, edges, other),
      p = linkPath(nodes, edges, other, to);
    if (onLink(q, t) && p) {
      noConflict(nodes, edges, to);
      return { way: pathNodes(p), segments: [pathNodes(p)], nextIp: t.ip };
    }
    throw failure();
  }
  if (!ipv4(s.gw) || !sameSubnet(s.ip, s.gw, s.mask) || s.gw === s.ip)
    throw failure();
  const gateways = addressesOnLink(nodes, edges, from).filter(
    ([, c]) => c.type === ROUTER && c.ip === s.gw,
  );
  // A gateway is a reachable interface, not just a router icon somewhere in the drawing.
  if (gateways.length !== 1) throw failure();
  const entry = gateways[0][0],
    g = noConflict(nodes, edges, entry);
  if (!onLink(g, s)) throw failure();
  const first = pathNodes(linkPath(nodes, edges, from, entry));
  // ARP resolves this interface, whether or not a later routed segment works.
  if (nextHopOnly || to.node === entry.node)
    return { way: first, segments: [first], nextIp: g.ip };
  const exit = availableRouterPort(nodes, entry),
    e = noConflict(nodes, edges, exit),
    p = linkPath(nodes, edges, exit, to);
  if (!onLink(e, t) || !p) throw failure();
  noConflict(nodes, edges, to);
  const second = pathNodes(p);
  return {
    way: [...first, ...second.slice(1)],
    segments: [first, second],
    nextIp: g.ip,
  };
}
export function routeDetails(
  nodes,
  edges,
  a,
  b,
  { sourcePort = 0, targetPort = 0, reply = true, nextHopOnly = false } = {},
) {
  const from = endpoint(a, sourcePort),
    to = endpoint(b, targetPort);
  const forward = directed(nodes, edges, from, to, nextHopOnly);
  let backward = null;
  if (reply && !nextHopOnly) {
    try {
      backward = directed(nodes, edges, to, from);
    } catch (e) {
      throw Error("Путь туда есть, но нет обратного маршрута. " + e.message);
    }
  }
  return { forward, backward, destinationIp: config(nodes, to).ip };
}
export const route = (nodes, edges, a, b, opts) =>
  routeDetails(nodes, edges, a, b, opts).forward.way;
// DHCP is an intentionally small /24 pool. OFFER is not an applied lease.
export function offerDhcp(nodes, edges, a) {
  if (nodes[a]?.type !== "ПК") throw Error("Для учебного DHCP выбери ПК.");
  const client = endpoint(a),
    candidates = addressesOnLink(nodes, edges, client).filter(
      ([, c]) => c.type === ROUTER,
    );
  if (!candidates.length)
    throw Error("В локальном сегменте нет подключённого шлюза DHCP.");
  for (const [ep, g] of candidates) {
    if (+g.mask !== 24 || !isHost(g.ip, g.mask) || !g.ip.endsWith(".1"))
      continue;
    noConflict(nodes, edges, ep);
    const used = new Set(
      addressesOnLink(nodes, edges, ep)
        .filter(([p]) => !eq(p, client))
        .map(([, c]) => c.ip),
    );
    const start = g.ip.split(".").slice(0, 3).join(".");
    const address = Array.from(
      { length: 253 },
      (_, i) => `${start}.${i + 2}`,
    ).find((x) => !used.has(x));
    if (address)
      return {
        node: a,
        ip: address,
        mask: 24,
        gw: g.ip,
        way: pathNodes(linkPath(nodes, edges, client, ep)),
      };
  }
  throw Error(
    "Для учебного DHCP нужен подключённый интерфейс шлюза .1/24 со свободными адресами.",
  );
}
// Apply once, when playback enters ACK. A reset of playback after ACK is not a
// lease release: only a manual change/reset of topology changes the saved NIC.
export function applyDhcp(nodes, offer) {
  return nodes.map((n, j) =>
    j === offer.node
      ? { ...n, ip: offer.ip, mask: offer.mask, gw: offer.gw }
      : n,
  );
}

export function protocolEvents(mode, detail) {
  const { forward, backward, destinationIp } = detail;
  const f = (text) => ({ text, way: forward.way });
  const b = (text) => ({ text, way: backward.way });
  const arp = forward.segments.flatMap((way, j) => [
    {
      text:
        j === 0
          ? `ARP · Узнаём MAC ближайшего узла (${forward.nextIp}). Широковещательный запрос остаётся в локальном сегменте.`
          : `ARP · Шлюз запрашивает MAC получателя в следующем сегменте.`,
      way,
    },
    { text: "ARP · Получен адрес канального уровня.", way: [...way].reverse() },
  ]);
  if (mode === "arp") return arp.slice(0, 2);
  const dns = () => [
    f("DNS · Запрос A-записи study.test (UDP, порт 53)."),
    b(`DNS · Учебный ответ: study.test → ${destinationIp}.`),
  ];
  const tcp = () => [
    f("SYN · Клиент предлагает соединение."),
    b("SYN + ACK · Сервер подтверждает и предлагает свой номер."),
    f("ACK · Клиент подтверждает. TCP-соединение установлено."),
  ];
  switch (mode) {
    case "ping":
      return [
        ...arp,
        f("ICMP · Echo Request отправлен получателю."),
        b("ICMP · Echo Reply вернулся. Связь есть."),
      ];
    case "dns":
      return [...arp, ...dns()];
    case "tcp":
      return [...arp, ...tcp()];
    case "udp":
      return [
        ...arp,
        f(
          "UDP · Датаграмма без установления соединения. Доставка и ответ не подтверждаются.",
        ),
      ];
    case "web":
      return [
        ...arp,
        ...dns(),
        ...tcp(),
        f(
          "TLS · ClientHello: клиент предлагает параметры защищённого соединения.",
        ),
        b("TLS · Сервер предъявляет сертификат, сообщает параметры."),
        f("TLS · Завершение упрощённого согласования ключей."),
        f("HTTPS · Запрос GET / внутри защищённого соединения."),
        b("HTTP 200 · Браузер получил страницу (условный учебный ответ)."),
      ];
    default:
      throw Error("Неизвестный протокол.");
  }
}
export function dhcpEvents(offer) {
  const out = offer.way,
    back = [...out].reverse();
  return [
    {
      text: "Discover · Клиент ищет DHCP по широковещательному каналу; адрес ещё не назначен.",
      way: out,
    },
    {
      text: `Offer · Шлюз предлагает ${offer.ip}/24; настройки ещё не применены.`,
      way: back,
    },
    {
      text: `Request · Клиент запрашивает ${offer.ip}; ждём подтверждения.`,
      way: out,
    },
    {
      text: `ACK · Шлюз подтверждает аренду ${offer.ip}/24. Адрес и шлюз ${offer.gw} применены.`,
      way: back,
      lease: offer,
    },
  ];
}
