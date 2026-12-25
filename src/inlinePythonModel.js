const atom = String.raw`(?:-?\d+(?:\.\d+)?|True|False|None|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')`;
const scalar = new RegExp("^" + atom + "$");
const list = new RegExp(
  "^\\[\\s*(?:" + atom + "(?:\\s*,\\s*" + atom + ")*\\s*,?)?\\s*\\]$",
);
export const simpleLiteral = (value) =>
  scalar.test(value.trim()) || list.test(value.trim());
export function exampleParameters(source) {
  const result = [];
  source.split("\n").forEach((line, index) => {
    const assignment = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (assignment && simpleLiteral(assignment[2]))
      result.push({
        id: "line-" + index,
        line: index,
        label: assignment[1],
        prefix: line.slice(0, line.indexOf("=") + 1) + " ",
        value: assignment[2].trim(),
        kind: "literal",
      });
    const printed = line.match(/^(\s*print\()(.+)(\)\s*)$/);
    if (
      printed &&
      (simpleLiteral(printed[2]) || /^[\d\s.+*/()%\-]+$/.test(printed[2]))
    )
      result.push({
        id: "print-" + index,
        line: index,
        label: "Значение print",
        prefix: printed[1],
        suffix: printed[3],
        value: printed[2],
        kind: "print",
      });
    const sequence = line.match(/^(\s*for\s+.+?\s+in\s+)(.+)(:\s*.*)$/);
    if (sequence && simpleLiteral(sequence[2]))
      result.push({
        id: "sequence-" + index,
        line: index,
        label: "Последовательность цикла",
        prefix: sequence[1],
        suffix: sequence[3],
        value: sequence[2],
        kind: "literal",
      });
    const loop = line.match(
      /^(\s*for\s+.+?\s+in\s+range\()\s*(-?\d+(?:\s*,\s*-?\d+){0,2})\s*(\)\s*:.*)$/,
    );
    if (loop)
      result.push({
        id: "range-" + index,
        line: index,
        label: "Параметры range",
        prefix: loop[1],
        suffix: loop[3],
        value: loop[2],
        kind: "range",
      });
    const call = line.match(
      /^(\s*(?:print\()?([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\()(.+?)(\)\)?\s*)$/,
    );
    if (
      call &&
      !result.some((param) => param.line === index) &&
      simpleLiteral("[" + call[3] + "]")
    )
      result.push({
        id: "args-" + index,
        line: index,
        label: "Аргументы вызова " + call[2],
        prefix: call[1],
        suffix: call[4],
        value: call[3],
        kind: "args",
      });
  });
  return result.slice(0, 12);
}
export function applyParameters(source, parameters, values) {
  const lines = source.split("\n");
  for (const param of parameters) {
    const value = (values[param.id] ?? param.value).trim();
    if (
      param.kind === "args"
        ? !simpleLiteral("[" + value + "]")
        : param.kind === "print"
          ? !(simpleLiteral(value) || /^[\d\s.+*/()%\-]+$/.test(value))
          : param.kind === "range"
            ? !/^-?\d+(?:\s*,\s*-?\d+){0,2}$/.test(value)
            : !simpleLiteral(value)
    )
      throw new Error(
        "Проверь значение «" +
          param.label +
          "»: нужно число, строка в кавычках, True, False или None.",
      );
    lines[param.line] = param.prefix + value + (param.suffix || "");
  }
  return lines.join("\n");
}
