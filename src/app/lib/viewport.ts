// iOS Safari (and Chrome Android 108+) overlay the on-screen keyboard instead of resizing the page,
// so fixed bars and bottom sheets would sit behind it. Expose the covered height to CSS.
export function trackVisualViewport() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const root = document.documentElement;
  let frame = 0;

  const update = () => {
    frame = 0;
    const inset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
    root.style.setProperty("--keyboard-inset", `${inset}px`);
    // Ignore small changes such as Safari's collapsing toolbar.
    root.classList.toggle("keyboard-open", inset > 120);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  viewport.addEventListener("resize", schedule);
  viewport.addEventListener("scroll", schedule);
  update();
}
