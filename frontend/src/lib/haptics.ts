/** Light haptic tick. Android: navigator.vibrate. iOS Safari has no vibrate API, but
 *  toggling a `switch` checkbox via its label fires the system haptic (iOS 17.4+). */
let sw: HTMLInputElement | null = null;
let lbl: HTMLLabelElement | null = null;

function ensure() {
  if (sw) return;
  sw = document.createElement("input");
  sw.type = "checkbox";
  sw.setAttribute("switch", "");
  sw.id = "haptic-switch";
  sw.tabIndex = -1;
  sw.setAttribute("aria-hidden", "true");
  lbl = document.createElement("label");
  lbl.htmlFor = sw.id;
  lbl.setAttribute("aria-hidden", "true");
  Object.assign(sw.style, { position: "fixed", opacity: "0", pointerEvents: "none", width: "1px", height: "1px", left: "-9999px" });
  Object.assign(lbl.style, { position: "fixed", opacity: "0", pointerEvents: "none", width: "1px", height: "1px", left: "-9999px" });
  document.body.append(sw, lbl);
}

export function haptic(pattern: number | number[] = 12) {
  try {
    if (navigator.vibrate) { navigator.vibrate(pattern); return; }
    ensure();
    lbl!.click();
  } catch { /* no haptics available */ }
}
