// Build a lesson-specific reading map from authored material, never fabricate runtime state.
export function lessonVisual(title, course, data) {
  const extra = data[10] || {};
  const frames = data[3].split("\n").map((source, index) => ({
    source,
    explanation: extra.lines[index],
    number: index + 1,
    shape:
      course === "p" && /^\s*(if|elif|else|for|while|try|except)\b/.test(source)
        ? "decision"
        : /→/.test(source)
          ? "exchange"
          : "action",
    indent:
      course === "p"
        ? Math.min(4, Math.floor((source.match(/^ */)?.[0].length || 0) / 4))
        : 0,
  }));
  return {
    title: "Схема урока: " + title,
    course,
    frames,
    goal: extra.goal || data[1],
    summary: extra.summary || data[4],
    alternate: extra.example2,
    alternateExplanation: extra.example2Explanation,
    prediction: extra.prediction,
    alternatePrediction: extra.example2Prediction,
  };
}
