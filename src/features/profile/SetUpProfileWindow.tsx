// The Set up profile window (the SetUpProfile feature).
//
// Without a profile it offers two ways in:
//   New profile ........ fill in the form; the server makes a code
//   I have a code ...... open a profile made on another device
// With a profile it shows the code, the form to edit it, and two ways out:
//   Remove from this device ... this device stops using it (the server keeps it)
//   Delete profile ............ deleted on the server, for every device
//
// A profile needs the server, so this window is the one place where being
// offline stops something. Favorites and the schedule still work without
// one; they just stay on this device.

import { useState, type FormEvent } from "react";
import w from "../../components/Window.module.css";
import { useConfirmStep } from "../../hooks/useConfirmStep";
import { cx } from "../../lib/cx";
import { errorMessage } from "../../lib/api";
import { createProfile, deleteProfile, linkProfile, updateProfile } from "../../lib/serverSync";
import { useProfileStore, type Profile } from "../../store/profileStore";
import { showToast } from "../../store/toastStore";
import ProfileCodeCard from "./ProfileCodeCard";
import ProfileForm from "./ProfileForm";
import s from "./Profile.module.css";

const EMPTY_PROFILE = { name: "", studentId: "", program: "", yearLevel: null };

export default function SetUpProfileWindow() {
  const profile = useProfileStore((state) => state.profile);
  return profile ? <EditProfile profile={profile} /> : <NewProfile />;
}

/** No profile yet: make one, or open one by its code. */
function NewProfile() {
  const [tab, setTab] = useState<"new" | "code">("new");

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Set up your profile</h2>
        <p className={w.subtitle}>
          A profile keeps your favorites and schedule on the YourRoute server, so they're on every device you
          use. Without one, they stay on this device.
        </p>
      </header>

      {/* Two tabs. role="tablist" and aria-selected tell screen readers. */}
      <div className={s.tabs} role="tablist" aria-label="How to set up">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "new"}
          className={cx(s.tab, tab === "new" && s.activeTab)}
          onClick={() => setTab("new")}
        >
          New profile
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "code"}
          className={cx(s.tab, tab === "code" && s.activeTab)}
          onClick={() => setTab("code")}
        >
          I have a code
        </button>
      </div>

      {tab === "new" ? (
        <ProfileForm
          initial={EMPTY_PROFILE}
          submitLabel="Create profile"
          onSubmit={async (input) => {
            await createProfile(input);
            showToast("Profile created. Keep your code somewhere safe.", "success");
          }}
        />
      ) : (
        <LinkByCode />
      )}
    </div>
  );
}

/** "I have a code": opens an existing profile on this device. */
function LinkByCode() {
  const [code, setCode] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      const { profile, replacedSchedule } = await linkProfile(code);
      showToast(
        replacedSchedule
          ? `Welcome back, ${profile.name}. Your saved schedule replaced the one on this device.`
          : `Welcome back, ${profile.name}.`,
        "success",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form className={w.form} onSubmit={handleSubmit}>
      <label className={w.field}>
        <span className={w.label}>Profile code</span>
        <input
          className={cx(w.input, s.codeInput)}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="K7Q2-M9XD"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          required
        />
        <p className={w.hint}>Find it in Settings on the device where you made the profile.</p>
      </label>
      <p className={w.note}>Favorites on this device are added to the profile's.</p>
      {error && (
        <p className={w.error} role="alert">
          {error}
        </p>
      )}
      <div className={w.actions}>
        <button type="submit" className={w.primaryButton} disabled={isSending || code.trim() === ""}>
          {isSending ? "Opening…" : "Open profile"}
        </button>
      </div>
    </form>
  );
}

/** A profile is set up: its code, the edit form, and the ways out. */
function EditProfile({ profile }: { profile: Profile }) {
  const confirmDelete = useConfirmStep();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirmDelete.armed) {
      confirmDelete.arm();
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteProfile(profile.code);
      showToast("Profile deleted. Your favorites and schedule are still on this device.", "success");
    } catch (caught) {
      setDeleteError(errorMessage(caught));
      confirmDelete.disarm();
    } finally {
      setIsDeleting(false);
    }
  }

  function handleRemove() {
    useProfileStore.getState().forgetProfile();
    showToast("This device stopped using your profile. Your code still opens it.", "success");
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Your profile</h2>
        <p className={w.subtitle}>Your favorites and schedule are saved under this profile.</p>
      </header>

      <ProfileCodeCard code={profile.code} />

      {/* key: a fresh form if the profile changes (after linking another one). */}
      <ProfileForm
        key={profile.code}
        initial={profile}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await updateProfile(profile.code, input);
          showToast("Profile saved.", "success");
        }}
      />

      <section className={w.section} aria-label="Stop using this profile">
        <h3 className={w.sectionTitle}>Stop using it</h3>
        <p className={w.note}>
          Removing it from this device keeps the profile on the server. Deleting it erases it, with its
          favorites and schedule there, for every device.
        </p>
        {deleteError && (
          <p className={w.error} role="alert">
            {deleteError}
          </p>
        )}
        <div className={w.actions}>
          <button type="button" className={w.secondaryButton} onClick={handleRemove}>
            Remove from this device
          </button>
          <button
            type="button"
            className={cx(w.dangerButton, confirmDelete.armed && w.armed)}
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting…" : confirmDelete.armed ? "Tap again to delete" : "Delete profile"}
          </button>
        </div>
      </section>
    </div>
  );
}
