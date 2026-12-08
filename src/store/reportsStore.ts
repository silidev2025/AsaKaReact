// Reports the user sent about wrong or missing information (the
// FlagWrongInfo, ReportMissingRoom and SavedReports features).
//
// A report is saved on this device first, then sent. With no connection it
// stays "waiting" and is sent the next time the app is online (see
// src/hooks/useServerSync.ts). Every report has its own id (clientId), so
// even if one is sent twice, the server keeps only one copy.

import { create } from "zustand";
import { STORAGE_KEYS } from "../config/storageKeys";
import { apiRequest, isOfflineError } from "../lib/api";
import { newClientId } from "../lib/ids";
import { readStoredJson, writeStoredJson } from "../lib/storage";
import { useProfileStore } from "./profileStore";

export type ReportKind = "wrong-info" | "missing-room";
/** "waiting" means not sent yet. The other four come from the server. */
export type ReportStatus = "waiting" | "pending" | "reviewing" | "fixed" | "rejected";

/** What the report windows fill in. */
export type ReportDraft = {
  kind: ReportKind;
  /** The room or building it's about, like "GLE 201". */
  subject: string;
  subjectCategory: "room" | "building";
  /** Wrong info: what's wrong, from report-options.json. */
  problem: string;
  details: string;
  /** Wrong info: what it should say. */
  suggestion: string;
  /** Missing room: which building and floor it's on. */
  buildingName: string;
  floor: string;
};

export type SavedReport = ReportDraft & {
  clientId: string;
  /** When it was written, like "2026-12-08T09:30:00.000Z". */
  createdAt: string;
  status: ReportStatus;
  /** The team's reply, if any. */
  reviewerNote: string;
};

/** What the server sends back about a report (ReportResponse in the backend). */
type ReportAnswer = {
  clientId: string;
  status: ReportStatus;
  reviewerNote: string | null;
};

/** The most reports the server answers about at once (MAX_LOOKUP in ReportService.java). */
const MAX_LOOKUP = 100;

/** Sends one report to the server. */
function sendReport(report: SavedReport) {
  return apiRequest<ReportAnswer>("/api/reports", {
    method: "POST",
    body: {
      clientId: report.clientId,
      kind: report.kind,
      subject: report.subject,
      subjectCategory: report.subjectCategory,
      problem: report.problem,
      details: report.details,
      suggestion: report.suggestion,
      buildingName: report.buildingName,
      floor: report.floor,
      // Lets the team see who reported it, if the user has a profile.
      profileCode: useProfileStore.getState().profile?.code ?? "",
    },
  });
}

type ReportsState = {
  /** Newest first. */
  reports: SavedReport[];

  /**
   * Saves the report and tries to send it. Gives back "sent", or "waiting"
   * when there's no connection. Throws if the server refused it; the window
   * shows why, and the report isn't kept.
   */
  submitReport: (draft: ReportDraft) => Promise<"sent" | "waiting">;
  /** Tries to send every report that is still waiting. */
  sendWaiting: () => Promise<void>;
  /** Asks the server how the sent reports are doing. */
  refreshStatuses: () => Promise<void>;
  /** Forgets a report on this device (the server keeps it). */
  removeReport: (clientId: string) => void;
  /** Saves the list on this device. */
  saveReports: (reports: SavedReport[]) => void;
  /** Copies the server's status and reply into the saved report. */
  updateFromAnswer: (answer: ReportAnswer) => void;
};

export const useReportsStore = create<ReportsState>()((set, get) => ({
  reports: (readStoredJson(STORAGE_KEYS.reports) as SavedReport[] | null) ?? [],

  submitReport: async (draft) => {
    const report: SavedReport = {
      ...draft,
      clientId: newClientId(),
      createdAt: new Date().toISOString(),
      status: "waiting",
      reviewerNote: "",
    };
    get().saveReports([report, ...get().reports]);
    try {
      get().updateFromAnswer(await sendReport(report));
      return "sent";
    } catch (error) {
      if (isOfflineError(error)) return "waiting";
      // Refused (a field too long, say): don't keep it.
      get().removeReport(report.clientId);
      throw error;
    }
  },

  sendWaiting: async () => {
    for (const report of get().reports) {
      if (report.status !== "waiting") continue;
      try {
        get().updateFromAnswer(await sendReport(report));
      } catch {
        // Still not sent: it stays waiting and is tried again next time.
      }
    }
  },

  refreshStatuses: async () => {
    const ids = get()
      .reports.filter((report) => report.status !== "waiting")
      .slice(0, MAX_LOOKUP)
      .map((report) => report.clientId);
    if (ids.length === 0) return;
    const answers = await apiRequest<ReportAnswer[]>(`/api/reports?clientIds=${ids.join(",")}`);
    for (const answer of answers) get().updateFromAnswer(answer);
  },

  removeReport: (clientId) => {
    get().saveReports(get().reports.filter((report) => report.clientId !== clientId));
  },

  saveReports: (reports) => {
    writeStoredJson(STORAGE_KEYS.reports, reports);
    set({ reports });
  },

  updateFromAnswer: (answer) => {
    const reports = get().reports.map((report) =>
      report.clientId === answer.clientId
        ? { ...report, status: answer.status, reviewerNote: answer.reviewerNote ?? "" }
        : report,
    );
    get().saveReports(reports);
  },
}));
