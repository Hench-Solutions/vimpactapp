import { Fragment, useState } from "react";

import { useLocation, useNavigate } from "react-router-dom";

import { ResetContext } from "../../lib/resetPage";
import { invalidate } from "../../lib/useResource";

/**
 * A screen that Reset opens afresh without reloading the app: the address
 * loses its filters, the screen starts over and its data is fetched anew.
 */
export default function ResetPage({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [round, setRound] = useState(0);

  function reset() {
    // Replies still on their way are dropped, so none shows after the reset.
    invalidate("");
    navigate(pathname, { replace: true });
    setRound((n) => n + 1);
  }

  return (
    <ResetContext.Provider value={reset}>
      <Fragment key={round}>{children}</Fragment>
    </ResetContext.Provider>
  );
}
