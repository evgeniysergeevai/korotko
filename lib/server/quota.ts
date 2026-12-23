import { readdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

const slots = Array.from({ length: 5 }, (_, i) => "meeting-attempt-" + (i + 1));

// В production нет запасного режима с неограниченным счётчиком в памяти.
export function demoDirectory() {
  const path = process.env.MEETING_DEMO_DIR?.trim();
  return path || (process.env.NODE_ENV === "production" ? "" : undefined);
}

export function remaining(dir: string) {
  if (!isAbsolute(dir)) throw Error("Missing demo directory");
  const used = new Set(readdirSync(dir));
  return slots.filter(name => !used.has(name)).length;
}

// Создание с флагом wx атомарно даже для нескольких процессов на одном диске.
// В файлах нет текста встречи, ключей или других пользовательских данных.
export function reserve(dir: string) {
  if (!isAbsolute(dir)) throw Error("Missing demo directory");
  for (const name of slots) {
    try {
      writeFileSync(join(dir, name), "", { flag: "wx", mode: 0o600 });
      return remaining(dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  return null;
}
