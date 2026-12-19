import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectorResult } from "@/features/connectors/utils/connector-result";
import {
  CALENDAR_SCOPES,
  DRIVE_SCOPES,
  GMAIL_SCOPES,
} from "@/features/connectors/constants/connector-data";

type GoogleConnector = {
  name: string;
  scopes: string[];
  callbackUrl: () => string;
  // Each Google API reports the signed-in address in its own place
  profileUrl: string;
  email: (profile: { emailAddress?: string; email?: string; user?: { emailAddress?: string } }) => string | undefined;
};

const GOOGLE_CONNECTORS = {
  gmail: {
    name: "Gmail",
    scopes: GMAIL_SCOPES,
    callbackUrl: () => process.env.GMAIL_CALLBACK_URL!,
    profileUrl: "https://gmail.googleapis.com/gmail/v1/users/me/profile",
    email: (profile) => profile.emailAddress,
  },
  google_calendar: {
    name: "Google Calendar",
    scopes: CALENDAR_SCOPES,
    callbackUrl: () => process.env.GOOGLE_CALENDAR_CALLBACK_URL!,
    profileUrl: "https://www.googleapis.com/oauth2/v3/userinfo",
    email: (profile) => profile.email,
  },
  google_drive: {
    name: "Google Drive",
    scopes: DRIVE_SCOPES,
    callbackUrl: () => process.env.GOOGLE_DRIVE_CALLBACK_URL!,
    profileUrl: "https://www.googleapis.com/drive/v3/about?fields=user",
    email: (profile) => profile.user?.emailAddress,
  },
} satisfies Record<string, GoogleConnector>;

type GoogleConnectorId = keyof typeof GOOGLE_CONNECTORS;

export function startGoogleOAuth(id: GoogleConnectorId) {
  const connector = GOOGLE_CONNECTORS[id];
  const state = randomBytes(32).toString("hex");

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: connector.callbackUrl(),
    response_type: "code",
    scope: connector.scopes.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });

  const response = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );

  response.cookies.set(`${id}_oauth_state`, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 10 * 60,
    path: "/",
  });

  return response;
}

export async function finishGoogleOAuth(request: Request, id: GoogleConnectorId) {
  const connector = GOOGLE_CONNECTORS[id];
  const result = (status: "connected" | "error") =>
    connectorResult(id, connector.name, status);

  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (!code || !state) {
    return result("error");
  }

  const cookieStore = await cookies();
  const storedState = cookieStore.get(`${id}_oauth_state`)?.value;

  if (!storedState || storedState !== state) {
    return result("error");
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      code,
      redirect_uri: connector.callbackUrl(),
      grant_type: "authorization_code",
    }),
  });

  const tokenData = await tokenResponse.json();
  const accessToken = tokenData.access_token;
  const granted = String(tokenData.scope ?? "").split(" ");

  if (
    !tokenResponse.ok ||
    !accessToken ||
    !connector.scopes.every((s) => granted.includes(s))
  ) {
    console.error(
      `${connector.name} token exchange failed:`,
      tokenData.error ?? "missing scopes"
    );

    return result("error");
  }

  const profileResponse = await fetch(connector.profileUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const profile = await profileResponse.json();
  const email = connector.email(profile);

  if (!profileResponse.ok || !email) {
    console.error(`Failed to fetch ${connector.name} profile:`, profile.error);

    return result("error");
  }

  const session = await auth();

  if (!session?.user?.id) {
    console.error("No authenticated application user found");

    return result("error");
  }

  const backendResponse = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/connectors/${id}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Connector-Secret": process.env.CONNECTOR_SECRET!,
      },
      body: JSON.stringify({
        userId: session.user.id,
        providerUserId: email,
        providerUsername: email,
        accessToken,
        refreshToken: tokenData.refresh_token,
        expiresIn: tokenData.expires_in,
      }),
    }
  );

  if (!backendResponse.ok) {
    console.error(
      `Failed to store ${connector.name} connector:`,
      await backendResponse.text()
    );

    return result("error");
  }

  const response = result("connected");

  response.cookies.delete(`${id}_oauth_state`);

  return response;
}
