import { validate } from "../meeting";
import { summarize } from "./model";
import { reserve } from "./quota";

function reply(data: unknown, status = 200, left?: number) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (left !== undefined) headers.set("X-Demo-Remaining", String(left));
  return Response.json(data, { status, headers });
}

async function readText(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let total = 0;
  let json = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 128_000) {
      await reader.cancel();
      return;
    }
    json += decoder.decode(value, { stream: true });
  }
  const input = JSON.parse(json + decoder.decode());
  if (typeof input?.text === "string") return input.text as string;
}

export function createHandler(getKey: () => string | undefined, send = fetch, demoDir?: string) {
  // Дополнительные ограничения для одного процесса.
  let attempts: number[] = [];
  let active = 0;

  return async function POST(request: Request) {
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" ||
        request.headers.get("sec-fetch-site") === "cross-site") {
      return reply({ error: "Отправьте текст со страницы приложения." }, 400);
    }
    const text = await readText(request).catch(() => undefined);
    if (text === undefined) return reply({ error: "Не удалось прочитать текст. Проверьте формат и объём." }, 400);
    const invalid = validate(text);
    if (invalid) return reply({ error: invalid }, 400);

    const key = getKey();
    if (!key) return reply({ error: "Обработка пока не подключена. На сервере нужно настроить доступ к модели." }, 503);

    const now = Date.now();
    attempts = attempts.filter(time => now - time < 86_400_000);
    if (attempts.length >= 30) return reply({ error: "Лимит на сегодня исчерпан. Попробуйте завтра." }, 429);
    if (active >= 2 || (demoDir === undefined && attempts.filter(time => now - time < 60_000).length >= 5)) {
      return reply({ error: "Слишком много запросов. Повторите через минуту." }, 429);
    }
    if (request.signal.aborted) return reply({ error: "Запрос отменён." }, 400);
    let left: number | undefined;
    if (demoDir !== undefined) {
      try {
        const available = reserve(demoDir);
        if (available === null) {
          return reply({ error: "Все пять запросов демоверсии использованы." }, 429, 0);
        }
        left = available;
      } catch {
        return reply({ error: "Сейчас нельзя проверить лимит демоверсии. Попробуйте позже." }, 503);
      }
    }
    attempts.push(now);
    active++;
    const timer = AbortSignal.timeout(55_000);
    try {
      return reply(await summarize(text.trim(), key, AbortSignal.any([timer, request.signal]), send), 200, left);
    } catch {
      return timer.aborted
        ? reply({ error: "Ответ задерживается. Текст остался в поле." }, 504, left)
        : reply({ error: "Не удалось получить резюме. Текст остался в поле." }, 502, left);
    } finally {
      active--;
    }
  };
}
