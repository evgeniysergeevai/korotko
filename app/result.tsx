import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CalendarDays, Copy, Download, Pencil, Plus, Printer, Quote } from "lucide-react";
import { asText } from "../lib/meeting";
import { fragments, groupTasks, linkTasks, taskText } from "../lib/review";
import { EditDialog } from "./edit";
import type { Review } from "./home";

export function Results({ review, onChange, reset, back }: {
  review: Review; onChange: (value: Review) => void; reset: () => void; back: () => void;
}) {
  const { text, data, title, sample } = review;
  const { tasks } = data;
  const lines = useMemo(() => fragments(text), [text]);
  const links = useMemo(() => linkTasks(lines, tasks), [lines, tasks]);
  const [picked, setPicked] = useState(() => links.findIndex(n => n >= 0));
  const [byOwner, setByOwner] = useState(false);
  const [message, setMessage] = useState("");
  const [edit, setEdit] = useState<number | "summary" | null>(null);
  const [open, setOpen] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const connector = useRef<SVGPathElement>(null);
  const timer = useRef<number>(0);
  const line = links[picked] ?? -1;
  const sections = byOwner ? groupTasks(tasks) : [tasks.map((_,i) => i)];

  useLayoutEffect(() => {
    const area = grid.current!;
    const path = connector.current!;
    const left = area.querySelector<HTMLElement>(".passage.active");
    const right = area.querySelector<HTMLElement>(".task.active");
    path.removeAttribute("d");
    if (!left || !right) return;
    const pane = left.parentElement!;
    if (pane.clientHeight) pane.scrollTop = left.offsetTop - (pane.clientHeight - left.offsetHeight) / 2;

    function draw() {
      const l = (left!.querySelector("mark") ?? left!).getBoundingClientRect();
      const r = right!.getBoundingClientRect();
      const clip = pane.getBoundingClientRect();
      const base = area.getBoundingClientRect();
      const start = l.top + l.height / 2;
      if (start < clip.top || start > clip.bottom || r.left <= l.right) {
        path.removeAttribute("d");
        return;
      }
      const x = l.right - base.left + 5;
      const y = start - base.top;
      const endX = r.left - base.left;
      const endY = r.top + r.height / 2 - base.top;
      const mid = (x + endX) / 2;
      path.setAttribute("d", `M${x},${y} C${mid},${y} ${mid},${endY} ${endX},${endY}`);
    }

    draw();
    const observer = new ResizeObserver(draw);
    for (const node of [area, pane, left, right]) observer.observe(node);
    pane.addEventListener("scroll", draw);
    window.addEventListener("scroll", draw, {passive:true});
    return () => {
      observer.disconnect();
      pane.removeEventListener("scroll", draw);
      window.removeEventListener("scroll", draw);
    };
  }, [line, picked, byOwner, data, open]);

  async function copy(value: string) {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Скопировано");
    } catch {
      setMessage("Не удалось скопировать. Выделите текст вручную.");
    }
    timer.current = window.setTimeout(() => setMessage(""), 2600);
  }

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", asText(data, title)], { type:"text/plain;charset=utf-8" }));
    link.download = "Итоги встречи.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return <main className="wrap review">
    {createPortal(<>
      <button onClick={reset} aria-label="Новая встреча"><Plus/><span className="wide">Новая встреча</span></button>
      <button className="primary" onClick={() => copy(asText(data, title))} aria-label="Скопировать итоги">
        <Copy/><span>Скопировать<span className="wide"> итоги</span></span>
      </button>
    </>, document.getElementById("actions")!)}
    <div className="titlebar">
      <button onClick={back}><ArrowLeft/>{sample ? "К вводу текста" : "Изменить текст"}</button>
      {sample && <span className="tag">Готовый пример без ИИ</span>}
    </div>
    <h1>{title}</h1>
    <div className="grid" ref={grid}>
      <section className={open ? "source expanded" : "source"}>
        <h2>Расшифровка</h2>
        <button className="reveal" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Скрыть" : "Показать"} расшифровку</button>
        <div className="lines">
          {lines.map((value,i) => <div key={i} className={line === i ? "passage active" : "passage"}>
            <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <p>{line === i ? <mark>{value}</mark> : value}</p>
          </div>)}
        </div>
      </section>
      <section className="output" aria-label="Итоги встречи">
        <div className="bar">
          <h2>Краткое резюме</h2>
          <button onClick={() => setEdit("summary")} aria-label="Изменить резюме" title="Изменить название и резюме"><Pencil/></button>
        </div>
        <p className="summary">{data.summary}</p>
        <div className="bar tasksHeading">
          <h2>Задачи</h2>
          {tasks.length > 0 && <div className="tabs">
            <button aria-pressed={!byOwner} onClick={() => setByOwner(false)}>Списком</button>
            <button aria-pressed={byOwner} onClick={() => setByOwner(true)}>По людям</button>
          </div>}
        </div>
        {!tasks.length && <p>На встрече задач не было.</p>}
        {sections.map(indices => <div className="group" key={indices[0] ?? "empty"}>
          {byOwner && <div className="bar groupHead"><strong>{tasks[indices[0]].owner ?? "Без ответственного"}</strong>
            <button onClick={() => copy(indices.map(i => taskText(tasks[i])).join("\n"))}
              aria-label={"Скопировать задачи группы " + (tasks[indices[0]].owner ?? "без ответственного")} title="Скопировать задачи группы"><Copy/></button></div>}
          {indices.map(i => {
            const task = tasks[i];
            const active = picked === i;
            return <div key={i} className={active ? "task active" : "task"}>
              <button className="taskMain" aria-pressed={active} onClick={() => setPicked(active ? -1 : i)}>
                <strong>{task.action}</strong>
                {((!byOwner && task.owner) || task.deadline) && <span className="meta">
                  {!byOwner && task.owner && <span><b aria-hidden="true">{task.owner[0].toUpperCase()}</b>{task.owner}</span>}
                  {task.deadline && <span><CalendarDays/>{task.deadline}</span>}
                </span>}
              </button>
              <div className="tools">
                <button aria-label={"Показать источник задачи " + (i+1)} title="Сверить с текстом" aria-pressed={active} onClick={() => setPicked(active ? -1 : i)}><Quote/></button>
                <button aria-label={"Изменить задачу " + (i+1)} title="Изменить" onClick={() => setEdit(i)}><Pencil/></button>
                <button aria-label={"Скопировать задачу " + (i+1)} title="Скопировать задачу" onClick={() => copy(taskText(task))}><Copy/></button>
              </div>
              {active && (line >= 0 ? <p className="citation">«{lines[line]}»</p> :
                <p className="unmatched">Не нашли однозначного совпадения. Сверьте задачу с текстом.</p>)}
            </div>;
          })}
        </div>)}
        <button className="add" onClick={() => setEdit(tasks.length)}><Plus/>Добавить задачу</button>
        {tasks.length > 0 && <p className="hint"><Quote/>Нажмите на задачу, чтобы сверить её с похожей фразой.</p>}
        <div className="exports">
          <button onClick={download}><Download/>Скачать TXT</button>
          <button onClick={() => window.print()}><Printer/>Печать / PDF</button>
        </div>
      </section>
      <svg className="connector" aria-hidden="true">
        <defs><marker id="dot" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5"><circle cx="2.5" cy="2.5" r="2" fill="currentColor"/></marker></defs>
        <path ref={connector} stroke="currentColor" strokeWidth="2" fill="none" markerStart="url(#dot)" markerEnd="url(#dot)"/>
      </svg>
    </div>
    {message && <div className="toast" role="status">{message}</div>}
    {edit !== null && <EditDialog review={review} index={edit} close={() => setEdit(null)} save={next => {
      if (edit !== "summary") setPicked(next.data.tasks.length < tasks.length ? -1 : edit);
      onChange(next);
      setEdit(null);
    }}/>}
  </main>;
}
