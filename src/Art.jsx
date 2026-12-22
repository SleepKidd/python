import React from "react";
export function Python({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor">
      <defs>
        <path
          id="snake"
          fillRule="evenodd"
          d="M25 29V15Q25 4 48 4T71 15V37Q71 48 60 48H36Q21 48 21 64V71H14Q4 71 4 50Q4 33 15 33H50V29ZM38 13a4 4 0 1 0 .1 0"
        />
      </defs>
      <use href="#snake" />
      <use href="#snake" transform="rotate(180 50 50)" opacity=".8" />
    </svg>
  );
}
export function Art() {
  return (
    <svg className="art" viewBox="0 0 600 330" aria-hidden="true">
      <defs>
        <linearGradient id="glass" x2="1" y2=".6">
          <stop stopColor="#0d5666" />
          <stop offset=".47" stopColor="#0b2932" />
          <stop offset=".51" stopColor="#22888d" />
          <stop offset="1" stopColor="#092b39" />
        </linearGradient>
        <linearGradient id="top" x2=".8" y2="1">
          <stop stopColor="#0b3346" />
          <stop offset=".55" stopColor="#116373" />
          <stop offset="1" stopColor="#0a292d" />
        </linearGradient>
        <pattern width="70" height="38" id="grid" patternUnits="userSpaceOnUse">
          <path
            d="M0 19L35 0 70 19 35 38Z"
            stroke="#72e1eb"
            strokeOpacity=".14"
            fill="none"
          />
          <circle cy="19" r="1.6" fill="#87f6ff" opacity=".55" />
        </pattern>
        <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <path
          id="plate"
          d="M-145 8Q-158 0 -145 -8L-16 -78Q0 -86 16 -78L145 -8Q158 0 145 8L16 78Q0 86 -16 78Z"
        />
      </defs>
      <rect width="600" height="330" fill="url(#grid)" />
      <g transform="translate(345 185)">
        {[1, -1].map((s) => (
          <g key={s} transform={"scale(" + s + " 1)"}>
            {Array.from({ length: 11 }, (_, i) => (
              <g
                key={i}
                transform={
                  "translate(" + (i % 3) * 26 + " " + (i * 25 - 138) + ")"
                }
              >
                <path
                  d="M45 0H147l51 28h55"
                  stroke="#64e3df"
                  strokeOpacity=".48"
                  fill="none"
                />
                <circle
                  cx={i % 2 ? 147 : 253}
                  cy={i % 2 ? 0 : 28}
                  r="3"
                  fill="#80f7e5"
                />
              </g>
            ))}
          </g>
        ))}
        {[45, 12, -21, -54].map((y, i) => (
          <g key={i} transform={"translate(0 " + y + ")"}>
            <use
              href="#plate"
              filter="url(#glow)"
              fill="#22efd6"
              opacity=".5"
            />
            <path
              d="M-151 0V16Q-151 21 -145 24L-16 94Q0 102 16 94L145 24Q151 21 151 16V0"
              fill="url(#glass)"
              stroke="#59e6e5"
            />
            <use
              href="#plate"
              fill={i === 3 ? "url(#top)" : "#0a3841"}
              stroke="#acfffc"
              strokeWidth="1.6"
            />
            <use
              href="#plate"
              fill="none"
              transform="scale(.92)"
              stroke="#78fff3"
              opacity=".5"
            />
            {Array.from({ length: 10 }, (_, k) => (
              <path
                key={k}
                stroke="#8bf6ea"
                strokeWidth="2"
                d={"M" + (45 + 8 * k) + " " + (70 - k * 4.35) + "v7"}
              />
            ))}
          </g>
        ))}
        <g
          transform="translate(0 -57) scale(1 .64) rotate(-30) translate(-81 -81)"
          color="#c6fffa"
        >
          <g filter="url(#glow)" color="#36fff8">
            <Python size={162} />
          </g>
          <Python size={162} />
        </g>
      </g>
    </svg>
  );
}
