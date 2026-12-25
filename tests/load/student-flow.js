import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";

const BASE_URL = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

function assertSafeTarget(url) {
  const match = /^https?:\/\/([^/:?#]+)/i.exec(url);
  if (!match) {
    throw new Error(`Invalid BASE_URL: ${url}`);
  }
  const host = match[1].toLowerCase();
  if (host === "weave-sigma-sepia.vercel.app" || host.endsWith(".vercel.app")) {
    throw new Error(`Refusing to load-test forbidden host: ${host}`);
  }
}

assertSafeTarget(BASE_URL);

const sessions = new SharedArray("student_sessions", () => {
  const raw = open("./sessions.json");
  return JSON.parse(raw);
});

const isSmoke = __ENV.SMOKE === "1";

export const options = isSmoke
  ? {
      stages: [
        { duration: "10s", target: 5 },
        { duration: "20s", target: 5 },
      ],
      thresholds: {
        http_req_duration: ["p(95)<800"],
        http_req_failed: ["rate<0.01"],
      },
    }
  : {
      stages: [
        { duration: "2m", target: 200 },
        { duration: "5m", target: 200 },
      ],
      thresholds: {
        http_req_duration: ["p(95)<800"],
        http_req_failed: ["rate<0.01"],
      },
    };

export default function studentFlow() {
  if (!sessions || sessions.length === 0) {
    throw new Error("tests/load/sessions.json is empty. Run tsx tests/load/makeSessions.ts first.");
  }

  const session = sessions[(__VU - 1) % sessions.length];
  const jar = http.cookieJar();
  jar.set(BASE_URL, "weave_session", session.token, { path: "/" });

  const routes = ["/home", "/subjects", "/assignments", "/notes", "/profile"];

  for (let i = 0; i < routes.length; i += 1) {
    const path = routes[i];
    const res = http.get(`${BASE_URL}${path}`, {
      tags: { route: path },
    });

    check(res, {
      [`${path} status 200`]: (r) => r.status === 200,
    });

    sleep(1);
  }
}
