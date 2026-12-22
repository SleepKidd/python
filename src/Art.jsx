import React from "react";
import glassArtwork from "./assets/kontur-glass.webp";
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
    <img
      className="art"
      src={glassArtwork}
      alt=""
      width="1000"
      height="667"
      decoding="async"
      fetchPriority="high"
      aria-hidden="true"
    />
  );
}
