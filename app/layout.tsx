import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./style.css";

export const metadata: Metadata = {
  title: "Коротко · Резюме встречи",
  description: "Краткое резюме и задачи по тексту встречи.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body>{children}</body></html>;
}
