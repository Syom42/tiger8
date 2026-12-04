import { Capacitor } from "@capacitor/core";
import type { BootstrapData } from "../../lib/api";
import { readStoredValue, writeStoredValue } from "../../app/lib/storage";

const PREFERENCE_KEY = "tiger8_notif_enabled";
const REST_NOTIFICATION_ID = 1;
// Supplement ids map into a range that cannot collide with the rest notification.
const SUPPLEMENT_ID_BASE = 10_000;

type Supplement = BootstrapData["supplements"][number];

// Scheduled reminders need the native app; browsers cannot fire them while closed.
export const remindersSupported = () => Capacitor.isNativePlatform();

export const remindersEnabled = () => readStoredValue<boolean>(PREFERENCE_KEY) !== false;

async function plugin() {
  return (await import("@capacitor/local-notifications")).LocalNotifications;
}

async function hasPermission(request: boolean) {
  const notifications = await plugin();
  let status = await notifications.checkPermissions();
  if (status.display !== "granted" && status.display !== "denied" && request) status = await notifications.requestPermissions();
  return status.display === "granted";
}

function supplementNotificationId(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return SUPPLEMENT_ID_BASE + (Math.abs(hash) % 1_000_000);
}

/** Replaces all daily supplement reminders with the current list. Returns false if permission is missing. */
export async function syncSupplementReminders(supplements: Supplement[], requestPermission = false) {
  if (!remindersSupported()) return false;
  try {
    const notifications = await plugin();
    const pending = await notifications.getPending();
    const stale = pending.notifications.filter(notification => notification.id >= SUPPLEMENT_ID_BASE);
    if (stale.length) await notifications.cancel({ notifications: stale.map(({ id }) => ({ id })) });
    if (!remindersEnabled()) return true;
    if (!await hasPermission(requestPermission)) return false;

    const due = supplements.filter(supplement => supplement.enabled && /^\d{2}:\d{2}$/.test(supplement.time ?? ""));
    if (!due.length) return true;
    await notifications.schedule({
      notifications: due.map(supplement => {
        const [hour, minute] = (supplement.time as string).split(":").map(Number);
        return {
          id: supplementNotificationId(supplement.id),
          title: `הגיע הזמן ל${supplement.name}`,
          body: supplement.dose ? `מינון: ${supplement.dose}` : "סמן ביומן התוספים אחרי הנטילה.",
          schedule: { on: { hour, minute }, allowWhileIdle: true },
        };
      }),
    });
    return true;
  } catch (error) {
    console.warn("Supplement reminders could not be updated", error);
    return false;
  }
}

export async function setRemindersEnabled(enabled: boolean, supplements: Supplement[]) {
  writeStoredValue(PREFERENCE_KEY, enabled);
  return syncSupplementReminders(supplements, enabled);
}

/** Notifies when rest ends while the app is in the background. Never prompts mid-workout. */
export async function scheduleRestEnd(at: number) {
  if (!remindersSupported() || !remindersEnabled() || at <= Date.now()) return;
  try {
    if (!await hasPermission(false)) return;
    await (await plugin()).schedule({
      notifications: [{ id: REST_NOTIFICATION_ID, title: "המנוחה הסתיימה", body: "הזמן לסט הבא.", schedule: { at: new Date(at), allowWhileIdle: true } }],
    });
  } catch (error) {
    console.warn("Rest notification could not be scheduled", error);
  }
}

export async function cancelRestEnd() {
  if (!remindersSupported()) return;
  try {
    await (await plugin()).cancel({ notifications: [{ id: REST_NOTIFICATION_ID }] });
  } catch {
    // Nothing was scheduled.
  }
}
