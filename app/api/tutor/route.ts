import { getDefaultTutorDeps } from "@/lib/ai/tutor/defaultDeps";
import { handleTutorRequest } from "@/lib/ai/tutor/handleTutorRequest";

export async function POST(request: Request): Promise<Response> {
  return handleTutorRequest(request, getDefaultTutorDeps());
}
