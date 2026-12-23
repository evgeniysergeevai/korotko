import { unzipSync } from "fflate";

function readDocx(data: Uint8Array) {
  const path = "word/document.xml";
  let found = false;
  let entries = 0;
  const xml = unzipSync(data, {
    filter(file) {
      if (++entries > 1500) throw Error();
      if (file.name !== path) return false;
      if (found || file.originalSize > 4_000_000) throw Error();
      found = true;
      return true;
    },
  })[path];
  if (!xml || xml.length > 4_000_000) throw Error();
  const raw = new TextDecoder("utf-8", {fatal:true}).decode(xml);
  if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw Error();
  const doc = new DOMParser().parseFromString(raw, "application/xml");
  const root = doc.documentElement;
  if (root.localName !== "document" || doc.querySelector("parsererror")) throw Error();
  const paragraphs = doc.getElementsByTagNameNS(root.namespaceURI, "p");
  return Array.from(paragraphs, p => {
    const parts: string[] = [];
    for (const node of p.getElementsByTagNameNS(root.namespaceURI, "*")) {
      if (node.localName === "t") parts.push(node.textContent ?? "");
      if (["tab","br","cr"].includes(node.localName)) parts.push(" ");
    }
    return parts.join("");
  }).join("\n");
}

export async function readTranscript(file: File) {
  if (file.size > 5_000_000) throw Error("Выберите файл до 5 МБ или вставьте текст вручную.");
  if (!/\.(docx|txt)$/i.test(file.name)) throw Error("Подойдут файлы TXT или DOCX.");
  let text: string;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    text = /\.docx$/i.test(file.name) ? readDocx(bytes) : new TextDecoder("utf-8", {fatal:true}).decode(bytes);
    if (text.includes("\0")) throw Error();
  } catch {
    throw Error("Не удалось прочитать файл. Вставьте текст вручную или сохраните его как TXT в UTF-8.");
  }
  if (!text.trim()) throw Error("В файле нет текста. Выберите другой файл.");
  return text.trim().replace(/\r\n?/g,"\n");
}
