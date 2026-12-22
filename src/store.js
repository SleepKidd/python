import { useSyncExternalStore } from "react";
import modules from "./catalog.json";
export { modules };
export const lessons = modules.flatMap((m) => m.items),
  find = (id) => lessons.find((x) => x.id === id),
  course = (c) => lessons.filter((l) => l.c === c);
const key = "kontur-v1",
  blank = {
    version: 1,
    theme: "dark",
    font: 16,
    motion: true,
    done: {},
    solved: {},
    stars: {},
    code: {},
    errors: {},
    exams: {},
    history: [],
    checks: {},
    last: "",
    spots: {},
  };
export let state = {
  ...blank,
  ...JSON.parse(localStorage.getItem(key) || "{}"),
};
const subs = new Set(),
  listen = (f) => {
    subs.add(f);
    return () => subs.delete(f);
  };
export const useData = () => useSyncExternalStore(listen, () => state);
export function save(p) {
  state = { ...state, ...p };
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    alert("Хранилище заполнено. Экспортируй прогресс.");
  }
  subs.forEach((f) => f());
}
export const set = (k, id, v) => save({ [k]: { ...state[k], [id]: v } });
export function restore(p = blank) {
  if (
    p.version !== 1 ||
    !Array.isArray(p.history) ||
    !["dark", "light", "auto"].includes(p.theme) ||
    !Number.isFinite(p.font)
  )
    throw Error();
  for (let k of Object.keys(blank)) {
    if (typeof p[k] !== typeof blank[k] || p[k] === null) throw Error();
    if (
      typeof p[k] === "object" &&
      Object.values(p[k]).some(
        (x) => !["boolean", "number", "string"].includes(typeof x),
      )
    )
      throw Error();
  }
  save(Object.fromEntries(Object.keys(blank).map((k) => [k, p[k]])));
}
const cache = new Map();
export function load(id) {
  if (!cache.has(id))
    cache.set(
      id,
      fetch(import.meta.env.BASE_URL + "data/" + id + ".json")
        .then((r) => r.json())
        .catch((e) => {
          cache.delete(id);
          throw e;
        }),
    );
  return cache.get(id);
}
export const go = (path) => (location.hash = "/" + path);
