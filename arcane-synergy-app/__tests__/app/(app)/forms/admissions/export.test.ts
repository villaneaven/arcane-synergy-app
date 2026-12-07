import { describe, expect, it } from "vitest";
import {
  TRANSFER_HEADERS,
  admissionRows,
  exportQueryParams,
  toCsv,
  toExcelText,
  withTransfers,
  type ExportField,
  type ExportFilters,
} from "@/app/(app)/forms/admissions/export";

type Row = { admissionId: string; type: string; patient?: { firstName?: string; mrn?: string } };

const noFilters: ExportFilters = {
  search: "",
  admissionType: "all",
  group: "all",
  status: "all",
  facilityType: "all",
};

describe("exportQueryParams", () => {
  it("leaves out filters that are off", () => {
    expect(exportQueryParams({ ...noFilters, search: "   " }, []).toString()).toBe("");
  });

  it("sends active filters, the date range and the sort", () => {
    const params = exportQueryParams(
      {
        search: " smith ",
        admissionType: "ADM",
        group: "DMC",
        status: "Pending",
        facilityType: "SNF",
        startDate: new Date("2025-01-01T00:00:00Z"),
        endDate: new Date("2025-01-31T00:00:00Z"),
      },
      [{ id: "admissionDate", desc: true }],
    );

    expect(Object.fromEntries(params)).toEqual({
      search: "smith",
      admissionType: "ADM",
      group: "DMC",
      status: "Pending",
      facilityType: "SNF",
      startDate: "2025-01-01T00:00:00.000Z",
      endDate: "2025-01-31T00:00:00.000Z",
      sortBy: "admissionDate",
      sortDir: "desc",
    });
  });
});

const fields: ExportField<Row>[] = [{ header: "type", value: (row) => row.type }];

const admissions: Row[] = [
  { admissionId: "1", type: "ADM", patient: { firstName: "Ada", mrn: "M1" } },
  { admissionId: "2", type: "ER" },
];

describe("admissionRows", () => {
  it("writes the exported fields, then the patient's details", () => {
    const table = admissionRows(admissions, fields);

    expect(table.headers).toEqual([
      "type",
      "patientFirstName",
      "patientLastName",
      "patientMRN",
      "patientGroup",
      "patientInsurance",
      "patientPCP",
      "patientClinic",
    ]);
    expect(table.rows).toEqual([
      ["ADM", "Ada", "", "M1", "", "", "", ""],
      ["ER", "", "", "", "", "", "", ""],
    ]);
  });
});

describe("withTransfers", () => {
  it("repeats an admission's row per transfer and blanks the transfer fields when it has none", () => {
    const base = { headers: ["type"], rows: [["ADM"], ["ER"]] };

    const table = withTransfers(admissions, base, [
      { transferId: 10, admissionId: 1, isFinalDischarge: false, facility: "North" },
      { transferId: 11, admissionId: 1, isFinalDischarge: true },
    ]);

    expect(table.headers).toEqual(["type", ...TRANSFER_HEADERS]);
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0].slice(0, 2)).toEqual(["ADM", 10]);
    expect(table.rows[0][4]).toBe("No");
    expect(table.rows[0][6]).toBe("North");
    expect(table.rows[1].slice(0, 2)).toEqual(["ADM", 11]);
    expect(table.rows[1][4]).toBe("Yes");
    expect(table.rows[2]).toEqual(["ER", ...TRANSFER_HEADERS.map(() => "")]);
  });
});

describe("file formats", () => {
  const table = {
    headers: ["name", "notes"],
    rows: [
      ["Ada", 'said "hi", then\nleft'],
      [null, undefined],
      ["tab\there", 7],
    ],
  };

  it("quotes CSV values that contain commas, quotes or newlines", () => {
    expect(toCsv(table)).toBe(
      ['name,notes', 'Ada,"said ""hi"", then\nleft"', ",", "tab\there,7"].join("\n"),
    );
  });

  it("flattens tabs and newlines for Excel", () => {
    expect(toExcelText(table)).toBe(
      ["name\tnotes", 'Ada\tsaid "hi", then left', "\t", "tab here\t7"].join("\n"),
    );
  });
});
