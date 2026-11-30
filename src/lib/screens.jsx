import { lazy, Suspense } from "react";

import { PageSkeleton } from "../components/LoadingState";
import Dashboard from "../pages/dashboard/Dashboard";
import AllEntries from "../pages/gatepass/AllEntries";
import GatePassDetail from "../pages/gatepass/Detail";
import Roles from "../pages/users/Roles";
import Users from "../pages/users/Users";

// Lazy: pulls in the Excel reader (xlsx), which only this page needs.
// eslint-disable-next-line react-refresh/only-export-components
const LabelPrinting = lazy(() => import("../pages/dispatch/LabelPrinting"));

/**
 * The screen for each page key. Who sees a page is saved in the database;
 * a key with no screen here shows "Coming soon".
 */
export const SCREENS = {
  dashboard: <Dashboard />,
  "gatepass.entries": <AllEntries />,
  "users.list": <Users />,
  "users.roles": <Roles />,
  "dispatch.labels": (
    <Suspense fallback={<PageSkeleton />}>
      <LabelPrinting />
    </Suspense>
  ),
};

/** Extra routes that belong to a page. */
export const SUB_SCREENS = {
  "gatepass.entries": [
    {
      path: "/gatepass/detail/:gatePassId",
      title: "Details",
      element: <GatePassDetail />,
    },
  ],
};
