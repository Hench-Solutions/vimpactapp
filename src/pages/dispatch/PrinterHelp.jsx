export default function PrinterHelp() {
  return (
    <details className="lbl-card lbl-help">
      <summary>TSC printer setup (one time)</summary>
      <ol>
        <li>
          Windows → Printers → <b>TSC printer</b> → Printing preferences → Page
          Setup → <b>New</b> stock: width <b>100 mm</b>, height <b>50 mm</b>.
        </li>
        <li>
          Stock tab: Media type <b>Labels with gaps</b>, gap height as on the
          roll (usually 2–3 mm).
        </li>
        <li>
          In Chrome's print dialog: choose the TSC printer, Paper size{" "}
          <b>100 × 50 mm</b>, Margins <b>None</b>, Scale <b>Default/100</b>, and
          untick <b>Headers and footers</b>.
        </li>
        <li>
          Use <b>Test print 1 label</b> first. If the text sits off-centre,
          adjust <i>Shift right / Shift down</i> in Label settings.
        </li>
      </ol>
    </details>
  );
}
