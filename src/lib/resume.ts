import { existsSync } from "node:fs";
import path from "node:path";

/** The résumé link is only ever shown when the file actually exists (SCREEN_FLOWS S7). */
export function resumeAvailable(): boolean {
  return existsSync(path.join(process.cwd(), "public", "resume.pdf"));
}
