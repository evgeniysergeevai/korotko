import { useEffect, useRef, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import type { Review } from "./home";

export function EditDialog({review, index, close, save}: {
  review: Review; index: number | "summary"; close: () => void; save: (review: Review) => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const { data } = review;
  const task = index === "summary" ? null : data.tasks[index];

  useEffect(() => {
    box.current?.showModal();
  }, []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const get = (name: string) => String(values.get(name) ?? "").trim();
    for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[required]")) {
      field.setCustomValidity(field.value.trim() ? "" : "Введите текст.");
      if (!field.reportValidity()) return;
    }
    if (index === "summary") {
      save({...review, title:get("title"), data:{...data, summary:get("summary")}});
    } else {
      const tasks = [...data.tasks];
      tasks[index] = {action:get("action"), owner:get("owner") || null, deadline:get("deadline") || null};
      save({...review, data:{...data, tasks}});
    }
  }

  return <dialog ref={box} onCancel={close} aria-labelledby="edit-title">
    <form onSubmit={submit} onInput={e => (e.target as HTMLInputElement).setCustomValidity("")}>
      <div className="bar">
        <h2 id="edit-title">{index === "summary" ? "Изменить резюме" : task ? "Изменить задачу" : "Новая задача"}</h2>
        <button type="button" aria-label="Закрыть" onClick={close}><X/></button>
      </div>
      {index === "summary" ? <>
        <label>Название встречи<input name="title" required maxLength={140} defaultValue={review.title}/></label>
        <label>Краткое резюме<textarea name="summary" required maxLength={4000} rows={6} defaultValue={data.summary}/></label>
      </> : <>
        <label>Что сделать<textarea name="action" required maxLength={600} rows={3} defaultValue={task?.action}/></label>
        <label>Ответственный<input name="owner" maxLength={200} defaultValue={task?.owner ?? ""} placeholder="Не указан"/></label>
        <label>Срок<input name="deadline" maxLength={200} defaultValue={task?.deadline ?? ""} placeholder="Не указан"/></label>
      </>}
      <div className="dialogActions">
        {task && <button className="delete" type="button" aria-label="Удалить задачу" onClick={() => {
          if (confirm("Удалить задачу из итогов?")) save({...review,data:{...data,tasks:data.tasks.filter((_,i) => i !== index)}});
        }}><Trash2/></button>}
        <button type="button" onClick={close}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  </dialog>;
}
