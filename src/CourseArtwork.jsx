import React from "react";

// Resolution-independent course diagrams. Decorative, with no external requests.
export default function CourseArtwork({ course }) {
  return (
    <svg
      className="course-artwork"
      viewBox="0 0 520 240"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`wash-${course}`}
          x1="0"
          y1="0"
          x2="520"
          y2="240"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="currentColor" stopOpacity=".15" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <pattern
          id={`grid-${course}`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="1" fill="currentColor" opacity=".15" />
        </pattern>
      </defs>
      <rect width="520" height="240" rx="20" fill={`url(#wash-${course})`} />
      <rect width="520" height="240" fill={`url(#grid-${course})`} />
      {course === "p" ? (
        <>
          <rect
            x="35"
            y="30"
            width="350"
            height="180"
            rx="14"
            className="art-surface"
            stroke="currentColor"
            strokeOpacity=".3"
          />
          <path d="M35 64H385" stroke="currentColor" strokeOpacity=".2" />
          {[53, 67, 81].map((x) => (
            <circle
              key={x}
              cx={x}
              cy="47"
              r="3"
              fill="currentColor"
              opacity=".5"
            />
          ))}
          <text x="110" y="51" className="art-label">
            hello_world.py
          </text>
          <g className="art-code">
            <text x="55" y="96" opacity=".4">
              01
            </text>
            <text x="88" y="96">
              def create_future():
            </text>
            <text x="55" y="125" opacity=".4">
              02
            </text>
            <text x="105" y="125" className="art-text">
              idea = "Попробуй сам"
            </text>
            <text x="55" y="154" opacity=".4">
              03
            </text>
            <text x="105" y="154">
              return idea
            </text>
          </g>
          <rect
            x="305"
            y="142"
            width="180"
            height="64"
            rx="12"
            className="art-surface"
            stroke="currentColor"
            strokeOpacity=".4"
          />
          <path
            d="m322 162 7 6-7 6m14 0h8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <text x="322" y="192" className="art-label">
            Твоя идея работает
          </text>
        </>
      ) : course === "n" ? (
        <>
          <g stroke="currentColor" strokeOpacity=".45" strokeWidth="1.5">
            <path d="M120 75H205L260 120M120 175H205L260 120M260 120L315 75H400M260 120L315 175H400" />
            <circle
              cx="260"
              cy="120"
              r="77"
              strokeDasharray="4 8"
              opacity=".35"
            />
          </g>
          {[
            [120, 75],
            [120, 175],
            [400, 75],
            [400, 175],
          ].map(([x, y], i) => (
            <g key={i}>
              <rect
                x={x - 35}
                y={y - 26}
                width="70"
                height="52"
                rx="12"
                className="art-surface"
                stroke="currentColor"
                strokeOpacity=".4"
              />
              <rect
                x={x - 14}
                y={y - 12}
                width="28"
                height="19"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path d={`M${x - 7} ${y + 13}h14m-7-6v6`} stroke="currentColor" />
              <text x={x} y={y + 44} textAnchor="middle" className="art-label">
                {["ПК · 01", "ПК · 02", "Сервер", "Интернет"][i]}
              </text>
            </g>
          ))}
          <rect
            x="225"
            y="85"
            width="70"
            height="70"
            rx="20"
            className="art-surface"
            stroke="currentColor"
          />
          <path
            d="M242 122h36m-29-12h22m-29 12v10h36v-10m-29-12v12m22-12v12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="188" cy="75" r="4" fill="currentColor" />
          <circle cx="330" cy="175" r="4" fill="currentColor" />
        </>
      ) : (
        <>
          <circle
            cx="260"
            cy="112"
            r="87"
            stroke="currentColor"
            strokeOpacity=".15"
          />
          <circle
            cx="260"
            cy="112"
            r="65"
            stroke="currentColor"
            strokeOpacity=".25"
            strokeDasharray="3 7"
          />
          <path
            d="m260 48 48 19v43c0 33-27 53-48 66-21-13-48-33-48-66V67l48-19Z"
            className="art-surface"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="m239 108 14 14 29-31"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {[
            [35, 60, "ДАННЫЕ", "Под защитой"],
            [345, 140, "ДОСТУП", "Проверен"],
          ].map(([x, y, a, b]) => (
            <g key={a}>
              <rect
                x={x}
                y={y}
                width="140"
                height="60"
                rx="12"
                className="art-surface"
                stroke="currentColor"
                strokeOpacity=".35"
              />
              <circle cx={x + 16} cy={y + 19} r="3" fill="currentColor" />
              <text x={x + 28} y={y + 23} className="art-label">
                {a}
              </text>
              <text x={x + 15} y={y + 44} className="art-label art-text">
                {b}
              </text>
            </g>
          ))}
          <text x="260" y="219" textAnchor="middle" className="art-label">
            ПОНИМАТЬ УГРОЗЫ · ЗАЩИЩАТЬ СИСТЕМЫ
          </text>
        </>
      )}
    </svg>
  );
}
