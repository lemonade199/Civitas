export type DemoRoleId =
  | "CITIZEN"
  | "OFFICER_DISHUB"
  | "OFFICER_DPU"
  | "OFFICER_DLH"
  | "ADMIN";

export interface DemoRoleOption {
  id: DemoRoleId;
  label: string;
  role: "CITIZEN" | "OFFICER" | "ADMIN";
  agencyId: string | null;
  description: string;
}

export const DEMO_ROLES: DemoRoleOption[] = [
  {
    id: "CITIZEN",
    label: "Warga (Publik)",
    role: "CITIZEN",
    agencyId: null,
    description: "Kirim laporan, lacak status, lihat transparansi",
  },
  {
    id: "OFFICER_DISHUB",
    label: "Petugas Dishub",
    role: "OFFICER",
    agencyId: "demo-ag-dishub",
    description: "Kelola tiket Dinas Perhubungan",
  },
  {
    id: "OFFICER_DPU",
    label: "Petugas Dinas PU",
    role: "OFFICER",
    agencyId: "demo-ag-dpu",
    description: "Kelola tiket Dinas Pekerjaan Umum",
  },
  {
    id: "OFFICER_DLH",
    label: "Petugas DLH",
    role: "OFFICER",
    agencyId: "demo-ag-dlh",
    description: "Kelola tiket Dinas Lingkungan Hidup",
  },
  {
    id: "ADMIN",
    label: "Administrator",
    role: "ADMIN",
    agencyId: null,
    description: "Pantau SLA lintas instansi, eskalasi & audit SHA-256",
  },
];

export function isDemoModeEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.ENABLE_DEMO_MODE === "true") {
    return true;
  }
  if (env.ENABLE_DEMO_MODE === "false") {
    return false;
  }
  return env.NODE_ENV !== "production";
}
