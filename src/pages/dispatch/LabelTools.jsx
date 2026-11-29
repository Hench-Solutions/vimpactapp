import Select from "../../components/ui/Select";
import BoxLabel from "./BoxLabel";
import { DEFAULT_SETTINGS } from "./labelState";

export default function LabelTools({
  toolsOpen,
  setToolsOpen,
  previewLabel,
  printTest,
  printJob,
  settings,
  setSettings,
  updateSetting,
  setRanges,
}) {
  return (
    <section className={`lbl-tools ${toolsOpen ? "open" : ""}`}>
      <div className="lbl-tools-bar">
        <button
          type="button"
          className="lbl-tools-toggle"
          aria-expanded={toolsOpen}
          aria-controls="lbl-tools-body"
          onClick={() => setToolsOpen((o) => !o)}
        >
          <span className="lbl-tools-chev" aria-hidden="true">
            ›
          </span>
          <span className="lbl-tools-title">Label preview &amp; settings</span>
          {previewLabel && (
            <span className="lbl-tools-current">
              {previewLabel.bill} · {previewLabel.item}
            </span>
          )}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={printTest}
          disabled={!previewLabel || !!printJob}
        >
          Test print 1 label
        </button>
      </div>

      {toolsOpen && (
        <div className="lbl-top" id="lbl-tools-body">
          <div className="lbl-card">
            <div className="lbl-card-head">
              <h4>Label preview (100 × 50 mm)</h4>
            </div>
            <div className="lbl-preview">
              {previewLabel ?
                <BoxLabel
                  label={previewLabel}
                  offsetX={settings.offsetX}
                  offsetY={settings.offsetY}
                />
              : <p className="lbl-muted">
                  Fix the rows with missing data to see a preview.
                </p>
              }
            </div>
            <p className="lbl-muted lbl-hint">
              Click a row in the table to preview its label.
            </p>
          </div>

          <div className="lbl-card lbl-settings">
            <h4>Label settings</h4>
            <label>
              <span>Company name on label</span>
              <input
                value={settings.company}
                onChange={(e) => updateSetting("company", e.target.value)}
              />
            </label>
            <div className="lbl-field-block">
              <span>Box numbering</span>
              <Select
                label="Box numbering"
                value={settings.numbering}
                options={[
                  { value: "sku", label: "Per item (each SKU 1/N)" },
                  {
                    value: "invoice",
                    label: "Per invoice (across items)",
                  },
                ]}
                onChange={(numbering) => {
                  updateSetting("numbering", numbering);
                  setRanges({});
                }}
              />
            </div>
            <div className="lbl-offsets">
              <label>
                <span>Shift right (mm)</span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.offsetX}
                  onChange={(e) =>
                    updateSetting("offsetX", Number(e.target.value) || 0)
                  }
                />
              </label>
              <label>
                <span>Shift down (mm)</span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.offsetY}
                  onChange={(e) =>
                    updateSetting("offsetY", Number(e.target.value) || 0)
                  }
                />
              </label>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSettings(DEFAULT_SETTINGS)}
            >
              Reset settings
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
