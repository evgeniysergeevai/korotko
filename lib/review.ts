import type { Meeting } from "./meeting";

export type Task = Meeting["tasks"][number];

export const demo: Meeting = {
  summary: "Команда договорилась выпустить первую версию в пятницу.",
  tasks: [
    { action: "Подготовить макет", owner: "Аня", deadline: null },
    { action: "Проверить форму", owner: "Борис", deadline: null },
  ],
};

export function fragments(text: string) {
  return text.split(/(?:\r?\n)+|(?<=[.!?…,;])\s+(?=[А-ЯЁA-Z«])/u)
    .map(s => s.trim()).filter(Boolean);
}

function words(text: string) {
  return text.toLowerCase().replaceAll("ё", "е").match(/[\p{L}\d]+/gu) ?? [];
}

// Ищем лексическое совпадение, не заменяя формулировку или смысл ответа ИИ.
function terms(text: string) {
  return new Set(words(text).filter(w => w.length > 2 && !["для","или","как","что","это","при","под","над","без"].includes(w))
    .map(w => w.slice(0, 5)));
}

export function linkTasks(lines: string[], tasks: Task[]) {
  const index = lines.map(line => ({ tokens: terms(line), words: new Set(words(line)) }));
  return tasks.map(task => {
    const action = [...terms(task.action)];
    const owner = words(task.owner ?? "");
    const deadline = words(task.deadline ?? "");
    let best = 0;
    let selected = -1;
    index.forEach((line, i) => {
      const hits = action.filter(term => line.tokens.has(term)).length;
      const named = owner.length && owner.every(word => line.words.has(word));
      if (!hits || (hits < 2 && !named && action.length > 1)) return;
      if (owner.length && !named) return;
      const hasDate = deadline.length > 0 && deadline.every(word => line.words.has(word));
      const score = hits * 2 + (hasDate ? 3 : 0);
      if (score > best) selected = i;
      else if (score === best) selected = -1;
      best = Math.max(score, best);
    });
    return selected;
  });
}

export function groupTasks(tasks: Task[]) {
  const groups = new Map<string | null, number[]>();
  tasks.forEach(({owner}, i) => {
    const name = owner?.trim().toLowerCase() || null;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(i);
  });
  return [...groups.values()];
}

export function taskText(task: Task) {
  return [task.owner ? task.owner + " - " + task.action : task.action,
    task.deadline && "Срок - " + task.deadline].filter(Boolean).join(". ");
}
