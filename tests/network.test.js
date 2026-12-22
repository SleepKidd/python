import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ipv4,
  prefix,
  sameSubnet,
  isHost,
  initialNodes,
  initialEdges,
  makeDevice,
  attached,
  toggleCable,
  route,
  routeDetails,
  offerDhcp,
  applyDhcp,
  protocolEvents,
  dhcpEvents,
} from "../src/networkModel.js";
const nodes = () => structuredClone(initialNodes);
const edges = () => structuredClone(initialEdges);

test("IPv4, prefix and usable-address validation", () => {
  for (const a of ["0.0.0.0", "255.255.255.255", "10.0.0.1"])
    assert.ok(ipv4(a));
  for (const a of ["", "1.2.3", "10.0.0.256", "10.00.0.1", "127.0.0.1 ", null])
    assert.equal(ipv4(a), false);
  for (const p of [0, "24", 31, 32]) assert.ok(prefix(p));
  for (const p of ["", " 24", "024", 24.5, 33, -1, null])
    assert.equal(prefix(p), false);
  assert.ok(sameSubnet("10.0.0.1", "192.168.3.2", 0));
  assert.ok(!sameSubnet("10.0.0.1", "192.168.3.2", 32));
  assert.ok(sameSubnet("192.168.1.126", "192.168.1.127", 25));
  assert.ok(!sameSubnet("192.168.1.127", "192.168.1.128", 25));
  assert.ok(isHost("192.168.1.1", 24));
  assert.ok(!isHost("192.168.1.0", 24));
  assert.ok(!isHost("192.168.1.255", 24));
  assert.ok(!isHost("127.0.0.1", 32));
  assert.ok(isHost("192.168.1.0", 31));
});
test("local delivery via switch and routed delivery via distinct gateway ports", () => {
  assert.deepEqual(route(nodes(), edges(), 0, 4), [0, 1, 4]);
  const d = routeDetails(nodes(), edges(), 0, 3);
  assert.deepEqual(d.forward.way, [0, 1, 2, 3]);
  assert.deepEqual(d.forward.segments, [
    [0, 1, 2],
    [2, 3],
  ]);
  assert.deepEqual(d.backward.way, [3, 2, 1, 0]);
  assert.equal(d.forward.nextIp, "192.168.1.1");
  assert.deepEqual(route(nodes(), edges(), 3, 2, { targetPort: 1 }), [3, 2]);
  assert.deepEqual(route(nodes(), edges(), 0, 2, { targetPort: 1 }), [0, 1, 2]);
});
test("rejects traffic after cable removal; no IP-only fake route", () => {
  const e = toggleCable(nodes(), edges(), 1, 2);
  assert.throws(() => route(nodes(), e, 0, 3), /Нет маршрута/);
});
test("rejects crossed or wrong physical router ports", () => {
  const crossed = [
    [0, 1, 0, 0],
    [1, 2, 0, 1],
    [2, 3, 0, 0],
    [1, 4, 0, 0],
  ];
  assert.throws(() => route(nodes(), crossed, 0, 3), /Нет маршрута/);
  assert.equal(offerDhcp(nodes(), crossed, 0).gw, "10.0.0.1");
});
test("ARP resolves a reachable local gateway even if the remote segment is broken", () => {
  const ns = nodes(),
    es = toggleCable(ns, edges(), 2, 3, 1, 0);
  assert.throws(() => route(ns, es, 0, 3), /Нет маршрута/);
  const arp = routeDetails(ns, es, 0, 3, { nextHopOnly: true });
  assert.equal(arp.forward.nextIp, "192.168.1.1");
  assert.deepEqual(
    protocolEvents("arp", arp).map((f) => f.way),
    [
      [0, 1, 2],
      [2, 1, 0],
    ],
  );
});
test("invalid masks, invalid next hops and overlapping router networks are diagnosed", () => {
  let ns = nodes();
  ns[0].mask = 33;
  assert.throws(() => route(ns, edges(), 0, 3), /префикс/);
  ns = nodes();
  ns[0].gw = "192.168.1.88";
  assert.throws(() => route(ns, edges(), 0, 3), /Нет маршрута/);
  ns = nodes();
  ns[2].prefix = 0;
  assert.throws(() => route(ns, edges(), 0, 3), /пересекаются/);
  ns = nodes();
  ns[0].ip = "192.168.1.0";
  assert.throws(() => route(ns, edges(), 0, 3), /сетевой/);
});
test("duplicate address is rejected on the same link, not globally", () => {
  const ns = nodes();
  ns[4].ip = ns[0].ip;
  assert.throws(() => route(ns, edges(), 0, 3), /Конфликт IP/);
  ns[4].ip = "192.168.1.3";
  // Duplicate on an unrelated disconnected broadcast domain: no false conflict.
  ns.push(makeDevice("ПК", ns[0].ip));
  assert.deepEqual(route(ns, edges(), 0, 3), [0, 1, 2, 3]);
});
test("one-way UDP is possible even with missing return route; ping and TCP reject it", () => {
  const ns = nodes();
  ns[3].gw = "10.0.0.77";
  assert.throws(() => route(ns, edges(), 0, 3), /нет обратного маршрута/);
  const d = routeDetails(ns, edges(), 0, 3, { reply: false });
  const events = protocolEvents("udp", d);
  assert.equal(events.at(-1).text.startsWith("UDP"), true);
  assert.deepEqual(events.at(-1).way, [0, 1, 2, 3]);
  assert.equal(protocolEvents("arp", d).length, 2);
});
test("ports have single cable occupancy and disconnect does not affect unrelated links", () => {
  const ns = nodes(),
    es = edges();
  assert.ok(attached(es, 3, 2, 0, 1));
  assert.ok(!attached(es, 3, 2, 0, 0));
  assert.throws(() => toggleCable(ns, es, 4, 2, 0, 0), /занят/);
  const next = toggleCable(ns, es, 3, 2, 0, 1);
  assert.equal(next.length, 3);
  assert.ok(attached(next, 1, 2));
  assert.ok(!attached(next, 2, 3, 1, 0));
});
test("DHCP chooses a free address on the reachable local interface, and applies only on ACK", () => {
  const ns = [...nodes(), makeDevice("ПК")],
    es = [...edges(), [5, 1, 0, 0]];
  const offer = offerDhcp(ns, es, 5);
  assert.equal(offer.ip, "192.168.1.4");
  assert.equal(ns[5].ip, "");
  const frames = dhcpEvents(offer);
  assert.equal(frames.length, 4);
  assert.deepEqual(
    frames.slice(0, 3).map((f) => f.lease),
    [undefined, undefined, undefined],
  );
  assert.equal(frames[3].lease, offer);
  const withLease = applyDhcp(ns, frames[3].lease);
  assert.equal(withLease[5].ip, "192.168.1.4");
  assert.equal(withLease[5].gw, "192.168.1.1");
  assert.equal(ns[5].ip, "");
});
test("DHCP discovers the second interface when physically connected there, no forwarding across a router", () => {
  const ns = [...nodes(), makeDevice("ПК"), makeDevice("Коммутатор")];
  let es = toggleCable(ns, edges(), 2, 3, 1, 0);
  es = toggleCable(ns, es, 2, 6, 1, 0);
  es = toggleCable(ns, es, 6, 3);
  es = toggleCable(ns, es, 6, 5);
  assert.equal(offerDhcp(ns, es, 5).ip, "10.0.0.3");
  assert.equal(offerDhcp(ns, es, 5).gw, "10.0.0.1");
  const cut = toggleCable(ns, es, 2, 6, 1, 0);
  assert.throws(() => offerDhcp(ns, cut, 5), /нет подключённого шлюза/);
});
test("protocol direction follows actual exchange, ARP stays on each individual segment", () => {
  const d = routeDetails(nodes(), edges(), 0, 3);
  const ping = protocolEvents("ping", d);
  assert.deepEqual(
    ping.map((e) => e.way),
    [
      [0, 1, 2],
      [2, 1, 0],
      [2, 3],
      [3, 2],
      [0, 1, 2, 3],
      [3, 2, 1, 0],
    ],
  );
  const tcp = protocolEvents("tcp", d).slice(-3);
  assert.deepEqual(
    tcp.map((e) => e.way),
    [d.forward.way, d.backward.way, d.forward.way],
  );
  const web = protocolEvents("web", d);
  assert.deepEqual(web.at(-2).way, d.forward.way);
  assert.deepEqual(web.at(-1).way, d.backward.way);
});
