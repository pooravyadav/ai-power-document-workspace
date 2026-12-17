
import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import "./PDFEditor.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PDFEditorProps {
  file: File;
}

export default function PDFEditor({ file }: PDFEditorProps) {
  const pagesContainerRef = useRef<HTMLDivElement>(null);

  const [pageCount, setPageCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const renderTasks: Array<{ cancel: () => void }> = [];
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
    let pdfDocument: Awaited<
      ReturnType<typeof pdfjsLib.getDocument>["promise"]
    > | null = null;

    async function renderPDF() {
      try {
        setIsLoading(true);
        setError(null);
        setPageCount(0);

        if (pagesContainerRef.current) {
          pagesContainerRef.current.innerHTML = "";
        }

        const arrayBuffer = await file.arrayBuffer();

        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
        });

        pdfDocument = await loadingTask.promise;

        if (cancelled) return;

        setPageCount(pdfDocument.numPages);

        for (
          let pageNumber = 1;
          pageNumber <= pdfDocument.numPages;
          pageNumber++
        ) {
          if (cancelled) return;

          const page = await pdfDocument.getPage(pageNumber);

          const viewport = page.getViewport({
            scale: 1.25,
          });

          const pageWrapper = document.createElement("div");
          pageWrapper.className = "pdf-rendered-page";

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");

          if (!context) {
            throw new Error("Could not create PDF canvas.");
          }

          canvas.width = viewport.width;
          canvas.height = viewport.height;

          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;

          pageWrapper.appendChild(canvas);

          const pageLabel = document.createElement("div");
          pageLabel.className = "pdf-rendered-page-label";
          pageLabel.textContent = `Page ${pageNumber}`;

          pageWrapper.appendChild(pageLabel);

          pagesContainerRef.current?.appendChild(pageWrapper);

          const renderTask = page.render({
  canvas: canvas,
  canvasContext: context,
  viewport: viewport,
});

          renderTasks.push(renderTask);

          await renderTask.promise;
        }
      } catch (err) {
        if (!cancelled) {
          console.error("PDF rendering failed:", err);

          setError(
            "Could not render this PDF. Please check whether the file is valid."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    renderPDF();

    return () => {
      cancelled = true;

      renderTasks.forEach((task) => {
        task.cancel();
      });

     if (loadingTask) {
  void loadingTask.destroy().catch((error) => {
    console.warn("PDF cleanup:", error);
  });
}
    };
  }, [file]);

  return (
    <div className="original-pdf-editor">

      <div className="original-pdf-toolbar">
        <div className="original-pdf-file-info">
          <span className="original-pdf-icon">PDF</span>

          <div>
            <h3>{file.name}</h3>
            <p>Original PDF Preview</p>
          </div>
        </div>

        <div className="original-pdf-page-count">
          {pageCount > 0
            ? `${pageCount} Pages`
            : "Loading pages..."}
        </div>
      </div>

      {isLoading && (
        <div className="original-pdf-message">
          Rendering original PDF pages...
        </div>
      )}

      {error && (
        <div className="original-pdf-error">
          {error}
        </div>
      )}

      <div
        className="original-pdf-pages-container"
        ref={pagesContainerRef}
      />

    </div>
  );
}
