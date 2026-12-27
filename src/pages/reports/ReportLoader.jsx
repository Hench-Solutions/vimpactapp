import { useEffect, useState } from "react";

import { Bone } from "../../components/LoadingState";

const FIGURES = [
  "Invoices",
  "Net payable",
  "Paid in bank",
  "Outstanding",
  "Total to receive",
];
const LIMITED_FIGURES = ["Invoices", "Invoice amount", "Outstanding"];
const SLOW_MS = 4000;

/** Shown while the report is made: its own layout, with only the figures missing. */
export default function ReportLoader({ party, operational }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div aria-busy="true">
      <section className="recon-card">
        <header>
          <div className="recon-toggle recon-wait" role="status">
            <span className="recon-chevron recon-spinner" aria-hidden="true" />
            <span>
              <b>{party || "All parties"}</b>
              <small>{slow ? "Still working…" : "Preparing report…"}</small>
            </span>
          </div>
          <dl className="recon-figures" aria-hidden="true">
            {(operational ? LIMITED_FIGURES : FIGURES).map((name) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <Bone width={name === "Invoices" ? 48 : 118} line />
                </dd>
              </div>
            ))}
          </dl>
        </header>
      </section>
      <div className="table-tools" aria-hidden="true">
        <div className="table-count">
          <b>
            <Bone width={100} line />
          </b>
          <small>
            <Bone width={230} line />
          </small>
        </div>
      </div>
      <div className="recon-card recon-bones" aria-hidden="true">
        {Array.from({ length: 8 }, (_, row) => (
          <div key={row}>
            {[6, 12, 16, 14, 26].map((width) => (
              <Bone key={width} width={`${width}%`} line />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
