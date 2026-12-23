import Home from "./home";
import { demoDirectory, remaining } from "../lib/server/quota";

export const dynamic = "force-dynamic";

export default function Page() {
  const dir = demoDirectory();
  let left: number | null = null;
  if (dir && process.env.MEETING_CLOUDRU_KEY?.trim()) {
    try {
      left = remaining(dir);
    } catch {
      // Страница с готовым примером доступна и при ошибке хранилища.
      // POST в таком случае вернёт 503 до обращения к модели.
    }
  }
  return <Home initialRemaining={left} />;
}
