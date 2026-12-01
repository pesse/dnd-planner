/** Welche Zeilen einer langen Tabelle gerade im DOM stehen; der Rest wird durch zwei Platzhalter ersetzt. */
const OVERSCAN = 15;
const FIRST_PAINT = 60;
/** Der Ausschnitt rückt in Blöcken vor, damit nicht jedes Scroll-Ereignis Zeilen auf- und abbaut. */
const STEP = 10;

export class RowWindow {
  start = $state(0);
  end = $state(FIRST_PAINT);
  /** Geschätzt, bis die erste gerenderte Zeile gemessen ist. */
  rowHeight = $state(36);
  private node: HTMLElement | null = null;
  private count = $state(0);

  topSpace = $derived(this.start * this.rowHeight);
  bottomSpace = $derived(Math.max(0, this.count - this.end) * this.rowHeight);

  setCount(n: number) {
    this.count = n;
    this.update();
  }

  /** Zeile `i` in den Ausschnitt holen, z. B. bevor ihr Element den Fokus bekommt. */
  reveal(i: number) {
    if (!this.node || (i >= this.start && i < this.end)) return;
    this.node.scrollTop = i * this.rowHeight;
    this.update();
  }

  /** Mittel statt erster Zeile: umbrechende Spalten machen einzelne Zeilen höher. */
  measure(tbody: HTMLElement | null) {
    const rows = tbody?.querySelectorAll<HTMLElement>('tr[data-row]');
    if (!rows?.length) return;
    const h = (rows[rows.length - 1].getBoundingClientRect().bottom - rows[0].getBoundingClientRect().top) / rows.length;
    if (Math.abs(h - this.rowHeight) > 0.5) this.rowHeight = h;
  }

  private update = () => {
    const node = this.node;
    if (!node) return;
    const first = Math.floor(node.scrollTop / this.rowHeight);
    const visible = Math.ceil(node.clientHeight / this.rowHeight);
    const start = Math.max(0, Math.floor((first - OVERSCAN) / STEP) * STEP);
    const end = Math.min(this.count, Math.max(Math.ceil((first + visible + OVERSCAN) / STEP) * STEP, FIRST_PAINT));
    if (start !== this.start) this.start = start;
    if (end !== this.end) this.end = end;
  };

  attach = (node: HTMLElement) => {
    this.node = node;
    node.addEventListener('scroll', this.update, { passive: true });
    const resize = new ResizeObserver(this.update);
    resize.observe(node);
    this.update();
    return {
      destroy: () => {
        node.removeEventListener('scroll', this.update);
        resize.disconnect();
        this.node = null;
      },
    };
  };
}
