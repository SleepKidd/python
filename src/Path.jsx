import React from "react";
const related = {
  a: [
    [0, 2, 3],
    [0, 1, 2, 3, 4, 7],
    [4, 14],
    [6, 12, 16],
    [5, 9, 10, 11],
    [8, 13, 14],
    [15, 16],
  ],
  b: [
    [17, 18],
    [19, 20, 21],
    [22, 23],
    [24, 25],
    [26, 27],
    [28, 29],
    [30, 31, 32],
    [32, 34, 35],
  ],
  n: [
    [40, 41],
    [41, 42],
    [45, 40],
    [35, 47],
    [36, 47],
    [44, 47],
    [43, 49],
    [42, 46],
    [46, 37],
    [40, 41, 44],
  ],
  s: [
    [37, 38],
    [33, 39],
    [38, 13],
    [35, 39],
    [34, 37],
    [34, 38],
  ],
};
const projects = {
  a: [0, 0, 10, 0, 1, 4, 0],
  b: [3, 3, 5, 9, 11, 2, 9, 14],
  n: [7, 7, 7, 6, 6, 7, 8, 14, 7, 8],
  s: [12, 13, 4, 13, 5, 8],
};
export default function Path({ l }) {
  const k = l.m[0],
    j = +l.m.slice(1),
    choices = related[k][j] || [0],
    lab = choices[+l.id.split("-")[1] % choices.length];
  return (
    <>
      <details className="card">
        <summary>Дополнительная практика и проекты</summary>
        <p>
          Переходи к лабораторным и проектам после изучения нужных тем.
          Необязательно выполнять их прямо сейчас.
        </p>
        <div className="road">
          <button
            onClick={() => document.getElementById("Тест").scrollIntoView()}
          >
            Проверка понимания
          </button>
          <a href={"#/practice/" + l.id + "/0"}>Первая задача</a>
          <a href={"#/practice/" + l.id + "/1"}>Вторая задача</a>
          <a href={"#/labs/" + lab}>Лабораторная №{lab + 1}</a>
          <a href={"#/exams/" + l.m}>Проверка модуля</a>
          <a href={"#/projects/" + projects[k][j]}>Самостоятельный проект</a>
        </div>
      </details>
    </>
  );
}
