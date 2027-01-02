import { lazy, Suspense } from "react";

import { Navigate } from "react-router-dom";

import { PageSkeleton } from "../components/LoadingState";
import Dashboard from "../pages/dashboard/Dashboard";
import AllEntries from "../pages/gatepass/AllEntries";
import GatePassDetail from "../pages/gatepass/Detail";
import MissedGatePass from "../pages/gatepass/MissedGatePass";
import InvoiceReconciliation from "../pages/reports/InvoiceReconciliation";
import MissingReceipts from "../pages/reports/MissingReceipts";
import PurchaseVouchers from "../pages/reports/PurchaseVouchers";
import StockEntry from "../pages/stock/StockEntry";
import StockMasters from "../pages/stock/StockMasters";
import StockView from "../pages/stock/StockView";
import Records from "../pages/uploads/Records";
import UploadDetail from "../pages/uploads/UploadDetail";
import Uploads from "../pages/uploads/Uploads";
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
  "gatepass.missed": <MissedGatePass />,
  "users.list": <Users />,
  "users.roles": <Roles />,
  "data.uploads": <Uploads />,
  "reports.mis": <InvoiceReconciliation key="mis" />,
  "reports.purchases": <PurchaseVouchers />,
  "reports.receipts": <MissingReceipts />,
  // Keys keep one screen's state and figures from showing in the other.
  "reports.operational": (
    <InvoiceReconciliation key="operational" operational />
  ),
  "dispatch.labels": (
    <Suspense fallback={<PageSkeleton />}>
      <LabelPrinting />
    </Suspense>
  ),
  "stock.entry": <StockEntry />,
  "stock.view": <StockView />,
  "stock.masters": <StockMasters />,
};

/** The address the one stock page had; goes to the page the role has. */
const oldStockPath = (to, title) => [
  { path: "/stock", title, element: <Navigate to={to} replace /> },
];

/** Extra routes that belong to a page. */
export const SUB_SCREENS = {
  "stock.entry": oldStockPath("/stock/entry", "Stock Entry"),
  "stock.view": oldStockPath("/stock/view", "Stock View"),
  "data.uploads": [
    // Before the upload route, so its title is found first.
    {
      path: "/data-uploads/records",
      title: "Search records",
      element: <Records />,
    },
    {
      path: "/data-uploads/:dumpId",
      title: "Details",
      element: <UploadDetail />,
    },
  ],
  "gatepass.entries": [
    {
      path: "/gatepass/detail/:gatePassId",
      title: "Details",
      element: <GatePassDetail />,
    },
  ],
};
