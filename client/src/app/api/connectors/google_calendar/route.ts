import { startGoogleOAuth } from "@/features/connectors/utils/google-oauth";

export async function GET() {
  return startGoogleOAuth("google_calendar");
}
