// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getToken = vi.hoisted(() => vi.fn());
vi.mock("next-auth/jwt", () => ({ getToken }));

import proxy, { config } from "@/proxy";

function request(path: string) {
  return new NextRequest(new URL(path, "https://app.example.test"));
}

/** Where a redirect response points, or null when the request passes through. */
function redirectTarget(response: Response) {
  const location = response.headers.get("location");
  return location ? new URL(location).pathname : null;
}

/** The redirect's same-site target, query included. */
function redirectPathAndQuery(response: Response) {
  const url = new URL(response.headers.get("location")!);
  return url.pathname + url.search;
}

/** A request header the proxy passes on to the page it lets through. */
function forwardedHeader(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name}`);
}

beforeEach(() => {
  getToken.mockReset();
});

describe("proxy", () => {
  it("sends a signed-out visitor on a protected page to /login, remembering the page", async () => {
    getToken.mockResolvedValue(null);

    const response = await proxy(request("/forms/patients"));

    expect(response.status).toBe(307);
    expect(redirectPathAndQuery(response)).toBe(
      "/login?callbackUrl=%2Fforms%2Fpatients",
    );
  });

  it("remembers the query string of the page a signed-out visitor asked for", async () => {
    getToken.mockResolvedValue(null);

    const response = await proxy(
      request("/forms/admissions?status=Open&page=2"),
    );

    const callbackUrl = new URL(
      response.headers.get("location")!,
    ).searchParams.get("callbackUrl");
    expect(callbackUrl).toBe("/forms/admissions?status=Open&page=2");
  });

  it("protects the home page too", async () => {
    getToken.mockResolvedValue(null);

    const response = await proxy(request("/"));

    expect(redirectPathAndQuery(response)).toBe("/login");
  });

  it("lets a signed-out visitor reach /login", async () => {
    getToken.mockResolvedValue(null);

    const response = await proxy(request("/login"));

    expect(redirectTarget(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a signed-in user away from /login to the home page", async () => {
    getToken.mockResolvedValue({ sub: "user" });

    const response = await proxy(request("/login"));

    expect(redirectTarget(response)).toBe("/");
  });

  it("sends a signed-in user on /login back to the page they came from", async () => {
    getToken.mockResolvedValue({ sub: "user" });

    const response = await proxy(
      request("/login?callbackUrl=%2Fforms%2Fpatients%2F7%3Ftab%3Dhistory"),
    );

    expect(redirectPathAndQuery(response)).toBe(
      "/forms/patients/7?tab=history",
    );
  });

  it.each([
    "//evil.test/phish",
    "https://evil.test/",
    "/\\evil.test",
    "/login",
  ])("ignores the unsafe callbackUrl %s and goes home", async (callbackUrl) => {
    getToken.mockResolvedValue({ sub: "user" });

    const response = await proxy(
      request(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`),
    );

    expect(response.headers.get("location")).toBe("https://app.example.test/");
  });

  it("lets a signed-in user through to a protected page", async () => {
    getToken.mockResolvedValue({ sub: "user" });

    const response = await proxy(request("/forms/admissions/12"));

    expect(redirectTarget(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("tells the page it lets through which page is being rendered", async () => {
    getToken.mockResolvedValue({ sub: "user" });

    const response = await proxy(request("/forms/gaps?insurance=Acme"));

    expect(forwardedHeader(response, "x-return-to")).toBe(
      "/forms/gaps?insurance=Acme",
    );
  });

  it("overwrites a return path sent by the browser", async () => {
    getToken.mockResolvedValue({ sub: "user" });
    const req = request("/forms/patients");
    req.headers.set("x-return-to", "//evil.test");

    const response = await proxy(req);

    expect(forwardedHeader(response, "x-return-to")).toBe("/forms/patients");
  });

  it("treats only the exact /login path as public", async () => {
    getToken.mockResolvedValue(null);

    expect(redirectTarget(await proxy(request("/login/extra")))).toBe("/login");
  });

  it("reads the session with the NextAuth secret", async () => {
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
    getToken.mockResolvedValue(null);

    await proxy(request("/"));

    expect(getToken).toHaveBeenCalledWith(
      expect.objectContaining({ secret: "test-secret" }),
    );
  });
});

describe("proxy matcher", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it.each(["/", "/login", "/forms/patients", "/reports"])(
    "runs on app page %s",
    (path) => {
      expect(matcher.test(path)).toBe(true);
    },
  );

  it.each([
    "/api/auth/session",
    "/api/auth/callback/azure-ad",
    "/_next/static/chunks/main.js",
    "/_next/image",
    "/logo.png",
  ])("skips %s", (path) => {
    expect(matcher.test(path)).toBe(false);
  });
});
