import { finishGoogleOAuth } from "@/features/connectors/utils/google-oauth";

export async function GET(request: Request) {
  return finishGoogleOAuth(request, "google_calendar");
}
