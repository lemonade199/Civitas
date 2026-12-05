"use client";

import { useMemo, useState } from "react";
import { DEMO_ROLES, type DemoRoleId } from "@/lib/demo/config";
import type {
  DemoAuditRecord,
  DemoDataset,
  DemoTicket,
} from "@/lib/demo/dataset";
import type { AuditChainVerificationResult } from "@/lib/server/audit";
import { getSlaMetrics, PRIORITY_LABELS, STATUS_LABELS } from "@/lib/sla";
import { REPORT_CATEGORIES } from "@/lib/validations/report";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
import { PublicHorizontalBarChart } from "@/components/shared/transparency-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TicketPriority, TicketStatus } from "@/types/database";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  FilePlus2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";

const DEMO_GENESIS_HASH = "0".repeat(64);

function canonicalizeClientJson(value: unknown): string {
  if (value === null || value === undefined || typeof value !== "object") {
    return value === undefined ? "null" : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value
      .map((item) =>
        item === undefined ? "null" : canonicalizeClientJson(item),
      )
      .join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys
    .filter((key) => record[key] !== undefined)
    .map(
      (key) => `${JSON.stringify(key)}:${canonicalizeClientJson(record[key])}`,
    );
  return `{${entries.join(",")}}`;
}

async function sha256HexBrowser(text: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("WEB_CRYPTO_UNAVAILABLE");
  }
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyDemoChainInBrowser(
  ticketId: string,
  entries: DemoAuditRecord[],
): Promise<AuditChainVerificationResult> {
  if (entries.length === 0) {
    return {
      ticketId,
      valid: false,
      totalEvents: 0,
      verifiedEvents: 0,
      firstBrokenSequence: null,
      failureReason: "EMPTY_CHAIN",
      latestSequence: 0,
      latestHash: null,
      entries: [],
    };
  }

  const sorted = [...entries].sort(
    (a, b) => a.sequenceNumber - b.sequenceNumber,
  );
  let rollingPrevHash = DEMO_GENESIS_HASH;
  const checkedEntries: AuditChainVerificationResult["entries"] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const entry = sorted[i];
    const expectedPrevHash = rollingPrevHash;
    const canonical = canonicalizeClientJson({
      ticketId: entry.ticketId,
      actorId: entry.actorId,
      prevHash: expectedPrevHash,
      sequenceNumber: entry.sequenceNumber,
      eventType: entry.eventType,
      payload: entry.payload,
      createdAt: new Date(entry.createdAt).toISOString(),
    });
    const expectedHash = await sha256HexBrowser(canonical);

    let failureReason: AuditChainVerificationResult["entries"][number]["failureReason"] =
      null;
    if (entry.sequenceNumber !== i + 1) {
      failureReason = "SEQUENCE_MISMATCH";
    } else if (i === 0 && entry.prevHash !== DEMO_GENESIS_HASH) {
      failureReason = "GENESIS_MISMATCH";
    } else if (entry.prevHash !== expectedPrevHash) {
      failureReason = "PREV_HASH_MISMATCH";
    } else if (entry.currentHash !== expectedHash) {
      failureReason = "HASH_MISMATCH";
    }

    rollingPrevHash = expectedHash;
    checkedEntries.push({
      id: entry.id,
      sequenceNumber: entry.sequenceNumber,
      eventType: entry.eventType,
      createdAt: entry.createdAt,
      valid: failureReason === null,
      failureReason,
      expectedPrevHash,
      actualPrevHash: entry.prevHash,
      expectedHash,
      actualHash: entry.currentHash,
    });
  }

  const firstBroken = checkedEntries.find((e) => !e.valid) ?? null;
  const last = sorted[sorted.length - 1];

  return {
    ticketId,
    valid: firstBroken === null && checkedEntries.length > 0,
    totalEvents: checkedEntries.length,
    verifiedEvents: checkedEntries.filter((e) => e.valid).length,
    firstBrokenSequence: firstBroken ? firstBroken.sequenceNumber : null,
    failureReason: firstBroken ? firstBroken.failureReason : null,
    latestSequence: last ? last.sequenceNumber : 0,
    latestHash: last ? last.currentHash : null,
    entries: checkedEntries,
  };
}

