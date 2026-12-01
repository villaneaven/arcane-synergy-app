import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// notFound() never returns: it throws so Next can render not-found.tsx.
class NotFoundSignal extends Error {}
const notFound = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/lib/auth", () => ({ getAccessToken: async () => "token" }));
// The client tables aren't under test.
vi.mock("@/app/(app)/forms/patients/[id]/patient-admissions-table", () => ({
  PatientAdmissionsTable: () => null,
}));
vi.mock("@/app/(app)/forms/admissions/[id]/transfer-table-wrapper", () => ({
  TransferTableWrapper: () => null,
}));

import PatientPage from "@/app/(app)/forms/patients/[id]/page";
import AdmissionPage from "@/app/(app)/forms/admissions/[id]/page";

const fetchMock = vi.fn();
const respond = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status });

const patientPage = (id: string) =>
  PatientPage({ params: Promise.resolve({ id }) } as unknown as Parameters<typeof PatientPage>[0]);
const admissionPage = (id: string) => AdmissionPage({ params: Promise.resolve({ id }) });

describe("detail pages", () => {
  beforeEach(() => {
    notFound.mockImplementation(() => {
      throw new NotFoundSignal();
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe("patient", () => {
    it("is not found for an id that can't exist, without calling the API", async () => {
      await expect(patientPage("abc")).rejects.toBeInstanceOf(NotFoundSignal);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("is not found when the API has no such patient", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        url.includes("/api/Patients/") ? respond(404) : respond(200, []),
      );

      await expect(patientPage("99")).rejects.toBeInstanceOf(NotFoundSignal);
    });

    it("still fails loudly on other API errors, for the error page", async () => {
      fetchMock.mockImplementation(async () => respond(500));

      await expect(patientPage("99")).rejects.toThrow("Failed to fetch patient");
      expect(notFound).not.toHaveBeenCalled();
    });
  });

  describe("admission", () => {
    it("is not found for an id that can't exist, without calling the API", async () => {
      await expect(admissionPage("0")).rejects.toBeInstanceOf(NotFoundSignal);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("is not found when the API has no such admission", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        url.includes("/api/admissions/") ? respond(404) : respond(200, []),
      );

      await expect(admissionPage("999999")).rejects.toBeInstanceOf(NotFoundSignal);
    });

    it("still fails loudly on other API errors, for the error page", async () => {
      fetchMock.mockImplementation(async () => respond(500));

      await expect(admissionPage("12")).rejects.toThrow("Failed to fetch admission");
      expect(notFound).not.toHaveBeenCalled();
    });

    it("loads an existing admission with no transfers yet", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        url.includes("/api/admissions/") ? respond(200, { admissionId: 12 }) : respond(200, []),
      );

      await expect(admissionPage("12")).resolves.toBeTruthy();
      const urls = fetchMock.mock.calls.map(([url]) => url);
      expect(urls).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/\/api\/admissions\/12$/),
          expect.stringMatching(/\/api\/transfers\/admission\/12$/),
        ]),
      );
      expect(notFound).not.toHaveBeenCalled();
    });
  });
});
