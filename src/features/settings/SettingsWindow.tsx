// The Settings window. From top to bottom:
//
//   Profile ........... who's signed in here, or a button to set one up
//   Your things ....... Favorites, My schedule, Import schedule, Saved reports
//   Preferences ....... welcome window at start, 3D floor plan on route start
//   This device ....... recent searches, the offline map, the server
//   Reset app ......... erase everything this app saved on this device
//
// Most rows just open another window. Opening one replaces this one (only
// one window shows at a time), and each has its own way back.

import { useEffect, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronRight,
  FileUp,
  Flag,
  Star,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import w from "../../components/Window.module.css";
import { STORAGE_KEYS } from "../../config/storageKeys";
import { useConfirmStep } from "../../hooks/useConfirmStep";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { cx } from "../../lib/cx";
import { countLabel } from "../../lib/format";
import { isOfflineMapSaved, saveOfflineMapAgain } from "../../lib/offlineMapCache";
import { checkServer } from "../../lib/serverSync";
import { readStorage, removeStorage, writeStorage } from "../../lib/storage";
import { useFavoritesStore } from "../../store/favoritesStore";
import { useModalStore, type ModalType } from "../../store/modalStore";
import { useMyScheduleStore } from "../../store/myScheduleStore";
import { useProfileStore } from "../../store/profileStore";
import { useQueryStore } from "../../store/queryStore";
import { useReportsStore } from "../../store/reportsStore";
import { useSettingsStore } from "../../store/settingsStore";
import { showToast } from "../../store/toastStore";
import ProfileCodeCard from "../profile/ProfileCodeCard";
import s from "./Settings.module.css";

export default function SettingsWindow() {
  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Settings</h2>
      </header>
      <ProfileSection />
      <YourThingsSection />
      <PreferencesSection />
      <DeviceSection />
      <ResetSection />
    </div>
  );
}

// ---------- Profile ----------

