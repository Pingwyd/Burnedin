export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A button that behaves for touch: no focus, no ghost clicks. */
export function tap(button: HTMLElement, fn: () => void): void {
  button.addEventListener("pointerdown", (e) => e.preventDefault());
  button.addEventListener("click", () => {
    fn();
    button.blur();
  });
}

/** Hold-style control: reports down/up, supports multi-touch via pointer capture. */
export function hold(node: HTMLElement, set: (down: boolean) => void): void {
  const release = () => {
    set(false);
    node.classList.remove("down");
  };
  node.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    node.setPointerCapture(e.pointerId);
    node.classList.add("down");
    set(true);
  });
  node.addEventListener("pointerup", release);
  node.addEventListener("pointercancel", release);
  node.addEventListener("lostpointercapture", release);
}
