"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createUploadUrl } from "@/lib/actions/facultyFiles";
import type { ActionResult } from "@/lib/actions/types";
import { hasPdfExtension, MAX_PDF_BYTES } from "@/lib/storage/validation";

export type RequestUploadUrl = (input: {
  fileName: string;
  size: number;
}) => Promise<ActionResult<{ url: string; fileKey: string }>>;

export type PdfAttachmentState =
  | { status: "idle" }
  | { status: "rejected"; message: string }
  | { status: "uploading"; file: File; fileName: string; size: number; progress: number }
  | {
      status: "ready";
      file: File;
      fileName: string;
      size: number;
      fileKey: string;
      progress: 100;
    }
  | { status: "failed"; file: File; fileName: string; size: number; message: string };

const UPLOAD_STOPPED_MESSAGE = "Upload stopped. Try again.";

export function usePdfAttachment(requestUploadUrl: RequestUploadUrl = createUploadUrl) {
  const [state, setState] = useState<PdfAttachmentState>({ status: "idle" });
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const attemptIdRef = useRef(0);

  const abortActiveUpload = useCallback(() => {
    attemptIdRef.current += 1;
    const active = xhrRef.current;
    xhrRef.current = null;
    if (active) {
      active.abort();
    }
  }, []);

  useEffect(() => {
    return () => {
      const active = xhrRef.current;
      xhrRef.current = null;
      if (active) {
        active.abort();
      }
    };
  }, []);

  const selectFile = useCallback(
    (file: File) => {
      abortActiveUpload();

      if (!hasPdfExtension(file.name)) {
        setState({ status: "rejected", message: "Only PDF files can be attached." });
        return;
      }

      if (file.size < 1) {
        setState({ status: "rejected", message: "That file is empty. Choose another PDF." });
        return;
      }

      if (file.size > MAX_PDF_BYTES) {
        setState({ status: "rejected", message: "PDF must be 20 MB or smaller." });
        return;
      }

      const attemptId = attemptIdRef.current;
      setState({
        status: "uploading",
        file,
        fileName: file.name,
        size: file.size,
        progress: 0,
      });

      void (async () => {
        let uploadTarget: { url: string; fileKey: string };
        try {
          const result = await requestUploadUrl({ fileName: file.name, size: file.size });
          if (attemptId !== attemptIdRef.current) {
            return;
          }

          if (!result.ok) {
            if (
              result.error.code === "NOT_A_PDF" ||
              result.error.code === "FILE_TOO_LARGE" ||
              result.error.code === "INVALID_SIZE"
            ) {
              setState({ status: "rejected", message: result.error.message });
            } else {
              setState({
                status: "failed",
                file,
                fileName: file.name,
                size: file.size,
                message: UPLOAD_STOPPED_MESSAGE,
              });
            }
            return;
          }

          uploadTarget = result.data;
        } catch {
          if (attemptId !== attemptIdRef.current) {
            return;
          }
          setState({
            status: "failed",
            file,
            fileName: file.name,
            size: file.size,
            message: UPLOAD_STOPPED_MESSAGE,
          });
          return;
        }

        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;

        xhr.upload.onprogress = (event) => {
          if (attemptId !== attemptIdRef.current) {
            return;
          }
          if (event.lengthComputable && event.total > 0) {
            const nextProgress = Math.min(99, Math.round((event.loaded / event.total) * 100));
            setState((current) =>
              current.status === "uploading" ? { ...current, progress: nextProgress } : current,
            );
          }
        };

        xhr.onload = () => {
          if (attemptId !== attemptIdRef.current) {
            return;
          }
          xhrRef.current = null;
          if (xhr.status >= 200 && xhr.status < 300) {
            setState({
              status: "ready",
              file,
              fileName: file.name,
              size: file.size,
              fileKey: uploadTarget.fileKey,
              progress: 100,
            });
          } else {
            setState({
              status: "failed",
              file,
              fileName: file.name,
              size: file.size,
              message: UPLOAD_STOPPED_MESSAGE,
            });
          }
        };

        xhr.onerror = () => {
          if (attemptId !== attemptIdRef.current) {
            return;
          }
          xhrRef.current = null;
          setState({
            status: "failed",
            file,
            fileName: file.name,
            size: file.size,
            message: UPLOAD_STOPPED_MESSAGE,
          });
        };

        xhr.ontimeout = () => {
          if (attemptId !== attemptIdRef.current) {
            return;
          }
          xhrRef.current = null;
          setState({
            status: "failed",
            file,
            fileName: file.name,
            size: file.size,
            message: UPLOAD_STOPPED_MESSAGE,
          });
        };

        xhr.open("PUT", uploadTarget.url);
        xhr.setRequestHeader("Content-Type", "application/pdf");
        xhr.send(file);
      })();
    },
    [abortActiveUpload, requestUploadUrl],
  );

  const retry = useCallback(() => {
    if (state.status === "failed") {
      selectFile(state.file);
    }
  }, [state, selectFile]);

  const remove = useCallback(() => {
    abortActiveUpload();
    setState({ status: "idle" });
  }, [abortActiveUpload]);

  const markBadFile = useCallback(
    (message: string) => {
      abortActiveUpload();
      setState({ status: "rejected", message });
    },
    [abortActiveUpload],
  );

  return {
    state,
    selectFile,
    retry,
    remove,
    markBadFile,
  };
}
