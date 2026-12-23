import test from "node:test";
import assert from "node:assert/strict";
import { asText, example } from "../lib/meeting";
import { demo, fragments, linkTasks, groupTasks } from "../lib/review";
import { readTranscript } from "../lib/import";

test("локально связывает поручения с фразами, не связывает с общим выпуском", () => {
  assert.deepEqual(linkTasks(fragments(example), demo.tasks), [1,2]);
  assert.deepEqual(linkTasks(fragments("Аня подготовит макет.\nАня подготовит макет."), demo.tasks), [-1,-1]);
  assert.deepEqual(linkTasks(["Борис подготовит макет."], demo.tasks), [-1,-1]);
});

test("группы сохраняют порядок и поручения без исполнителя", () => {
  const tasks = [...demo.tasks, {...demo.tasks[0], owner:"аня"}, {...demo.tasks[1], owner:null}];
  assert.deepEqual(groupTasks(tasks), [[0,2],[1],[3]]);
  assert.ok(asText({ ...demo, tasks }, "План").startsWith("План\n"));
  assert.match(asText({...demo, tasks:[{...tasks[0],deadline:"до среды"}]}), /до среды/);
});

test("текст читается локально, ошибки файлов понятны", async () => {
  assert.equal(await readTranscript(new File(["Привет\r\nмир"],"текст.TXT")), "Привет\nмир");
  await assert.rejects(readTranscript(new File([""],"пусто.txt")), /нет текста/);
  await assert.rejects(readTranscript(new File(["pdf"],"лист.pdf")), /TXT или DOCX/);
  await assert.rejects(readTranscript(new File(["abc"],"лист.docx")), /прочитать/);
  await assert.rejects(readTranscript(new File([new Uint8Array(5000001)],"текст.txt")), /5 МБ/);
});
