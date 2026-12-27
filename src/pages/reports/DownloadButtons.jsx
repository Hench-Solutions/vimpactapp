import { useState } from "react";

/** Excel and PDF; onExcel and onPdf each return a promise. */
export default function DownloadButtons({ disabled, onExcel, onPdf }) {
  const [making, setMaking] = useState("");
  const [failed, setFailed] = useState("");
  async function run(kind, make) {
    setMaking(kind);
    setFailed("");
    // Making a long PDF holds the page: let it show the button's new text first.
    await new Promise((done) => setTimeout(done, 50));
    try {
      await make();
    } catch {
      setFailed(`The ${kind} file could not be made. Reload and try again.`);
    }
    setMaking("");
  }
  return (
    <div className="report-files">
      {[
        ["Excel", onExcel],
        ["PDF", onPdf],
      ].map(([kind, make]) => (
        <button
          key={kind}
          type="button"
          className="btn btn-secondary"
          disabled={disabled || Boolean(making)}
          onClick={() => run(kind, make)}
        >
          {making === kind ? "Preparing…" : `Download ${kind}`}
        </button>
      ))}
      {failed && (
        <p className="page-banner page-banner-error" role="alert">
          {failed}
        </p>
      )}
    </div>
  );
}
