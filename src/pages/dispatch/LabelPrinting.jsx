import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { fetchLabelLines, fetchLabelUploads } from "../../lib/api";
import {
  computeBoxNumbering,
  labelRowsFromUpload,
  readLabelExcel,
} from "../../lib/labelExcel";
import { paginate } from "../../lib/paginate";
import { useResource } from "../../lib/useResource";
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
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [printJob, setPrintJob] = useState(null);
  const [toolsOpen, setToolsOpen] = useState(false); // preview & settings section, collapsed by default
  const inputRef = useRef(null);
  const uploads = useResource("label-uploads", fetchLabelUploads);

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

  const shown = paginate(visibleRows, tablePage, pageSize);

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
    setSelected(
      new Set(loaded.rows.filter((r) => !r.errors.length).map((r) => r.id)),
    );
    setRanges({});
    setSearch("");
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
      });
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleFile(f) {
    if (!f) return;
    read(f.name, async () => ({ name: f.name, ...(await readLabelExcel(f)) }));
  }

  function chooseUpload(dumpId) {
    const upload = uploads.data.find((u) => u.DumpId === dumpId);
    const name = `Upload #${dumpId} · ${upload.FileName}`;
    read(
      name,
      async () => {
        const { lines, replaced } = await fetchLabelLines(dumpId);
        const parsed = labelRowsFromUpload(lines);
        if (!parsed.rows.length)
          throw new Error(
            replaced ?
              "A later upload replaced every invoice in this one. Choose the newer upload."
            : "This upload has no sale items.",
          );
        return { name, dumpId, replaced, ...parsed };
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
        uploads={uploads}
        chooseUpload={chooseUpload}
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
            search={search}
            setSearch={setSearch}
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
