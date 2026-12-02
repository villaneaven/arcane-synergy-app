import type { SortingState } from "@tanstack/react-table";

import { API_BASE_URL } from "@/lib/api";

/**
 * Exporting admissions: fetch every admission matching the table's filters
 * and sort, turn the visible columns into rows (plus patient fields and,
 * optionally, one row per transfer), and download them as CSV or Excel.
 */

export type ExportField<TData> = {
  header: string;
  value: (row: TData) => unknown;
};

export type ExportTable = { headers: string[]; rows: unknown[][] };

export type ExportFilters = {
  search: string;
  admissionType: string;
  group: string;
  status: string;
  facilityType: string;
  startDate?: Date;
  endDate?: Date;
};

type ExportPatient = {
  firstName?: string;
  lastName?: string;
  mrn?: string;
  group?: string;
  insurance?: string;
  pcp?: string;
  clinic?: string;
};

export type ExportAdmission = { admissionId: string; patient?: ExportPatient };

export type ExportTransfer = {
  transferId?: number;
  admissionId: number;
  admissionDate?: string;
  dischargeDate?: string | null;
  isFinalDischarge?: boolean;
  facilityType?: string | null;
  facility?: string | null;
  type?: string;
  timeOfAdmission?: string | null;
  dx?: string | null;
  notificationSource?: string | null;
  dateNotified?: string;
  dischargeTo?: string | null;
  notes?: string | null;
  lastEditedBy?: string | null;
  lastEditedAt?: string | null;
};

const PATIENT_HEADERS = [
  "patientFirstName",
  "patientLastName",
  "patientMRN",
  "patientGroup",
  "patientInsurance",
  "patientPCP",
  "patientClinic",
];

export const TRANSFER_HEADERS = [
  "transferId",
  "transferAdmissionDate",
  "transferDischargeDate",
  "transferIsFinalDischarge",
  "transferFacilityType",
  "transferFacility",
  "transferType",
  "transferTimeOfAdmission",
  "transferDX",
  "transferNotificationSource",
  "transferDateNotified",
  "transferDischargeTo",
  "transferNotes",
  "transferLastEditedBy",
  "transferLastEditedAt",
];

/** The admissions list's filters and sort, as the export endpoint's query string. */
export function exportQueryParams(filters: ExportFilters, sorting: SortingState) {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.admissionType !== "all") params.set("admissionType", filters.admissionType);
  if (filters.group !== "all") params.set("group", filters.group);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.facilityType !== "all") params.set("facilityType", filters.facilityType);
  if (filters.startDate) params.set("startDate", filters.startDate.toISOString());
  if (filters.endDate) params.set("endDate", filters.endDate.toISOString());
  if (sorting[0]) {
    params.set("sortBy", sorting[0].id);
    params.set("sortDir", sorting[0].desc ? "desc" : "asc");
  }
  return params;
}

async function fetchJson<T>(path: string, query: URLSearchParams, accessToken: string) {
  const response = await fetch(
    `${API_BASE_URL}${path}${query.toString() ? `?${query.toString()}` : ""}`,
    {
      cache: "no-store",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}`);
  }
  return (await response.json()) as T;
}

export function fetchAdmissionsForExport<TData>(
  accessToken: string,
  params: URLSearchParams,
) {
  return fetchJson<TData[]>("/api/admissions/export", params, accessToken);
}

export async function fetchTransfersForExport(
  accessToken: string,
  admissionIds: string[],
) {
  if (admissionIds.length === 0) return [];
  const params = new URLSearchParams();
  admissionIds.forEach((id) => params.append("admissionIds", id));
  return fetchJson<ExportTransfer[]>("/api/transfers/export", params, accessToken);
}

/** One row per admission: the exported columns, then the patient's details. */
export function admissionRows<TData extends ExportAdmission>(
  admissions: TData[],
  fields: ExportField<TData>[],
): ExportTable {
  return {
    headers: [...fields.map((field) => field.header), ...PATIENT_HEADERS],
    rows: admissions.map((admission) => {
      const patient = admission.patient;
      return [
        ...fields.map((field) => field.value(admission)),
        patient?.firstName ?? "",
        patient?.lastName ?? "",
        patient?.mrn ?? "",
        patient?.group ?? "",
        patient?.insurance ?? "",
        patient?.pcp ?? "",
        patient?.clinic ?? "",
      ];
    }),
  };
}

/**
 * Repeats each admission's row once per transfer, with the transfer's fields
 * appended; an admission without transfers keeps one row with those blank.
 * `base.rows` must be in the same order as `admissions`.
 */
export function withTransfers(
  admissions: ExportAdmission[],
  base: ExportTable,
  transfers: ExportTransfer[],
): ExportTable {
  const byAdmission = new Map<string, ExportTransfer[]>();
  for (const transfer of transfers) {
    const key = String(transfer.admissionId);
    byAdmission.set(key, [...(byAdmission.get(key) ?? []), transfer]);
  }

  const rows = admissions.flatMap((admission, index) => {
    const baseValues = base.rows[index];
    const own = byAdmission.get(String(admission.admissionId)) ?? [];

    if (!own.length) {
      return [[...baseValues, ...Array(TRANSFER_HEADERS.length).fill("")]];
    }

    return own.map((transfer) => [
      ...baseValues,
      transfer.transferId ?? "",
      transfer.admissionDate ?? "",
      transfer.dischargeDate ?? "",
      transfer.isFinalDischarge ? "Yes" : "No",
      transfer.facilityType ?? "",
      transfer.facility ?? "",
      transfer.type ?? "",
      transfer.timeOfAdmission ?? "",
      transfer.dx ?? "",
      transfer.notificationSource ?? "",
      transfer.dateNotified ?? "",
      transfer.dischargeTo ?? "",
      transfer.notes ?? "",
      transfer.lastEditedBy ?? "",
      transfer.lastEditedAt ?? "",
    ]);
  });

  return { headers: [...base.headers, ...TRANSFER_HEADERS], rows };
}

function csvValue(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return text.includes(",") || text.includes('"') || text.includes("\n")
    ? `"${text.replace(/"/g, '""')}"`
    : text;
}

export function toCsv({ headers, rows }: ExportTable) {
  return [
    headers.join(","),
    ...rows.map((row) => row.map(csvValue).join(",")),
  ].join("\n");
}

function tsvValue(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\t/g, " ").replace(/\r?\n/g, " ");
}

/** Tab-separated text that Excel opens as a sheet. */
export function toExcelText({ headers, rows }: ExportTable) {
  return [
    headers.join("\t"),
    ...rows.map((row) => row.map(tsvValue).join("\t")),
  ].join("\n");
}

export function downloadFile(content: string, type: string, filename: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
