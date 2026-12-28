import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  fetchLabelInvoices,
  fetchLabelUploadStatus,
  uploadDataFile,
} from "../../lib/api";
import { toIsoDay } from "../../lib/format";
import {
  computeBoxNumbering,
  labelRowsFromUpload,
  readLabelExcel,
} from "../../lib/labelExcel";
import { paginate } from "../../lib/paginate";
import { useResetPage } from "../../lib/resetPage";
import { useSort } from "../../lib/useSort";
import { sortRows, yearStart } from "../reports/reportRows";
import BoxLabel from "./BoxLabel";
import {
  buildLabels,
  keepUpload,
  keptUpload,
  loadSettings,
  rangeFor,
  SETTINGS_KEY,
} from "./labelState";
import LabelSummary from "./LabelSummary";
import LabelTable from "./LabelTable";
import LabelTools from "./LabelTools";
import LabelUpload from "./LabelUpload";
import PrinterHelp from "./PrinterHelp";

import "./labels.css";

/** This financial year up to today, as every screen's dates start. */
function startDates() {
  const today = toIsoDay(new Date());
  return { from: yearStart(today), to: today };
}

const SAVE_POLL_MS = 1500;
const SAVE_POLLS = 40;

/** Sends the file and waits until it is really saved, or says why it was not. */
async function saveAndWait(file) {
  const dumpId = await uploadDataFile(
    "invoice",
    file,
    undefined,
    "/Label/upload",
  );
  for (let tries = 0; tries < SAVE_POLLS; tries++) {
    await new Promise((resolve) => setTimeout(resolve, SAVE_POLL_MS));
    const { status, error } = await fetchLabelUploadStatus(dumpId);
    if (status === "completed")
      return { ok: true, message: "Also saved for invoice reconciliation." };
    if (status === "failed" || status === "unfinished")
      throw new Error(error?.split("\n")[0] || "the file could not be saved");
  }
  return { ok: true, message: "Still being saved for invoice reconciliation." };
}

