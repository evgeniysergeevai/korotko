"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, CircleHelp, FileText, LoaderCircle, LockKeyhole, Paperclip, RotateCcw, X } from "lucide-react";
import { example, MAX_LENGTH, validate, type Meeting } from "../lib/meeting";
import { demo } from "../lib/review";
import { Results } from "./result";

export type Review = { text: string; data: Meeting; title: string; sample: boolean };

export default function Home({ initialRemaining }: { initialRemaining: number | null }) {
  const [remaining, setRemaining] = useState(initialRemaining);
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [editing, setEditing] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(false);
  const [busy, setBusy] = useState<"file" | "request" | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);

  const same = review?.text === text.trim() && !review.sample;
  const loading = busy === "request";

  function change(value: string) {
    setText(value);
    setRetry(false);
    setError("");
  }

  function display(next: Review) {
    setReview(next);
    setEditing(false);
    setError("");
    window.scrollTo(0, 0);
  }

  function reset() {
    if (!confirm("Очистить текст и итоги? Несохранённые правки пропадут.")) return;
    setReview(null);
    change("");
    setEditing(true);
    requestAnimationFrame(() => input.current?.focus());
  }

  async function upload(file?: File) {
    if (!file || busy || (text.trim() && !confirm("Заменить текст в поле содержимым файла?"))) return;
    setBusy("file");
    setRetry(false);
    try {
      const { readTranscript } = await import("../lib/import");
      change(await readTranscript(file));
    } catch (e) {
      setError(e instanceof Error && !/chunk|module|fetch/i.test(e.message) ? e.message : "Не удалось открыть файл. Вставьте текст вручную.");
    } finally {
      setBusy(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || pending.current) return;
    const invalid = validate(text);
    if (invalid) {
      setError(invalid);
      input.current?.focus();
      return;
    }
    if (same && review) return display(review);
    if (remaining === 0) return;
    if (review && !review.sample && !confirm("Отправить изменённый текст на обработку? Новые итоги заменят предыдущие.")) return;
    pending.current = true;
    setBusy("request");
    setRetry(false);
    setError("");
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(65000),
      });
      const left = response.headers.get("X-Demo-Remaining");
      if (left !== null) setRemaining(Number(left));
      const result = await response.json();
      if (!response.ok) {
        setRetry(left !== "0");
        setError(left === "0" && response.status === 429 ? "" : result.error || "Сервис недоступен. Попробуйте позже.");
        return;
      }
      display({ text: text.trim(), data: result, title: "Итоги встречи", sample: false });
    } catch {
      setRetry(true);
      setError("Нет ответа от сервера. Проверьте соединение и повторите запрос.");
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  return <>
    <header><div className="wrap">
      <div className="brand"><svg aria-hidden="true" viewBox="0 0 46 36"><path fill="currentColor" d="M20 2C7 6 1 14 1 24a9 9 0 1 0 11-9q2-6 10-10zm23 0C30 6 24 14 24 24a9 9 0 1 0 11-9q2-6 10-10z"/></svg>Коротко</div>
      <nav aria-label="Действия" id="actions">
        {editing && <button onClick={() => help.current?.showModal()}><CircleHelp/>Как это работает</button>}
      </nav>
    </div></header>
    {editing || !review ? <main className="compose">
      <h1>Резюме встречи</h1>
      <p className="intro">Выделите решения и задачи из расшифровки. <br/>Проверьте поручения по словам участников.</p>
      <form onSubmit={submit}>
        <div className="bar">
          <label htmlFor="source">Расшифровка</label>
          {text ? <button type="button" disabled={!!busy} onClick={() => {change(""); input.current?.focus()}}><X/>Очистить</button>
            : <button type="button" disabled={!!busy} onClick={() => {change(example); input.current?.focus()}}><FileText/>Вставить пример</button>}
        </div>
        <textarea id="source" ref={input} value={text} readOnly={!!busy}
          onChange={event => change(event.target.value)} aria-invalid={Boolean(error && validate(text))}
          aria-describedby={error ? "error count" : "count"}
          placeholder="Вставьте текст встречи сюда…" />
        <div className="filebar">
          <input type="file" hidden ref={fileInput} accept=".txt,.docx" aria-label="Выберите TXT или DOCX"
            onChange={event => {void upload(event.target.files?.[0]); event.target.value = ""}}/>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={!!busy}>
            <Paperclip/>{busy === "file" ? "Читаем файл…" : "Загрузить файл"}<small>TXT, DOCX</small>
          </button>
          <span id="count" className={text.length > MAX_LENGTH ? "over" : ""}>{text.length.toLocaleString("ru-RU")} / 20 000</span>
        </div>
        {error && <p role="alert" id="error">{error}</p>}
        {remaining !== null && <p className="quota" role="status">
          {remaining === 0 ? "Запросы к ИИ закончились. Готовый пример и правки по-прежнему доступны."
            : `Осталось запросов к ИИ для всей демоверсии: ${remaining} из 5`}
        </p>}
        <div className="submitrow">
          <p className="note"><LockKeyhole/>Используйте вымышленный текст. При обработке он отправится в Cloud.ru.</p>
          <button type="submit" className="primary" disabled={!!busy || (remaining === 0 && !same)}>
            {loading ? <><LoaderCircle className="spin"/>Подводим итоги…</>
              : same ? <>Вернуться к итогам<ArrowRight/></>
              : remaining === 0 ? "Лимит исчерпан"
              : retry ? <><RotateCcw/>Повторить запрос</> : <>Подвести итоги<ArrowRight/></>}
          </button>
        </div>
      </form>
      {review && !same ? <button disabled={!!busy} className="preview" onClick={() => display(review)}>Вернуться к прежним итогам</button>
        : !review && <button disabled={!!busy} className="preview" onClick={() => display({data:demo, title:"Запуск первой версии", text:example, sample:true})}>
          Посмотреть готовый пример <span>Без ИИ</span>
        </button>}
    </main> : <Results review={review} onChange={setReview} reset={reset} back={() => {
      setEditing(true);
      requestAnimationFrame(() => input.current?.focus());
    }}/>}
    <dialog ref={help} aria-labelledby="help-title">
      <div className="bar"><h2 id="help-title">Как это работает</h2>
        <button aria-label="Закрыть" onClick={() => help.current?.close()}><X/></button>
      </div>
      <p>Вставьте расшифровку или выберите TXT в UTF-8 или DOCX до 5 МБ. Файл откроется в браузере.</p>
      <p>«Подвести итоги» отправляет текст модели DeepSeek через сервер. В готовом примере запросов к ИИ нет.</p>
      {remaining !== null && <p>Для всех посетителей выделено пять запросов. Каждое обращение к модели, включая повтор после ошибки, расходует одну попытку.</p>}
      <p>Нажмите на задачу, чтобы найти похожую фразу. Проверьте имена и сроки. При необходимости исправьте итоги перед копированием.</p>
      <p>Правки и экспорт выполняются на устройстве. После обновления страницы данные исчезнут.</p>
    </dialog>
  </>;
}