function classifyDemoReport(
  title: string,
  description: string,
  category: string,
  agencies: DemoDataset["agencies"],
): {
  agencyId: string;
  priority: TicketPriority;
  slaMinutes: number;
  urgencyScore: number;
  keywords: string[];
  reason: string;
} {
  const haystack = `${title} ${description}`.toLowerCase();
  const findAg = (code: string) =>
    agencies.find((a) => a.code === code)?.id ?? agencies[0].id;

  if (haystack.includes("kabel putus") || haystack.includes("lampu lalu lintas")) {
    return {
      agencyId: findAg("DISHUB"),
      priority: "EMERGENCY",
      slaMinutes: 240,
      urgencyScore: 95,
      keywords: ["kabel putus / lampu lalu lintas"],
      reason: "Kata kunci darurat lalu lintas & kelistrikan PJU terdeteksi.",
    };
  }
  if (haystack.includes("jalan amblas") || haystack.includes("jalan berlubang")) {
    return {
      agencyId: findAg("DPU"),
      priority: "HIGH",
      slaMinutes: 1440,
      urgencyScore: 82,
      keywords: ["jalan rusak"],
      reason: "Kata kunci infrastruktur jalan terdeteksi.",
    };
  }
  if (haystack.includes("pohon tumbang") || haystack.includes("sampah")) {
    return {
      agencyId: findAg("DLH"),
      priority: "MEDIUM",
      slaMinutes: 4320,
      urgencyScore: 65,
      keywords: ["kebersihan / pohon"],
      reason: "Kata kunci lingkungan hidup terdeteksi.",
    };
  }

  const fallbackAgency =
    category === "Lalu Lintas & Penerangan"
      ? findAg("DISHUB")
      : category === "Lingkungan & Kebersihan"
        ? findAg("DLH")
        : category === "Ketertiban Umum"
          ? findAg("SATPOL")
          : category === "Layanan Sosial"
            ? findAg("DINSOS")
            : findAg("DPU");

  return {
    agencyId: fallbackAgency,
    priority: "LOW",
    slaMinutes: 10080,
    urgencyScore: 40,
    keywords: [],
    reason: `Klasifikasi default kategori ${category}.`,
  };
}