export default function LabelPrinting() {
  const [settings, setSettings] = useState(loadSettings);
  const [file, setFile] = useState(() => keptUpload()?.file ?? null); // { name, rows, returnsSkipped, totalCheck }
  const [error, setError] = useState(null); // { message, details[], fileName }
  const [reading, setReading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selected, setSelected] = useState(
    () => keptUpload()?.selected ?? new Set(),
  );
  const [ranges, setRanges] = useState(() => keptUpload()?.ranges ?? {});
  const [tablePage, setTablePage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [printJob, setPrintJob] = useState(null);
  const [toolsOpen, setToolsOpen] = useState(false); // preview & settings section, collapsed by default
  const inputRef = useRef(null);
  const [dates, setDates] = useState(startDates);
  const [saved, setSaved] = useState(null); // { ok, message } for a file chosen here
  const latestSave = useRef(0); // only the newest file's result is shown
  const resetPage = useResetPage();

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  // Render the labels first, then open the print dialog; clear once it closes.
  useEffect(() => {
    if (!printJob) return undefined;
    const t = setTimeout(() => {
      window.print();
      setPrintJob(null);
    }, 100);
    return () => clearTimeout(t);
  }, [printJob]);

  const rows = useMemo(() => file?.rows ?? [], [file]);
  const numbering = useMemo(
    () => computeBoxNumbering(rows, settings.numbering),
    [rows, settings.numbering],
  );

  const rangeById = useMemo(() => {
    const map = {};
    for (const row of rows)
      map[row.id] = rangeFor(row, numbering, ranges[row.id]);
    return map;
  }, [rows, numbering, ranges]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.bill, r.party, r.item, r.fsn, r.po, r.docket, r.transporter].some(
        (v) => v.toLowerCase().includes(q),
      ),
    );
  }, [rows, search]);

  const [sort, sortBy] = useSort();
  // The screen only: printing follows the file's order.
  const sortedRows =
    sort.name ?
      sortRows(visibleRows, (r) => r[sort.name], sort.down)
    : visibleRows;
  const shown = paginate(sortedRows, tablePage, pageSize);

  useEffect(() => {
    keepUpload({ file, selected, ranges });
  }, [file, selected, ranges]);

  const summary = useMemo(() => {
    const selectedRows = rows.filter(
      (r) => selected.has(r.id) && rangeById[r.id]?.valid,
    );
    return {
      invoices: new Set(rows.map((r) => r.bill)).size,
      skus: rows.length,
      errorRows: rows.filter((r) => r.errors.length).length,
      selectedRows: selectedRows.length,
      labels: selectedRows.reduce((s, r) => s + rangeById[r.id].count, 0),
    };
  }, [rows, selected, rangeById]);

  const previewRow =
    rows.find((r) => r.id === previewId && !r.errors.length) ||
    rows.find((r) => !r.errors.length);
  const previewRange = previewRow ? rangeById[previewRow.id] : null;
  const previewLabel =
    previewRow && previewRange?.valid ?
      buildLabels(
        previewRow,
        { ...previewRange, to: previewRange.from },
        settings.company,
      )[0]
    : null;

  function load(loaded) {
    setFile(loaded);
    // Nothing is ticked: the user picks what to print.
    setSelected(new Set());
    setRanges({});
    setTablePage(1);
    setPreviewId(null);
  }

  async function read(fileName, parse, fromUpload = false) {
    setError(null);
    setReading(true);
    try {
      load(await parse());
    } catch (err) {
      setFile(null);
      setError({
        message:
          err.message ||
          "Could not read this file. Please upload an .xlsx or .xls file.",
        details: err.details || [],
        fileName,
        fromUpload,
        empty: err.empty,
      });
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleFile(f) {
    if (!f) return;
    // An earlier search could hide the new file's rows.
    setSearch("");
    read(f.name, async () => {
      const parsed = { name: f.name, ...(await readLabelExcel(f)) };
      saveForReconciliation(f);
      return parsed;
    });
  }

  /** The same file is kept as an invoice upload, for the reconciliation. */
  function saveForReconciliation(f) {
    const mine = ++latestSave.current;
    const show = (message) => mine === latestSave.current && setSaved(message);
    show({ message: "Saving this file for invoice reconciliation…" });
    saveAndWait(f).then(show, (err) =>
      show({
        ok: false,
        message: `Not saved for invoice reconciliation: ${err.message}`,
      }),
    );
  }

  function findInvoices() {
    latestSave.current += 1; // a search replaces the file note
    setSaved(null);
    const label = [dates.from, dates.to].filter(Boolean).join(" to ");
    read(
      `Invoices ${label}`,
      async () => {
        const { lines } = await fetchLabelInvoices(dates);
        const parsed = labelRowsFromUpload(lines);
        if (!parsed.rows.length)
          throw Object.assign(new Error("No saved invoices in these dates."), {
            empty: true,
          });
        return { name: `Saved invoices, ${label}`, ...parsed };
      },
      true,
    );
  }

  function toggleRow(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectableVisible = visibleRows.filter((r) => !r.errors.length);
  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((r) => selected.has(r.id));

  function toggleAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of selectableVisible) {
        if (allVisibleSelected) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  }

  function setRange(id, field, value) {
    setRanges((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  function updateSetting(field, value) {
    setSettings((prev) => ({ ...prev, [field]: value }));
  }

  function printSelected() {
    const labels = rows
      .filter((r) => selected.has(r.id) && rangeById[r.id]?.valid)
      .flatMap((r) => buildLabels(r, rangeById[r.id], settings.company));
    if (labels.length) setPrintJob(labels);
  }

  function printTest() {
    if (previewLabel) setPrintJob([previewLabel]);
  }

  return (
    <div className="table-page labels-page">
      <LabelUpload
        file={file}
        reading={reading}
        dragOver={dragOver}
        setDragOver={setDragOver}
        inputRef={inputRef}
        handleFile={handleFile}
        error={error}
        dates={dates}
        setDates={setDates}
        findInvoices={findInvoices}
        saved={saved}
        search={search}
        setSearch={(text) => {
          setSearch(text);
          setTablePage(1);
        }}
        reset={() => {
          // The file is kept for coming back to this screen: not after Reset.
          keepUpload(null);
          resetPage();
        }}
      />

      {file && (
        <>
          <LabelSummary file={file} summary={summary} />

          <LabelTools
            toolsOpen={toolsOpen}
            setToolsOpen={setToolsOpen}
            previewLabel={previewLabel}
            printTest={printTest}
            printJob={printJob}
            settings={settings}
            setSettings={setSettings}
            updateSetting={updateSetting}
            setRanges={setRanges}
          />

          <LabelTable
            sort={sort}
            sortBy={(name) => {
              sortBy(name);
              setTablePage(1);
            }}
            setTablePage={setTablePage}
            printSelected={printSelected}
            summary={summary}
            printJob={printJob}
            allVisibleSelected={allVisibleSelected}
            toggleAllVisible={toggleAllVisible}
            selectableVisible={selectableVisible}
            visibleRows={visibleRows}
            shown={shown}
            rangeById={rangeById}
            previewRow={previewRow}
            setPreviewId={setPreviewId}
            selected={selected}
            toggleRow={toggleRow}
            ranges={ranges}
            setRange={setRange}
            pageSize={pageSize}
            setPageSize={setPageSize}
          />
        </>
      )}

      <PrinterHelp />

      {printJob &&
        createPortal(
          <div className="label-print-root">
            <style>{"@page { size: 100mm 50mm; margin: 0; }"}</style>
            {printJob.map((label) => (
              <BoxLabel
                key={label.key}
                label={label}
                offsetX={settings.offsetX}
                offsetY={settings.offsetY}
              />
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
