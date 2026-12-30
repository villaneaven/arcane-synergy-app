import * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/auth", () => ({ getAccessToken: async () => "server-token" }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { access_token: "client-token" } }),
}));

type SubTableProps = {
  data: { transferId: string }[];
  admissionId: string;
  onTransferAdded: () => Promise<void>;
  columns: unknown;
};
const subTable = vi.hoisted(() => ({ props: null as null | SubTableProps }));
vi.mock("@/app/(app)/forms/admissions/[id]/sub-data-table", () => ({
  SubDataTable: (props: SubTableProps) => {
    subTable.props = props;
    return (
      <ul>
        {props.data.map((t) => (
          <li key={t.transferId}>transfer {t.transferId}</li>
        ))}
      </ul>
    );
  },
}));
const createColumns = vi.hoisted(() =>
  vi.fn<(reload: () => Promise<void>) => unknown[]>(() => ["columns"]),
);
vi.mock("@/app/(app)/forms/admissions/[id]/columns", () => ({ createColumns }));

import AdmissionPage from "@/app/(app)/forms/admissions/[id]/page";
import { TransferTableWrapper } from "@/app/(app)/forms/admissions/[id]/transfer-table-wrapper";
import type { Transfer } from "@/app/(app)/forms/admissions/[id]/columns";

const transfers = (...ids: string[]) =>
  ids.map((transferId) => ({ transferId }) as unknown as Transfer);

const fetchMock = vi.fn();
const respond = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status });

describe("admission detail page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    subTable.props = null;
  });

  function apiReturns({
    transfersStatus = 200,
    transferRows = transfers("5", "6"),
  } = {}) {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/api/transfers/")
        ? respond(transfersStatus, transferRows)
        : respond(200, { admissionId: 12 }),
    );
  }

  const renderPage = async (id = "12") =>
    render(await AdmissionPage({ params: Promise.resolve({ id }) }));

  it("asks the API for the admission and its transfers with the user's token", async () => {
    apiReturns();

    await renderPage();

    for (const [, init] of fetchMock.mock.calls) {
      expect(init).toMatchObject({
        cache: "no-store",
        headers: { Authorization: "Bearer server-token" },
      });
    }
  });

  it("shows the admission's transfers", async () => {
    apiReturns();

    await renderPage();

    expect(screen.getByText("transfer 5")).toBeInTheDocument();
    expect(screen.getByText("transfer 6")).toBeInTheDocument();
    expect(subTable.props?.admissionId).toBe("12");
  });

  it("links back to the admissions list", async () => {
    apiReturns();

    await renderPage();

    expect(
      screen.getByRole("link", { name: "Back to Admissions" }),
    ).toHaveAttribute("href", "/forms/admissions");
  });

  it("fails loudly when the transfers can't be loaded, for the error page", async () => {
    apiReturns({ transfersStatus: 500 });

    await expect(renderPage()).rejects.toThrow("Failed to fetch transfers");
  });
});

describe("TransferTableWrapper", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    subTable.props = null;
  });

  const refresh = () =>
    act(async () => {
      await subTable.props!.onTransferAdded();
    });

  it("reloads the transfers with the session token after one is added", async () => {
    fetchMock.mockResolvedValue(respond(200, transfers("5", "9")));
    render(
      <TransferTableWrapper initialData={transfers("5")} admissionId="12" />,
    );

    await refresh();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/transfers\/admission\/12$/);
    expect(init).toMatchObject({
      headers: { Authorization: "Bearer client-token" },
    });
    expect(screen.getByText("transfer 9")).toBeInTheDocument();
  });

  it("keeps showing the current transfers when the reload fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    fetchMock.mockResolvedValue(respond(500));
    render(
      <TransferTableWrapper initialData={transfers("5")} admissionId="12" />,
    );

    await refresh();

    expect(screen.getByText("transfer 5")).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
  });

  it("gives the columns the same reload, so row actions refresh the table", async () => {
    fetchMock.mockResolvedValue(respond(200, transfers("7")));
    render(
      <TransferTableWrapper initialData={transfers("5")} admissionId="12" />,
    );

    const reloadFromColumns = createColumns.mock.lastCall![0];
    await act(async () => {
      await reloadFromColumns();
    });

    expect(screen.getByText("transfer 7")).toBeInTheDocument();
  });
});
