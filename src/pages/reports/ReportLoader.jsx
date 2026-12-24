import { useEffect, useState } from "react";

import { CheckIcon } from "../../components/Icons";
import { Bone } from "../../components/LoadingState";

/** What the report does, in order. The pace is set here; the server reports no progress. */
const STEPS = [
  "Reading your invoices",
  "Matching warehouse receipts (IRN)",
  "Checking payments and debit notes",
  "Finding the money in the bank",
  "Taking off sales returns",
  "Adding up the summary",
];
const STEP_MS = 900;

/** Shown while the report is made: the steps ticking off over the shape of the result. */
export default function ReportLoader() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    // The last step stays busy until the report arrives.
    const timer = setInterval(
      () => setStep((n) => Math.min(n + 1, STEPS.length - 1)),
      STEP_MS,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="recon-loading" aria-busy="true">
      <section className="recon-card recon-progress" role="status">
        <b>Preparing your report</b>
        <span className="recon-bar" aria-hidden="true">
          <span style={{ width: `${((step + 0.6) / STEPS.length) * 100}%` }} />
        </span>
        <ol>
          {STEPS.map((name, i) => (
            <li
              key={name}
              className={
                i < step ? "done"
                : i === step ?
                  "now"
                : ""
              }
              // Only the step under way is read out.
              aria-hidden={i !== step}
            >
              <span className="recon-mark">
                {i < step && <CheckIcon size={12} />}
              </span>
              {name}
            </li>
          ))}
        </ol>
      </section>
      <div className="recon-card recon-bones" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row}>
            {[8, 14, 18, 30, 14].map((width, i) => (
              <Bone key={i} width={`${width}%`} line />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
