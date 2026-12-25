import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  hasValidAdminSessionFormat,
  verifyAdminToken,
} from "@/lib/auth/adminCookie";
import {
  hasValidSessionFormat,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth/cookie";
import {
  FACULTY_COOKIE_NAME,
  hasValidFacultySessionFormat,
  verifyFacultyToken,
} from "@/lib/auth/facultyCookie";

const PUBLIC_EXACT_PATHS = new Set([
  "/offline",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
]);

const PUBLIC_PREFIXES = ["/_next/", "/icon/", "/apple-icon/", "/api/cron/"];
const STATIC_FILE_PATTERN = /\.[^/]+$/;

function isPublicAssetOrRoute(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }
  if (pathname === "/icon" || pathname === "/apple-icon") {
    return true;
  }
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  return STATIC_FILE_PATTERN.test(pathname);
}

function hasValidAdminCookie(request: NextRequest): boolean {
  const raw = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!raw) {
    return false;
  }
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    return verifyAdminToken(raw, secret) !== null;
  }
  return hasValidAdminSessionFormat(raw);
}

function hasValidStudentCookie(request: NextRequest): boolean {
  const raw = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) {
    return false;
  }
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    return verifySessionToken(raw, secret) !== null;
  }
  return hasValidSessionFormat(raw);
}

function hasValidFacultyCookie(request: NextRequest): boolean {
  const raw = request.cookies.get(FACULTY_COOKIE_NAME)?.value;
  if (!raw) {
    return false;
  }
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    return verifyFacultyToken(raw, secret) !== null;
  }
  return hasValidFacultySessionFormat(raw);
}

function clearAuthCookies(response: NextResponse): NextResponse {
  const clearOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(SESSION_COOKIE_NAME, "", clearOptions);
  response.cookies.set(FACULTY_COOKIE_NAME, "", clearOptions);
  response.cookies.set(ADMIN_COOKIE_NAME, "", clearOptions);
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Browser/tool probes (e.g. Chrome devtools' /.well-known/appspecific/*.json) have no page here.
  // Answer 404 directly so they never fall into the app's catch-all route.
  if (pathname.startsWith("/.well-known/")) {
    return new NextResponse(null, { status: 404 });
  }

  if (isPublicAssetOrRoute(pathname)) {
    return NextResponse.next();
  }

  const isAdmin = hasValidAdminCookie(request);
  const isFaculty = hasValidFacultyCookie(request);
  const isStudent = hasValidStudentCookie(request);

  if (pathname.startsWith("/api/files/")) {
    if (isStudent || isFaculty) {
      return NextResponse.next();
    }
    return new NextResponse(null, {
      status: 401,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  if (pathname === "/api/tutor" || pathname.startsWith("/api/tutor/")) {
    if (isStudent) {
      return NextResponse.next();
    }
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Please sign in to use the AI tutor.",
        },
      },
      {
        status: 401,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  if (pathname === "/login" || pathname.startsWith("/login/")) {
    // Layouts redirect to /login?expired=1 when a signed cookie no longer resolves in the DB.
    // Show the login page and clear all role cookies instead of bouncing back in a loop.
    if (searchParams.get("expired") === "1") {
      return clearAuthCookies(NextResponse.next());
    }
    if (isAdmin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    if (isFaculty) {
      return NextResponse.redirect(new URL("/faculty", request.url));
    }
    if (isStudent) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (isAdmin) {
      return NextResponse.next();
    }
    if (isFaculty) {
      return NextResponse.redirect(new URL("/faculty", request.url));
    }
    if (isStudent) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname === "/faculty" || pathname.startsWith("/faculty/")) {
    if (isFaculty) {
      return NextResponse.next();
    }
    if (isAdmin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    if (isStudent) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAdmin) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  if (isStudent) {
    return NextResponse.next();
  }
  if (isFaculty) {
    return NextResponse.redirect(new URL("/faculty", request.url));
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|icon(?:/.*)?|apple-icon(?:/.*)?|robots\\.txt|sitemap\\.xml|api/cron(?:/.*)?).*)",
  ],
};
