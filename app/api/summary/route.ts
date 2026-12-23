import "server-only";
import { createHandler } from "../../../lib/server/handler";
import { demoDirectory } from "../../../lib/server/quota";

export const runtime = "nodejs";

export const POST = createHandler(() => process.env.MEETING_CLOUDRU_KEY?.trim(), fetch, demoDirectory());
