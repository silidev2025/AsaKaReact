// The Saved reports window: every report sent from this device, newest
// first, with where it stands (from src/data/report-options.json):
//
//   Waiting to send ... no connection yet; it goes by itself later
//   Received .......... the server has it
//   Being reviewed .... the team is looking at it
//   Fixed / Not changed, with the team's note if they wrote one
//
// Opening the window asks the server for the latest statuses.

import { useEffect, useState } from "react";
import { DoorClosed, Flag, RefreshCw } from "lucide-react";
import w from "../../components/Window.module.css";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { cx } from "../../lib/cx";
import { countLabel } from "../../lib/format";
import { REPORT_STATUS_LABELS } from "../../lib/reportOptions";
import { useReportsStore, type ReportStatus, type SavedReport } from "../../store/reportsStore";
import s from "./Reports.module.css";

/** The badge color for each status. */
const STATUS_STYLES: Record<ReportStatus, string | undefined> = {
  waiting: undefined,
  pending: w.badgeBusy,
  reviewing: w.badgeBusy,
  fixed: w.badgeGood,
  rejected: w.badgeBad,
};

/** "Dec 8, 2026", in the phone's own language settings. */
function formatDate(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** "Wrong floor" for a flag, "Missing room in NGE, 4th floor" for a missing room. */
function describe(report: SavedReport) {
  if (report.kind === "wrong-info") return report.problem || "Wrong info";
  const where = [report.buildingName, report.floor].filter(Boolean).join(", ");
  return where ? `Missing room in ${where}` : "Missing room";
}

export default function SavedReportsWindow() {
  const reports = useReportsStore((state) => state.reports);
  const isOnline = useOnlineStatus();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);

  async function refresh() {
    setIsRefreshing(true);
    setRefreshFailed(false);
    try {
      const store = useReportsStore.getState();
      await store.sendWaiting();
      await store.refreshStatuses();
    } catch {
      setRefreshFailed(true);
    } finally {
      setIsRefreshing(false);
    }
  }

  // Get the latest statuses when the window opens (and when back online).
  useEffect(() => {
    if (isOnline) void refresh();
  }, [isOnline]);

  const waiting = reports.filter((report) => report.status === "waiting").length;

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Saved reports</h2>
        <p className={w.subtitle}>
          {reports.length === 0
            ? "Reports you send appear here, so you can see what happened to them."
            : `${countLabel(reports.length, "report")}${waiting > 0 ? `, ${waiting} waiting to send` : ""}.`}
        </p>
      </header>

      {refreshFailed && <p className={w.error}>Couldn't get the latest statuses. Showing the last known ones.</p>}

      {reports.length > 0 && (
        <ul className={w.list}>
          {reports.map((report) => {
            const Icon = report.kind === "missing-room" ? DoorClosed : Flag;
            return (
              <li key={report.clientId} className={cx(w.row, s.reportRow)}>
                <Icon size={20} className={w.rowIcon} aria-hidden />
                <div className={w.rowText}>
                  <span className={w.rowTitle}>{report.subject}</span>
                  <span className={w.rowDetail}>
                    {describe(report)} · {formatDate(report.createdAt)}
                  </span>
                  <span className={cx(w.badge, STATUS_STYLES[report.status])}>
                    {REPORT_STATUS_LABELS[report.status]}
                  </span>
                  {report.reviewerNote && <p className={s.reviewerNote}>“{report.reviewerNote}”</p>}
                </div>
                <button
                  type="button"
                  className={w.textButton}
                  onClick={() => useReportsStore.getState().removeReport(report.clientId)}
                  aria-label={`Remove the report about ${report.subject} from this list`}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {reports.length > 0 && (
        <p className={w.note}>Removing a report only takes it off this list. The team still has it.</p>
      )}

      <div className={w.actions}>
        <button
          type="button"
          className={w.secondaryButton}
          onClick={() => void refresh()}
          disabled={!isOnline || isRefreshing || reports.length === 0}
        >
          <RefreshCw size={16} aria-hidden className={cx(isRefreshing && s.spinning)} />
          {isRefreshing ? "Checking…" : "Check for updates"}
        </button>
      </div>
    </div>
  );
}
