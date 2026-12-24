import { useState } from "react";

import {
  fetchFilledRows,
  fetchUploadFileLink,
  retryUpload,
} from "../../lib/api";
import { invalidate } from "../../lib/useResource";
import DeleteUploadModal from "./DeleteUploadModal";
import { downloadFilled } from "./filledExcel";

export const refreshUploads = () => invalidate("upload");

/** Download, Retry and Delete, for the history list and one upload's page. */
export function useUploadActions({ onDeleted } = {}) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null);

  async function run(task) {
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err.message);
    }
  }

  const download = (upload) =>
    run(async () => {
      const { url } = await fetchUploadFileLink(upload.dumpId);
      // The link is sent as a download, so the page stays where it is.
      window.location.assign(url);
    });

  const filled = (upload) =>
    run(async () => {
      const [{ url }, data] = await Promise.all([
        fetchUploadFileLink(upload.dumpId),
        fetchFilledRows(upload.dumpId),
      ]);
      const file = await fetch(url);
      if (!file.ok) throw new Error("The uploaded file could not be read.");
      await downloadFilled(await file.arrayBuffer(), data, upload.fileName);
    });

  const retry = (upload) =>
    run(async () => {
      // The reply comes when the work is done; show "Processing" meanwhile.
      const meanwhile = setInterval(refreshUploads, 2000);
      try {
        await retryUpload(upload.dumpId);
      } finally {
        clearInterval(meanwhile);
        refreshUploads();
      }
    });

  /** The actions this upload allows, in the shape ActionMenu takes. */
  const itemsFor = (upload) => [
    ...(upload.canRetry ?
      [{ label: "Retry", onSelect: () => retry(upload) }]
    : []),
    ...(upload.filledDownload ?
      [{ label: "Download filled Excel", onSelect: () => filled(upload) }]
    : []),
    ...(upload.status === "completed" || upload.status === "failed" ?
      [{ label: "Download file", onSelect: () => download(upload) }]
    : []),
    // The server decides who may delete.
    ...(upload.canDelete ?
      [{ label: "Delete", danger: true, onSelect: () => setDeleting(upload) }]
    : []),
  ];

  const modal = deleting && (
    <DeleteUploadModal
      upload={deleting}
      onCancel={() => setDeleting(null)}
      onDone={() => {
        setDeleting(null);
        // Only the history: asking for the deleted upload again would just fail.
        invalidate("uploads:");
        onDeleted?.();
      }}
    />
  );

  return { error, itemsFor, modal };
}
