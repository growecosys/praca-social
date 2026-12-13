/** One timer and one request per conversation. Resume immediately after a pause. */
export function chatScheduler(
  refresh: () => Promise<number>,
  clock: Pick<Window, "setTimeout" | "clearTimeout"> = window,
) {
  let active = false;
  let busy = false;
  let pending = false;
  let disposed = false;
  let timer: number | undefined;

  function cancel() {
    if (timer !== undefined) clock.clearTimeout(timer);
    timer = undefined;
  }

  async function wake() {
    if (!active || disposed) return;
    cancel();
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    let delay = 12000;
    try {
      delay = await refresh();
    } finally {
      busy = false;
      if (active && !disposed && delay > 0) {
        timer = clock.setTimeout(wake, pending ? 0 : delay);
      }
      pending = false;
    }
  }

  return {
    wake,
    setActive(next: boolean) {
      if (disposed || active === next) return;
      active = next;
      if (active) void wake();
      else cancel();
    },
    dispose() {
      disposed = true;
      cancel();
    },
  };
}
