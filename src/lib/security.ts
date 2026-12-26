import { API_BASE_URL } from "@/lib/api";

export type TargetKind = "lab" | "website" | "client" | "network" | "device";

export type SecurityTarget = {
  number: number;
  name: string;
  kind: TargetKind;
  address: string;
  reference?: string;
  starts?: string;
  ends?: string;
};

export type ScanState = {
  running: boolean;
  target: number | null;
  name: string;
  message: string;
};

export type SecurityOverview = {
  targets: SecurityTarget[];
  scan: ScanState;
  nmap: boolean;
};

export type SecurityFinding = {
  number: number;
  severity: "high" | "medium" | "low" | "info";
  title: string;
  why: string;
  fix: string;
  detail: string;
};

export type ScanResult = {
  target: number;
  name: string;
  finished: string;
  findings: SecurityFinding[];
};

export type NewTarget = {
  name: string;
  kind: "lab" | "website" | "client";
  address: string;
  permission: boolean;
  reference: string;
  starts: string;
  ends: string;
};

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/security${path}`, {
      method,
      // The backend only accepts requests that carry this header.
      headers: { "Content-Type": "application/json", "X-April-Client": "gui" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("JARVIS's backend is not running.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.",
    );
  }
  return data as T;
}

export const getSecurity = () => request<SecurityOverview>("");
export const addTarget = (target: NewTarget) =>
  request<SecurityTarget>("/targets", "POST", target);
export const addNetwork = (name: string, permission: boolean) =>
  request<SecurityTarget>("/networks", "POST", { name, permission });
export const removeTarget = (number: number) => request(`/targets/${number}`, "DELETE");
export const startScan = (number: number, confirmed: boolean) =>
  request<ScanState>(`/scans/${number}`, "POST", { confirmed });
export const stopScan = () => request<ScanState>("/scans", "DELETE");
export const getResult = (number: number) => request<ScanResult>(`/results/${number}`);
export const saveReport = (number: number) =>
  request<{ path: string }>(`/reports/${number}`, "POST");
