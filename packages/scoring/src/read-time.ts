/** Minutes to read a skill: its words at 200 a minute and its script lines at 20 a minute, rounded up, at least one. */
export const readMinutes = ({ words, scriptLines }: { words: number; scriptLines: number }) =>
  Math.max(1, Math.ceil(words / 200 + scriptLines / 20));
