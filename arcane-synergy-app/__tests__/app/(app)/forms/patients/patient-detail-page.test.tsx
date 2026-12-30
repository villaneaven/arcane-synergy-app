import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push }),
}));
vi.mock("@/lib/auth", () => ({ getAccessToken: async () => "token-1" }));

import PatientPage from "@/app/(app)/forms/patients/[id]/page";
import { PatientAdmissionsTable } from "@/app/(app)/forms/patients/[id]/patient-admissions-table";
import type { Admission } from "@/app/(app)/forms/admissions/columns";

const patient = {
  patientID: "7",
  firstName: "Ada",
  lastName: "Lovelace",
  dob: "1980-01-15T00:00:00",
  mrn: "MRN-7",
  group: "DMC",
  insurance: "AETNA",
  pcp: "GARZA, HECTOR",
  clinic: "EMC",
};

const admission = (overrides: Partial<Admission>) =>
  ({
    admissionId: "1",
    admissionDate: "2026-03-02T10:00:00",
    facility: "DHR",
    type: "ADM",
    dischargeDate: "2026-03-05T00:00:00",
    status: "Completed",
    ...overrides,
  }) as Admission;

const fetchMock = vi.fn();
const respond = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status });

function apiReturns({
  patientStatus = 200,
  admissions = [] as Admission[],
  admissionsStatus = 200,
} = {}) {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes("/api/admissions/patient/")
      ? respond(admissionsStatus, admissions)
      : respond(patientStatus, patient),
  );
}

const renderPage = async (id = "7") =>
  render(
    await PatientPage({
      params: Promise.resolve({ id }),
    } as unknown as Parameters<typeof PatientPage>[0]),
  );

/** The value shown next to a field label in the profile cards. */
const field = (label: string) => screen.getByText(label).nextElementSibling;

describe("patient detail page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("asks the API for the patient and their admissions with the user's token", async () => {
    apiReturns();

    await renderPage();

    const calls = fetchMock.mock.calls.map(([url, init]) => ({ url, init }));
    expect(calls.map((c) => c.url)).toEqual([
      expect.stringMatching(/\/api\/Patients\/7$/),
      expect.stringMatching(/\/api\/admissions\/patient\/7$/),
    ]);
    for (const { init } of calls) {
      expect(init).toMatchObject({
        cache: "no-store",
        headers: { Authorization: "Bearer token-1" },
      });
    }
  });

  it("shows the patient's name, id and profile", async () => {
    apiReturns();

    await renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ada Lovelace");
    expect(screen.getByText("Patient ID: 7")).toBeInTheDocument();
    expect(field("Date of birth")).toHaveTextContent("January 15, 1980");
    expect(field("MRN")).toHaveTextContent("MRN-7");
    expect(field("Clinic")).toHaveTextContent("EMC");
    expect(field("Group")).toHaveTextContent("DMC");
    expect(field("Insurance")).toHaveTextContent("AETNA");
    expect(field("PCP")).toHaveTextContent("GARZA, HECTOR");
  });

  it("lists the patient's admissions", async () => {
    apiReturns({ admissions: [admission({ admissionId: "31", facility: "VBH" })] });

    await renderPage();

    const section = screen.getByRole("heading", { name: "Admissions" }).closest("section")!;
    expect(within(section).getByText("VBH")).toBeInTheDocument();
  });

  it("fails loudly when the admissions can't be loaded, for the error page", async () => {
    apiReturns({ admissionsStatus: 500 });

    await expect(renderPage()).rejects.toThrow("Failed to fetch admissions");
  });
});

describe("PatientAdmissionsTable", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const rows = () => screen.getAllByRole("row").slice(1);

  it("shows each admission's dates, facility, type and status", () => {
    render(<PatientAdmissionsTable admissions={[admission({})]} />);

    expect(
      within(rows()[0])
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["03/02/2026", "DHR", "ADM", "03/05/2026", "Completed"]);
  });

  it("shows N/A for missing dates, facility and status", () => {
    render(
      <PatientAdmissionsTable
        admissions={[
          admission({
            dischargeDate: undefined,
            facility: undefined,
            status: undefined,
            admissionDate: "not a date",
          }),
        ]}
      />,
    );

    expect(
      within(rows()[0])
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["N/A", "N/A", "ADM", "N/A", "N/A"]);
  });

  it("opens an admission when its row is clicked", async () => {
    render(
      <PatientAdmissionsTable
        admissions={[admission({ admissionId: "1" }), admission({ admissionId: "42" })]}
      />,
    );

    await userEvent.click(rows()[1]);

    expect(push).toHaveBeenCalledWith("/forms/admissions/42");
  });

  it("says so when the patient has no admissions", () => {
    render(<PatientAdmissionsTable admissions={[]} />);

    expect(screen.getByText("No admissions found.")).toBeInTheDocument();
  });
});