export function DemoPortalView({
  initialDataset,
  initialVerifications,
}: {
  initialDataset: DemoDataset;
  initialVerifications: Record<string, AuditChainVerificationResult>;
}) {
  const [roleId, setRoleId] = useState<DemoRoleId>("CITIZEN");
  const [tickets, setTickets] = useState<DemoTicket[]>(initialDataset.tickets);
  const [auditLogs, setAuditLogs] = useState<DemoAuditRecord[]>(
    initialDataset.auditLogs,
  );
  const [verifications, setVerifications] = useState<
    Record<string, AuditChainVerificationResult>
  >(initialVerifications);
  const [supportedCodes, setSupportedCodes] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Citizen state
  const [reportTitle, setReportTitle] = useState("");
  const [reportDesc, setReportDesc] = useState("");
  const [reportCategory, setReportCategory] = useState<string>(
    REPORT_CATEGORIES[0],
  );
  const [reportLocation, setReportLocation] = useState("");
  const [reportAnonymous, setReportAnonymous] = useState(false);
  const [selectedTrackCode, setSelectedTrackCode] = useState(
    initialDataset.tickets[0]?.trackingCode ?? "DEMO-2026-001",
  );

  // Officer state
  const [officerStatusFilter, setOfficerStatusFilter] = useState("ALL");
  const [transferTargetMap, setTransferTargetMap] = useState<
    Record<string, string>
  >({});
  const [transferReasonMap, setTransferReasonMap] = useState<
    Record<string, string>
  >({});

  // Admin audit state
  const [selectedAuditTicketId, setSelectedAuditTicketId] = useState(
    initialDataset.tickets.find((t) => t.tamperTestCase)?.id ??
      initialDataset.tickets[0]?.id ??
      "",
  );
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const nowMs = initialDataset.generatedAtMs;
  const agencies = initialDataset.agencies;
  const agencyMap = useMemo(
    () => new Map(agencies.map((a) => [a.id, a])),
    [agencies],
  );
  const activeRole = DEMO_ROLES.find((r) => r.id === roleId) ?? DEMO_ROLES[0];

  const handleResetDemo = () => {
    setTickets(initialDataset.tickets);
    setAuditLogs(initialDataset.auditLogs);
    setVerifications(initialVerifications);
    setSupportedCodes([]);
    setReportTitle("");
    setReportDesc("");
    setReportLocation("");
    setNotice("Dataset simulasi berhasil direset ke kondisi awal (35 tiket).");
  };

  const appendDemoAuditEntry = async (params: {
    ticketId: string;
    trackingCode: string;
    sequenceNumber: number;
    eventType: string;
    actorId: string | null;
    createdAt: string;
    payloadExtra?: Record<string, unknown>;
  }) => {
    const existingChain = auditLogs
      .filter((l) => l.ticketId === params.ticketId)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    const prevHash =
      existingChain.length > 0
        ? existingChain[existingChain.length - 1].currentHash
        : DEMO_GENESIS_HASH;
    const payload: Record<string, unknown> = {
      trackingCode: params.trackingCode,
      sequence: params.sequenceNumber,
      eventType: params.eventType,
      ...(params.payloadExtra ?? {}),
    };

    let currentHash = DEMO_GENESIS_HASH;
    if (typeof crypto !== "undefined" && crypto.subtle) {
      try {
        const canonical = canonicalizeClientJson({
          ticketId: params.ticketId,
          actorId: params.actorId,
          prevHash,
          sequenceNumber: params.sequenceNumber,
          eventType: params.eventType,
          payload,
          createdAt: new Date(params.createdAt).toISOString(),
        });
        currentHash = await sha256HexBrowser(canonical);
      } catch {
        setNotice(
          "Verifikasi SHA-256 browser memerlukan konteks aman (HTTPS atau localhost).",
        );
      }
    }

    const newRecord: DemoAuditRecord = {
      id: `demo-aud-live-${params.trackingCode}-${params.sequenceNumber}`,
      ticketId: params.ticketId,
      sequenceNumber: params.sequenceNumber,
      eventType: params.eventType,
      payload,
      actorId: params.actorId,
      prevHash,
      currentHash,
      createdAt: params.createdAt,
    };

    const nextChain = [...existingChain, newRecord];
    setAuditLogs((prev) => [...prev, newRecord]);

    if (typeof crypto !== "undefined" && crypto.subtle) {
      const nextVerification = await verifyDemoChainInBrowser(
        params.ticketId,
        nextChain,
      );
      setVerifications((prev) => ({
        ...prev,
        [params.ticketId]: nextVerification,
      }));
    }
  };

  const handleCreateDemoReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportTitle.trim().length < 8 || reportDesc.trim().length < 15) {
      setNotice("Isi judul (min 8 karakter) dan deskripsi (min 15 karakter).");
      return;
    }

    const triage = classifyDemoReport(
      reportTitle,
      reportDesc,
      reportCategory,
      agencies,
    );
    const nextIdx = tickets.length + 1;
    const code = `DEMO-2026-${String(nextIdx).padStart(3, "0")}`;
    const createdIso = new Date(nowMs).toISOString();
    const deadlineIso = new Date(
      nowMs + triage.slaMinutes * 60_000,
    ).toISOString();
    const newId = `demo-live-${nextIdx}`;

    const newTicket: DemoTicket = {
      id: newId,
      trackingCode: code,
      title: reportTitle.trim(),
      description: reportDesc.trim(),
      category: reportCategory,
      locationText: reportLocation.trim() || "Lokasi Simulasi, Kel. Pleburan",
      priority: triage.priority,
      status: "NEW",
      urgencyScore: triage.urgencyScore,
      triageReason: triage.reason,
      matchedKeywords: triage.keywords,
      agencyId: triage.agencyId,
      isAnonymous: reportAnonymous,
      hasEvidence: false,
      slaDurationMinutes: triage.slaMinutes,
      slaDeadline: deadlineIso,
      isEscalated: false,
      escalationReason: null,
      transferCount: 0,
      supportCount: 1,
      createdAt: createdIso,
      updatedAt: createdIso,
      completedAt: null,
      tamperTestCase: false,
      events: [
        {
          id: `evt-${code}-1`,
          sequenceNumber: 1,
          eventType: "TICKET_CREATED",
          actorId: null,
          actorName: reportAnonymous ? "Pelapor Anonim" : "Pelapor Demo",
          publicNote: "Laporan simulasi dibuat di Portal Demo.",
          internalNote: null,
          createdAt: createdIso,
        },
      ],
    };

    setTickets((prev) => [newTicket, ...prev]);
    await appendDemoAuditEntry({
      ticketId: newId,
      trackingCode: code,
      sequenceNumber: 1,
      eventType: "TICKET_CREATED",
      actorId: null,
      createdAt: createdIso,
      payloadExtra: { category: reportCategory, priority: triage.priority },
    });
    setSelectedTrackCode(code);
    setReportTitle("");
    setReportDesc("");
    setReportLocation("");
    setNotice(
      `Laporan simulasi ${code} dibuat dan diklasifikasikan ke ${agencyMap.get(triage.agencyId)?.name ?? "-"} (${PRIORITY_LABELS[triage.priority]}).`,
    );
  };

  const handleSupportDemoTicket = (code: string) => {
    if (supportedCodes.includes(code)) return;
    setSupportedCodes((prev) => [...prev, code]);
    setTickets((prev) =>
      prev.map((t) =>
        t.trackingCode === code ? { ...t, supportCount: t.supportCount + 1 } : t,
      ),
    );
  };

  const handleOfficerStatus = async (
    ticketId: string,
    nextStatus: TicketStatus,
  ) => {
    const targetTicket = tickets.find((t) => t.id === ticketId);
    if (!targetTicket) return;

    const stamp = new Date(nowMs).toISOString();
    const seq = targetTicket.events.length + 1;
    const eventType =
      nextStatus === "ACCEPTED"
        ? "TICKET_RECEIVED"
        : nextStatus === "COMPLETED"
          ? "COMPLETED"
          : "STATUS_CHANGED";

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: nextStatus,
          updatedAt: stamp,
          completedAt: nextStatus === "COMPLETED" ? stamp : t.completedAt,
          events: [
            ...t.events,
            {
              id: `evt-${t.trackingCode}-${seq}`,
              sequenceNumber: seq,
              eventType,
              actorId: "demo-officer",
              actorName: activeRole.label,
              publicNote: `Status diubah menjadi ${STATUS_LABELS[nextStatus]} (simulasi).`,
              internalNote: "Aksi simulasi Officer Demo.",
              createdAt: stamp,
            },
          ],
        };
      }),
    );
    await appendDemoAuditEntry({
      ticketId: targetTicket.id,
      trackingCode: targetTicket.trackingCode,
      sequenceNumber: seq,
      eventType,
      actorId: "demo-officer",
      createdAt: stamp,
      payloadExtra: { status: nextStatus },
    });
    setNotice(
      `Status tiket diperbarui menjadi ${STATUS_LABELS[nextStatus]} dalam memori demo.`,
    );
  };

  const handleOfficerTransfer = async (ticket: DemoTicket) => {
    const toAgencyId = transferTargetMap[ticket.id];
    const reason = (transferReasonMap[ticket.id] ?? "").trim();
    if (!toAgencyId || toAgencyId === ticket.agencyId) {
      setNotice("Pilih instansi tujuan yang berbeda.");
      return;
    }
    if (reason.length < 5) {
      setNotice("Alasan pengalihan minimal 5 karakter.");
      return;
    }
    const stamp = new Date(nowMs).toISOString();
    const targetName = agencyMap.get(toAgencyId)?.name ?? toAgencyId;
    const seq = ticket.events.length + 1;
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticket.id) return t;
        // Notice: slaDeadline and slaDurationMinutes are NEVER reset on transfer!
        return {
          ...t,
          agencyId: toAgencyId,
          transferCount: t.transferCount + 1,
          updatedAt: stamp,
          events: [
            ...t.events,
            {
              id: `evt-${t.trackingCode}-${seq}`,
              sequenceNumber: seq,
              eventType: "TRANSFERRED",
              actorId: "demo-officer",
              actorName: activeRole.label,
              publicNote: `Dialihkan ke ${targetName}. Alasan: ${reason}`,
              internalNote: "Transfer tanpa reset SLA.",
              createdAt: stamp,
            },
          ],
        };
      }),
    );
    await appendDemoAuditEntry({
      ticketId: ticket.id,
      trackingCode: ticket.trackingCode,
      sequenceNumber: seq,
      eventType: "TRANSFERRED",
      actorId: "demo-officer",
      createdAt: stamp,
      payloadExtra: { toAgencyId },
    });
    setNotice(
      `Tiket ${ticket.trackingCode} dialihkan ke ${targetName}. Batas SLA asli tetap dipertahankan.`,
    );
  };

  const handleVerifyDemoChain = async (ticketId: string) => {
    setVerifyingId(ticketId);
    try {
      const chain = auditLogs.filter((l) => l.ticketId === ticketId);
      const result = await verifyDemoChainInBrowser(ticketId, chain);
      setVerifications((prev) => ({ ...prev, [ticketId]: result }));
    } catch {
      setNotice(
        "Verifikasi Web Crypto SHA-256 tidak tersedia pada konteks HTTP non-HTTPS ini.",
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const trackedTicket =
    tickets.find((t) => t.trackingCode === selectedTrackCode) ?? tickets[0];

  const officerTickets = useMemo(() => {
    if (!activeRole.agencyId) return [];
    return tickets.filter((t) => {
      if (t.agencyId !== activeRole.agencyId) return false;
      if (officerStatusFilter === "ALL") return true;
      if (officerStatusFilter === "OVERDUE") {
        return getSlaMetrics(t, nowMs, "CALENDAR").health === "OVERDUE";
      }
      return t.status === officerStatusFilter;
    });
  }, [tickets, activeRole.agencyId, officerStatusFilter, nowMs]);

  const agencySummaryChart = useMemo(
    () =>
      agencies.map((ag) => ({
        label: ag.code,
        value: tickets.filter((t) => t.agencyId === ag.id).length,
        colorClass: "bg-primary",
      })),
    [agencies, tickets],
  );

  const selectedAuditTicket =
    tickets.find((t) => t.id === selectedAuditTicketId) ?? tickets[0];
  const selectedAuditVerification = selectedAuditTicket
    ? verifications[selectedAuditTicket.id]
    : undefined;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      {/* Isolated Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">MODE SIMULASI TERISOLASI — DATA DEMO</Badge>
            <span className="text-xs font-medium text-muted-foreground">
              {tickets.length} tiket simulasi • {agencies.length} instansi • 0
              dampak ke database produksi
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Gunakan pengalih peran di bawah untuk mensimulasikan alur Warga,
            Petugas Instansi, dan Administrator beserta verifikasi audit
            SHA-256.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleResetDemo}>
          <RotateCcw className="h-4 w-4" />
          Reset Data Demo
        </Button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm text-primary"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Role Switcher */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Role Switcher Lingkungan Demo</CardTitle>
          <CardDescription>
            Peran aktif:{" "}
            <span className="font-semibold text-foreground">
              {activeRole.label}
            </span>{" "}
            — {activeRole.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {DEMO_ROLES.map((item) => {
            const active = item.id === roleId;
            return (
              <Button
                key={item.id}
                type="button"
                variant={active ? "default" : "outline"}
                size="sm"
                aria-pressed={active}
                onClick={() => setRoleId(item.id)}
              >
                {item.label}
              </Button>
            );
          })}
        </CardContent>
      </Card>

      {/* CITIZEN VIEW */}
      {activeRole.role === "CITIZEN" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FilePlus2 className="h-4 w-4 text-primary" />
                  Simulasi Kirim Laporan Warga
                </CardTitle>
                <CardDescription>
                  Menguji Smart Triage otomatis dan pembuatan kode pelacakan
                  simulasi tanpa login.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateDemoReport} className="space-y-3">
                  <div>
                    <label
                      htmlFor="demo-title"
                      className="mb-1 block text-xs font-medium"
                    >
                      Judul Laporan
                    </label>
                    <Input
                      id="demo-title"
                      value={reportTitle}
                      onChange={(e) => setReportTitle(e.target.value)}
                      placeholder="Contoh: Kabel putus dekat sekolah"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="demo-cat"
                      className="mb-1 block text-xs font-medium"
                    >
                      Kategori
                    </label>
                    <select
                      id="demo-cat"
                      value={reportCategory}
                      onChange={(e) => setReportCategory(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {REPORT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="demo-loc"
                      className="mb-1 block text-xs font-medium"
                    >
                      Lokasi
                    </label>
                    <Input
                      id="demo-loc"
                      value={reportLocation}
                      onChange={(e) => setReportLocation(e.target.value)}
                      placeholder="Jl. Pahlawan, Kel. Pleburan"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="demo-desc"
                      className="mb-1 block text-xs font-medium"
                    >
                      Deskripsi Masalah
                    </label>
                    <textarea
                      id="demo-desc"
                      rows={3}
                      value={reportDesc}
                      onChange={(e) => setReportDesc(e.target.value)}
                      placeholder="Jelaskan kondisi di lapangan minimal 15 karakter..."
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={reportAnonymous}
                      onChange={(e) => setReportAnonymous(e.target.checked)}
                    />
                    Kirim sebagai laporan anonim
                  </label>
                  <Button type="submit" className="w-full">
                    Simulasikan Kirim Laporan
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Sebaran Tiket Demo per Instansi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PublicHorizontalBarChart
                  data={agencySummaryChart}
                  ariaLabel="Sebaran tiket demo per instansi"
                />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Pelacakan Tiket Simulasi ({tickets.length} Tiket)
                </CardTitle>
                <CardDescription>
                  Pilih tiket untuk melihat detail SLA, riwayat event, dan
                  dukungan warga.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label
                    htmlFor="demo-track-select"
                    className="mb-1 block text-xs font-medium"
                  >
                    Pilih Kode Tiket Demo
                  </label>
                  <select
                    id="demo-track-select"
                    value={trackedTicket?.trackingCode ?? ""}
                    onChange={(e) => setSelectedTrackCode(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {tickets.map((t) => (
                      <option key={t.id} value={t.trackingCode}>
                        {t.trackingCode} — {t.title} ({STATUS_LABELS[t.status]})
                      </option>
                    ))}
                  </select>
                </div>

                {trackedTicket && (
                  <div className="space-y-3 rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-primary">
                        {trackedTicket.trackingCode}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={trackedTicket.status} />
                        <PriorityBadge priority={trackedTicket.priority} />
                        <SlaBadge
                          ticket={trackedTicket}
                          nowMs={nowMs}
                          slaMode="CALENDAR"
                        />
                        {trackedTicket.isAnonymous && (
                          <Badge variant="outline">Anonim</Badge>
                        )}
                      </div>
                    </div>
                    <h3 className="font-semibold">{trackedTicket.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {trackedTicket.description}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Instansi:{" "}
                      <span className="font-medium text-foreground">
                        {agencyMap.get(trackedTicket.agencyId)?.name ?? "-"}
                      </span>{" "}
                      • Pengalihan: {trackedTicket.transferCount}x • Triage:{" "}
                      {trackedTicket.triageReason}
                    </p>
                    <div className="flex items-center justify-between border-t pt-3">
                      <span className="text-xs text-muted-foreground">
                        {trackedTicket.supportCount} warga mendukung laporan ini
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={supportedCodes.includes(
                          trackedTicket.trackingCode,
                        )}
                        onClick={() =>
                          handleSupportDemoTicket(trackedTicket.trackingCode)
                        }
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {supportedCodes.includes(trackedTicket.trackingCode)
                          ? "Sudah Didukung"
                          : "Dukung Laporan"}
                      </Button>
                    </div>
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-xs font-semibold">
                        Timeline Publik ({trackedTicket.events.length} Event)
                      </p>
                      {trackedTicket.events.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded bg-muted/40 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between font-medium">
                            <span>
                              #{ev.sequenceNumber} • {ev.eventType}
                            </span>
                            <span className="text-muted-foreground">
                              {ev.actorName}
                            </span>
                          </div>
                          {ev.publicNote && (
                            <p className="mt-0.5 text-muted-foreground">
                              {ev.publicNote}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* OFFICER VIEW */}
      {activeRole.role === "OFFICER" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Inbox Petugas:{" "}
                  {agencyMap.get(activeRole.agencyId ?? "")?.name ?? "-"}
                </CardTitle>
                <CardDescription>
                  Menampilkan hanya tiket milik instansi Anda (isolasi
                  kewenangan instansi). Pengalihan tidak pernah me-reset SLA.
                </CardDescription>
              </div>
              <select
                aria-label="Filter status tiket petugas"
                value={officerStatusFilter}
                onChange={(e) => setOfficerStatusFilter(e.target.value)}
                className="flex h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Status</option>
                <option value="NEW">Baru</option>
                <option value="ACCEPTED">Diterima</option>
                <option value="IN_PROGRESS">Diproses</option>
                <option value="COMPLETED">Selesai</option>
                <option value="OVERDUE">Terlambat SLA</option>
              </select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {officerTickets.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tidak ada tiket untuk filter ini.
              </p>
            ) : (
              officerTickets.map((ticket) => {
                const sla = getSlaMetrics(ticket, nowMs, "CALENDAR");
                return (
                  <div
                    key={ticket.id}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-primary">
                          {ticket.trackingCode}
                        </span>
                        <h3 className="text-sm font-semibold">{ticket.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          {ticket.locationText} • {sla.countdownText}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={ticket.status} />
                        <PriorityBadge priority={ticket.priority} />
                        <SlaBadge
                          ticket={ticket}
                          nowMs={nowMs}
                          slaMode="CALENDAR"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                      {ticket.status === "NEW" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            handleOfficerStatus(ticket.id, "ACCEPTED")
                          }
                        >
                          Terima Tiket
                        </Button>
                      )}
                      {ticket.status === "ACCEPTED" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            handleOfficerStatus(ticket.id, "IN_PROGRESS")
                          }
                        >
                          Mulai Proses
                        </Button>
                      )}
                      {ticket.status === "IN_PROGRESS" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          onClick={() =>
                            handleOfficerStatus(ticket.id, "COMPLETED")
                          }
                        >
                          Selesaikan Tiket
                        </Button>
                      )}
                      {ticket.status !== "COMPLETED" &&
                        ticket.status !== "REJECTED" && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Tujuan pengalihan ${ticket.trackingCode}`}
                              value={transferTargetMap[ticket.id] ?? ""}
                              onChange={(e) =>
                                setTransferTargetMap((prev) => ({
                                  ...prev,
                                  [ticket.id]: e.target.value,
                                }))
                              }
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="">Alihkan ke instansi...</option>
                              {agencies
                                .filter((a) => a.id !== ticket.agencyId)
                                .map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.name}
                                  </option>
                                ))}
                            </select>
                            <Input
                              value={transferReasonMap[ticket.id] ?? ""}
                              onChange={(e) =>
                                setTransferReasonMap((prev) => ({
                                  ...prev,
                                  [ticket.id]: e.target.value,
                                }))
                              }
                              placeholder="Alasan pengalihan..."
                              className="h-8 w-44 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleOfficerTransfer(ticket)}
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              Alihkan
                            </Button>
                          </div>
                        )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* ADMIN VIEW */}
      {activeRole.role === "ADMIN" && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Total Tiket Demo</CardDescription>
                <CardTitle className="text-2xl">{tickets.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Tiket Terlambat SLA</CardDescription>
                <CardTitle className="text-2xl text-destructive">
                  {
                    tickets.filter(
                      (t) =>
                        getSlaMetrics(t, nowMs, "CALENDAR").health ===
                        "OVERDUE",
                    ).length
                  }
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Rantai Audit Valid</CardDescription>
                <CardTitle className="text-2xl text-sla-safe">
                  {Object.values(verifications).filter((v) => v.valid).length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Rantai Terdeteksi Manipulasi</CardDescription>
                <CardTitle className="text-2xl text-destructive">
                  {Object.values(verifications).filter((v) => !v.valid).length}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Verifikasi Integritas Audit Trail SHA-256 (Demo)
              </CardTitle>
              <CardDescription>
                Tiket{" "}
                <span className="font-mono font-semibold text-foreground">
                  DEMO-2026-014
                </span>{" "}
                disiapkan sebagai kasus uji terkontrol dengan payload event #2
                dimodifikasi tanpa pembaruan hash.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[260px] flex-1">
                  <label
                    htmlFor="demo-audit-select"
                    className="mb-1 block text-xs font-medium"
                  >
                    Pilih Tiket untuk Verifikasi Hash Chain
                  </label>
                  <select
                    id="demo-audit-select"
                    value={selectedAuditTicket?.id ?? ""}
                    onChange={(e) => setSelectedAuditTicketId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {tickets.map((t) => {
                      const v = verifications[t.id];
                      return (
                        <option key={t.id} value={t.id}>
                          {t.trackingCode} — {t.title}{" "}
                          {t.tamperTestCase ? "[Kasus Uji Manipulasi]" : ""}{" "}
                          {v ? (v.valid ? "(Valid)" : "(Rusak)") : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {selectedAuditTicket && (
                  <Button
                    type="button"
                    disabled={verifyingId === selectedAuditTicket.id}
                    onClick={() => handleVerifyDemoChain(selectedAuditTicket.id)}
                  >
                    {verifyingId === selectedAuditTicket.id
                      ? "Memverifikasi..."
                      : "Verify Integrity (SHA-256)"}
                  </Button>
                )}
              </div>

              {selectedAuditVerification && (
                <div
                  role="status"
                  className={`rounded-lg border p-4 text-sm ${
                    selectedAuditVerification.valid
                      ? "border-sla-safe/40 bg-sla-safe/10"
                      : "border-destructive/40 bg-destructive/10"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {selectedAuditVerification.valid ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-sla-safe" />
                        <span>
                          Rantai Hash Valid (
                          {selectedAuditVerification.verifiedEvents}/
                          {selectedAuditVerification.totalEvents} event
                          terverifikasi)
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 text-destructive" />
                        <span>
                          {selectedAuditVerification.failureReason === "EMPTY_CHAIN"
                            ? "Belum ada event audit tercatat untuk tiket ini (EMPTY_CHAIN)"
                            : `Manipulasi Terdeteksi pada Sequence #${selectedAuditVerification.firstBrokenSequence ?? "-"} (${selectedAuditVerification.failureReason ?? "UNKNOWN"})`}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Seq</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead>prev_hash</TableHead>
                          <TableHead>current_hash</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedAuditVerification.entries.map((entry) => (
                          <TableRow key={entry.id}>
                            <TableCell className="font-mono">
                              #{entry.sequenceNumber}
                            </TableCell>
                            <TableCell>{entry.eventType}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {entry.actualPrevHash.slice(0, 12)}…
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {entry.actualHash.slice(0, 12)}…
                            </TableCell>
                            <TableCell>
                              {entry.valid ? (
                                <Badge variant="safe">VALID</Badge>
                              ) : (
                                <Badge variant="overdue">
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  {entry.failureReason}
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