function ProfileSection() {
  const profile = useProfileStore((state) => state.profile);
  const openModal = useModalStore((state) => state.openModal);
  // Changes made on this device that haven't reached the server yet.
  const favoritesUnsynced = useFavoritesStore((state) => state.unsynced);
  const scheduleUnsynced = useMyScheduleStore((state) => state.unsynced);
  const waitingToSync = favoritesUnsynced || scheduleUnsynced;

  if (!profile) {
    return (
      <section className={w.section} aria-label="Profile">
        <h3 className={w.sectionTitle}>Profile</h3>
        <p className={w.notice}>
          Your favorites and schedule are saved on this device only. Set up a profile to have them on every
          device.
        </p>
        <div className={w.actions}>
          <button type="button" className={w.primaryButton} onClick={() => openModal("setUpProfile")}>
            <UserRound size={18} aria-hidden />
            Set up profile
          </button>
        </div>
      </section>
    );
  }

  // "BS Computer Science · Year 3", leaving out what wasn't given.
  const details = [profile.program, profile.yearLevel ? `Year ${profile.yearLevel}` : "", profile.studentId]
    .filter((part) => part !== "")
    .join(" · ");

  return (
    <section className={w.section} aria-label="Profile">
      <h3 className={w.sectionTitle}>Profile</h3>
      <div className={s.profileRow}>
        <span className={s.avatar} aria-hidden>
          {profile.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className={w.rowText}>
          <span className={w.rowTitle}>{profile.name}</span>
          {details && <span className={w.rowDetail}>{details}</span>}
          {waitingToSync && <span className={w.rowDetail}>Changes waiting to sync</span>}
        </span>
        <button type="button" className={w.textButton} onClick={() => openModal("setUpProfile")}>
          Edit
        </button>
      </div>
      <ProfileCodeCard code={profile.code} />
    </section>
  );
}

// ---------- Favorites, schedule, reports ----------

// One row that opens another window. The icon is passed in as a component;
// it's renamed to Icon because JSX needs components to start with a capital.
function LinkRow({ icon: Icon, title, detail, opens }: { icon: LucideIcon; title: string; detail: string; opens: ModalType }) {
  const openModal = useModalStore((state) => state.openModal);
  return (
    <li className={w.row}>
      <button type="button" className={w.rowMain} onClick={() => openModal(opens)}>
        <Icon size={20} className={w.rowIcon} aria-hidden />
        <span className={w.rowText}>
          <span className={w.rowTitle}>{title}</span>
          <span className={w.rowDetail}>{detail}</span>
        </span>
        <ChevronRight size={18} className={s.chevron} aria-hidden />
      </button>
    </li>
  );
}

function YourThingsSection() {
  const favoriteCount = useFavoritesStore((state) => state.items.length);
  const classCount = useMyScheduleStore((state) => state.classes.length);
  const reports = useReportsStore((state) => state.reports);
  const waitingReports = reports.filter((report) => report.status === "waiting").length;

  return (
    <section className={w.section} aria-label="Your things">
      <h3 className={w.sectionTitle}>Your things</h3>
      <ul className={w.list}>
        <LinkRow icon={Star} title="Favorites" detail={countLabel(favoriteCount, "place")} opens="favorites" />
        <LinkRow
          icon={CalendarDays}
          title="My schedule"
          detail={classCount === 0 ? "Not imported yet" : countLabel(classCount, "class", "classes")}
          opens="mySchedule"
        />
        <LinkRow
          icon={FileUp}
          title="Import schedule"
          detail="Paste your study load to find your rooms"
          opens="importSchedule"
        />
        <LinkRow
          icon={Flag}
          title="Saved reports"
          detail={
            waitingReports > 0
              ? `${countLabel(reports.length, "report")}, ${waitingReports} waiting to send`
              : countLabel(reports.length, "report")
          }
          opens="savedReports"
        />
      </ul>
    </section>
  );
}

// ---------- Switches ----------

/** An on/off switch: a real checkbox underneath, styled as a switch. */
function Switch({ label, detail, checked, onChange }: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={s.switchRow}>
      <span className={w.rowText}>
        <span className={w.rowTitle}>{label}</span>
        <span className={w.rowDetail}>{detail}</span>
      </span>
      {/* role="switch" makes screen readers say "on" and "off". */}
      <input
        type="checkbox"
        role="switch"
        className={s.switch}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function PreferencesSection() {
  const autoOpenFloorPlan = useSettingsStore((state) => state.autoOpenFloorPlan);
  const setAutoOpenFloorPlan = useSettingsStore((state) => state.setAutoOpenFloorPlan);
  // The welcome window's own "don't show again" choice, saved on this device.
  const [showWelcome, setShowWelcome] = useState(readStorage(STORAGE_KEYS.hideWelcome) !== "true");

  function handleShowWelcome(checked: boolean) {
    setShowWelcome(checked);
    if (checked) removeStorage(STORAGE_KEYS.hideWelcome);
    else writeStorage(STORAGE_KEYS.hideWelcome, "true");
  }

  return (
    <section className={w.section} aria-label="Preferences">
      <h3 className={w.sectionTitle}>Preferences</h3>
      <Switch
        label="Welcome window"
        detail="Show it each time the app opens"
        checked={showWelcome}
        onChange={handleShowWelcome}
      />
      <Switch
        label="3D floor plan on route start"
        detail="Open it as soon as you start a route to a room"
        checked={autoOpenFloorPlan}
        onChange={setAutoOpenFloorPlan}
      />
    </section>
  );
}

// ---------- This device ----------

type ServerState = "checking" | "up" | "down";

/** What the server row says in each state. */
const SERVER_STATUS_TEXT: Record<ServerState, string> = {
  checking: "Checking…",
  up: "Connected. Profiles and reports sync.",
  down: "Can't reach it. Changes wait on this device and sync later.",
};

/** One "name: status [button]" line. */
function StatusRow({ title, status, children }: { title: string; status: string; children?: ReactNode }) {
  return (
    <div className={s.statusRow}>
      <span className={w.rowText}>
        <span className={w.rowTitle}>{title}</span>
        <span className={w.rowDetail}>{status}</span>
      </span>
      {children}
    </div>
  );
}

function DeviceSection() {
  const recentCount = useQueryStore((state) => state.recentSearches.length);
  const clearRecentSearches = useQueryStore((state) => state.clearRecentSearches);
  const isOnline = useOnlineStatus();
  const [mapSaved, setMapSaved] = useState(isOfflineMapSaved());
  const [isSavingMap, setIsSavingMap] = useState(false);
  const [server, setServer] = useState<ServerState>("checking");

  // Ask the server how it is when the window opens, and again when the
  // connection comes back.
  useEffect(() => {
    setServer("checking");
    checkServer().then((isUp) => setServer(isUp ? "up" : "down"));
  }, [isOnline]);

  async function handleSaveMap() {
    setIsSavingMap(true);
    const saved = await saveOfflineMapAgain();
    setIsSavingMap(false);
    setMapSaved(saved);
    showToast(saved ? "Offline map saved." : "Some map files couldn't be saved. Try again later.", saved ? "success" : "error");
  }

  return (
    <section className={w.section} aria-label="This device">
      <h3 className={w.sectionTitle}>This device</h3>
      <StatusRow title="Recent searches" status={countLabel(recentCount, "search", "searches")}>
        <button
          type="button"
          className={w.textButton}
          disabled={recentCount === 0}
          onClick={() => {
            clearRecentSearches();
            showToast("Recent searches cleared.", "success");
          }}
        >
          Clear
        </button>
      </StatusRow>
      <StatusRow title="Offline map" status={mapSaved ? "Saved for use without internet" : "Not saved yet"}>
        <button type="button" className={w.textButton} disabled={!isOnline || isSavingMap} onClick={handleSaveMap}>
          {isSavingMap ? "Saving…" : mapSaved ? "Save again" : "Save now"}
        </button>
      </StatusRow>
      <StatusRow title="YourRoute server" status={SERVER_STATUS_TEXT[server]}>
        <span className={cx(s.dot, server === "up" && s.dotUp, server === "down" && s.dotDown)} aria-hidden />
      </StatusRow>
    </section>
  );
}

// ---------- Reset ----------

function ResetSection() {
  const confirm = useConfirmStep();

  function handleReset() {
    if (!confirm.armed) {
      confirm.arm();
      return;
    }
    // Every key the app saves is listed in STORAGE_KEYS, so this erases
    // exactly what the app saved and nothing else on the site.
    for (const key of Object.values(STORAGE_KEYS)) removeStorage(key);
    // A reload starts every store fresh from the (now empty) storage.
    window.location.reload();
  }

  return (
    <section className={w.section} aria-label="Reset app">
      <h3 className={w.sectionTitle}>Reset app</h3>
      <p className={w.note}>
        Erases your favorites, schedule, saved reports, recent searches and settings on this device. Your profile
        on the server isn't deleted, and its code still opens it.
      </p>
      <div className={w.actions}>
        <button type="button" className={cx(w.dangerButton, confirm.armed && w.armed)} onClick={handleReset}>
          {confirm.armed ? "Tap again to erase everything" : "Reset app"}
        </button>
      </div>
    </section>
  );
}
