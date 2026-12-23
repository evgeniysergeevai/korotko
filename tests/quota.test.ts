import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmdirSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHandler } from "../lib/server/handler";
import { remaining } from "../lib/server/quota";

function storage(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "meeting-test-"));
  t.after(() => {
    for (const file of readdirSync(dir)) unlinkSync(join(dir, file));
    rmdirSync(dir);
  });
  return dir;
}

const request = (text = "Обсудили погоду.") => new Request("http://localhost/api/summary", {
  method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({text}),
});
const success = () => Response.json({choices:[{
  finish_reason:"stop", message:{content:JSON.stringify({summary:"Обсудили погоду.", tasks:[]})},
}]});

test("пять попыток общие, пересоздание обработчика не даёт шестую", async t => {
  const dir = storage(t);
  let calls = 0;
  const send = async () => { calls++; return success(); };
  const make = () => createHandler(() => "test-only-demo", send, dir);
  const post = make();
  assert.equal((await post(request(" "))).status, 400);
  assert.equal((await createHandler(() => undefined, send, dir)(request())).status, 503);
  assert.equal(remaining(dir), 5);
  for (let i=0; i<5; i++) {
    const response = await post(request());
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Demo-Remaining"), String(4-i));
  }
  const last = await make()(request("Другая встреча"));
  assert.equal(last.status, 429);
  assert.equal(last.headers.get("X-Demo-Remaining"), "0");
  assert.equal(calls, 5);
  assert.ok(readdirSync(dir).every(file => statSync(join(dir, file)).size === 0));
});

test("параллельные запросы через разные обработчики не превышают общий лимит", async t => {
  const dir = storage(t);
  let calls = 0;
  const send = async () => { calls++; return success(); };
  const responses = await Promise.all(Array.from({length:12}, () =>
    createHandler(() => "test-only-demo", send, dir)(request())));
  assert.equal(calls, 5);
  assert.equal(responses.filter(r => r.status === 429).length, 7);
  assert.equal(remaining(dir), 0);
});

test("при сбое модели попытка учтена, при сбое хранилища модель не вызывается", async t => {
  const dir = storage(t);
  let calls = 0;
  const send = async () => { calls++; throw Error("offline"); };
  for (const bad of ["", "relative", join(dir,"missing")]) {
    const response = await createHandler(() => "test-only-demo", send, bad)(request());
    assert.equal(response.status, 503);
  }
  assert.equal(calls, 0);
  const result = await createHandler(() => "test-only-demo", send, dir)(request());
  assert.equal(result.status, 502);
  assert.equal(remaining(dir), 4);
  assert.equal(calls, 1);
});
