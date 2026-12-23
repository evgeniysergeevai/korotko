import { taskText } from "./review";

export const MAX_LENGTH = 20000;
export const example = "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

export type Meeting = {
  summary: string;
  tasks: { action: string; owner: string | null; deadline: string | null }[];
};

export function validate(text: string) {
  if (!text.trim()) return "Вставьте текст встречи или выберите пример.";
  if (text.length > MAX_LENGTH) return "Сократите текст до 20 000 символов. Можно обработать встречу по частям.";
}

export function asText({ summary, tasks }: Meeting, title = "Резюме встречи") {
  const lines = tasks.map(taskText);
  return [title, summary, "", "Задачи", ...(lines.length ? lines.map(line => "• " + line) : ["На встрече задач не было."])].join("\n");
}
