import { handleIntake } from "../../../server/intake";
export const runtime = "nodejs";
export const maxDuration = 20;
export async function POST(request: Request) {
  return handleIntake(request);
}
