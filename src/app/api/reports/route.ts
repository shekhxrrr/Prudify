import { save } from "../../../server/reports";
export const runtime = "nodejs";
export const maxDuration = 25;
export async function POST(request: Request) {
  return save(request);
}
