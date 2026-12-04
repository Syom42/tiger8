type HapticKind = "light" | "medium" | "success" | "warning";

const VIBRATION_MS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 16,
  success: [12, 60, 18],
  warning: [24, 80, 24],
};

let iosSwitch: HTMLInputElement | null = null;

function isNativeApp() {
  const capacitor = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(capacitor?.isNativePlatform?.());
}

// Safari has no navigator.vibrate, but toggling an <input switch> (Safari 17.4+) plays the system tap haptic.
function supportsIosSwitchHaptic() {
  return typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype;
}

function iosTap() {
  if (!iosSwitch) {
    iosSwitch = document.createElement("input");
    iosSwitch.type = "checkbox";
    iosSwitch.setAttribute("switch", "");
    iosSwitch.tabIndex = -1;
    iosSwitch.setAttribute("aria-hidden", "true");
    iosSwitch.style.cssText = "position:fixed;inset-inline-start:-9999px;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.append(iosSwitch);
  }
  iosSwitch.click();
}

async function nativeHaptic(kind: HapticKind) {
  const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
  if (kind === "success") await Haptics.notification({ type: NotificationType.Success });
  else if (kind === "warning") await Haptics.notification({ type: NotificationType.Warning });
  else await Haptics.impact({ style: kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light });
}

/** Best-effort tactile feedback; silently does nothing where unsupported. */
export function haptic(kind: HapticKind = "light") {
  try {
    if (isNativeApp()) {
      void nativeHaptic(kind).catch(() => navigator.vibrate?.(VIBRATION_MS[kind]));
    } else if (typeof navigator.vibrate === "function") {
      navigator.vibrate(VIBRATION_MS[kind]);
    } else if (supportsIosSwitchHaptic()) {
      iosTap();
    }
  } catch {
    // Feedback is optional; never let it break an interaction.
  }
}
