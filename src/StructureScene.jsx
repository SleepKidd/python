import React, { useLayoutEffect, useRef } from "react";
import {
  ArrowRight,
  Layers,
  ListOrdered,
  CornerDownRight,
  CornerUpLeft,
} from "lucide-react";
import "./structure-scene.css";

export default function StructureScene({ steps, index }) {
  const towerRef = useRef(null);
  useLayoutEffect(() => {
    const tower = towerRef.current;
    if (tower) tower.scrollTop = tower.scrollHeight;
  }, [index]);
  const event = steps[index],
    meta = event?.[4];
  if (!meta) return null;
  const previous = steps[index - 1]?.[4];
  const groups = new Map();
  for (const [name, list] of Object.entries(meta.lists || {})) {
    const key = list.objectId || name;
    if (groups.has(key)) groups.get(key).names.push(name);
    else groups.set(key, { ...list, names: [name] });
  }
  const before = (list) => {
    for (let i = index - 1; i >= 0; i--) {
      const old = steps[i][4];
      const found = Object.entries(old?.lists || {}).find(([name, value]) =>
        list.objectId
          ? value.objectId === list.objectId
          : old.frameId === meta.frameId && list.names.includes(name),
      );
      if (found) return found[1];
    }
    return null;
  };
  const stack = meta.stack || [];
  const oldIds = new Set((previous?.stack || []).map((frame) => frame.frameId));
  const nowIds = new Set(stack.map((frame) => frame.frameId));
  const removed = (previous?.stack || []).filter(
    (frame) => !nowIds.has(frame.frameId) && frame.name !== "<module>",
  );
  const isFunction = meta.scope !== "<module>";
  return (
    <div className="structure-scenes">
      {!!groups.size && (
        <section className="list-scene" aria-label="Элементы списков">
          <h4>
            <ListOrdered /> Списки в памяти
          </h4>
          {[...groups.values()].map((list) => {
            const old = before(list);
            return (
              <div
                className="list-object"
                key={list.objectId || list.names.join(",")}
                data-list-id={list.objectId}
              >
                <div className="list-object-heading">
                  <strong>{list.names.join(" = ")}</strong>
                  <span>
                    {list.objectId || "Список"} · длина{" "}
                    {old && old.length !== list.length
                      ? old.length + " → "
                      : ""}
                    {list.length}
                  </span>
                </div>
                {list.names.length > 1 && (
                  <p className="structure-note">
                    Эти имена указывают на один и тот же список.
                  </p>
                )}
                {old &&
                  JSON.stringify(old.items) !== JSON.stringify(list.items) && (
                    <div className="list-before">
                      <small>До изменения</small>
                      <div className="array-row">
                        {old.items.map((item, i) => (
                          <span className="array-cell" key={i}>
                            <small>{i}</small>
                            <code>{item}</code>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                <small className="array-caption">
                  Текущий снимок · индексы начинаются с 0
                </small>
                <div
                  className="array-row"
                  aria-label={"Элементы " + list.names.join(", ")}
                >
                  {list.items.map((item, i) => (
                    <span
                      key={i + ":" + item}
                      className={
                        "array-cell" +
                        (!old || old.items[i] !== item ? " array-changed" : "")
                      }
                      data-index={i}
                      data-item={item}
                    >
                      <small>{i}</small>
                      <code>{item}</code>
                    </span>
                  ))}
                  {!list.length && (
                    <span className="array-empty">[ ] · пустой список</span>
                  )}
                </div>
                {list.length > list.items.length && (
                  <p className="structure-note">
                    Показаны первые {list.items.length} из {list.length}{" "}
                    элементов.
                  </p>
                )}
              </div>
            );
          })}
          <p className="structure-note">
            Подсветка сравнивает значения по индексам. При вставке или удалении
            индексы элементов могут сдвигаться.
          </p>
        </section>
      )}
      {(stack.length > 1 || removed.length > 0) && (
        <section className="call-scene" aria-label="Стек вызовов Python">
          <h4>
            <Layers /> Стек вызовов{" "}
            <span>
              {stack.filter((frame) => frame.name !== "<module>").length}{" "}
              активных
            </span>
          </h4>
          {event[3] === "call" && isFunction && (
            <div className="argument-flight">
              <CornerDownRight />
              <div>
                <strong>Вход в {meta.scope}()</strong>
                <div className="argument-bindings">
                  {Object.entries(meta.args || {}).map(([name, value]) => (
                    <span key={name}>
                      <code>{value}</code>
                      <ArrowRight />
                      <b>{name}</b>
                    </span>
                  ))}
                  {!Object.keys(meta.args || {}).length && (
                    <span>Без аргументов</span>
                  )}
                </div>
              </div>
            </div>
          )}
          <div className="stack-tower" ref={towerRef}>
            {stack.map((frame, i) => (
              <div
                key={frame.frameId}
                className={
                  "stack-frame" +
                  (!oldIds.has(frame.frameId) ? " stack-new" : "") +
                  (frame.frameId === meta.frameId ? " stack-current" : "")
                }
                data-frame-id={frame.frameId}
                data-function={frame.name}
              >
                <span className="stack-depth">{i}</span>
                <div>
                  <strong>
                    {frame.name === "<module>"
                      ? "Основная программа"
                      : frame.name + "()"}{" "}
                    <small>#{frame.frameId}</small>
                  </strong>
                  <div className="stack-arguments">
                    {Object.entries(frame.args).map(([name, value]) => (
                      <code key={name}>
                        {name} = {value}
                      </code>
                    ))}
                  </div>
                </div>
                <small>
                  {frame.frameId === meta.frameId
                    ? event[3] === "return"
                      ? "выход"
                      : "текущий"
                    : "ожидает"}
                </small>
              </div>
            ))}
          </div>
          {event[3] === "return" && isFunction && (
            <div
              className={
                "return-flight" + (meta.exception ? " return-error" : "")
              }
            >
              <CornerUpLeft />
              <span>
                {meta.exception
                  ? "Выход после исключения"
                  : meta.returnKind === "yield"
                    ? "Передаём через yield"
                    : "Возвращаем в вызывающий код"}
              </span>
              {!meta.exception && (
                <code data-return-value={meta.returnValue}>
                  {meta.returnValue}
                </code>
              )}
            </div>
          )}
          {!!removed.length && (
            <div className="stack-closed">
              {removed.map((frame) => (
                <span key={frame.frameId}>
                  Завершён вызов {frame.name}() #{frame.frameId}
                </span>
              ))}
            </div>
          )}
          <p className="structure-note">
            Каждая карточка — отдельный реальный вызов. Здесь показаны аргументы
            на входе; текущие локальные значения — в панели памяти. При глубокой
            рекурсии видны последние 20 кадров.
          </p>
        </section>
      )}
    </div>
  );
}
