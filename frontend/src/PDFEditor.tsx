import { useEffect, useRef, useState } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import "./PDFEditor.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PDFEditorProps {
  file: File;
}

export default function PDFEditor({ file }: PDFEditorProps) {
  
  const pagesContainerRef = useRef<HTMLDivElement>(null);
  const pageWrappersRef = useRef<HTMLDivElement[]>([]);

  const [pageCount, setPageCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // PDF text overlay controls
 const [overlayText, setOverlayText] = useState("");
 const [overlayPage, setOverlayPage] = useState("1");
 const [overlayX, setOverlayX] = useState("50");
 const [overlayY, setOverlayY] = useState("50");
 // PDF text formatting controls
const [overlayFontSize, setOverlayFontSize] = useState("14");
const [overlayColor, setOverlayColor] = useState("#000000");
const [overlayBold, setOverlayBold] = useState(false);
// PDF text alignment
const [overlayAlignment, setOverlayAlignment] = useState<
  "left" | "center" | "right"
>("left");
 // Keep the latest overlay values available during dragging
const overlayTextRef = useRef(overlayText);
const overlayPageRef = useRef(overlayPage);
const overlayXRef = useRef(overlayX);
const overlayYRef = useRef(overlayY);

 const [isExporting, setIsExporting] = useState(false);
 const [exportMessage, setExportMessage] = useState("");

 // Synchronize overlay values with refs
useEffect(() => {
  overlayTextRef.current = overlayText;
  overlayPageRef.current = overlayPage;
  overlayXRef.current = overlayX;
  overlayYRef.current = overlayY;
}, [overlayText, overlayPage, overlayX, overlayY]);

  // Add text to PDF and download edited file
async function handleExportPDF() {
  if (!overlayText.trim()) {
    setExportMessage("Please enter text to add.");
    return;
  }

  const pageNumber = Number(overlayPage);
  const x = Number(overlayX);
  const y = Number(overlayY);

  if (
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > pageCount
  ) {
    setExportMessage("Please enter a valid page number.");
    return;
  }

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    y < 0
  ) {
    setExportMessage("Please enter valid X and Y coordinates.");
    return;
  }

  setIsExporting(true);
  setExportMessage("Preparing edited PDF...");

  try {
    const originalBytes = await file.arrayBuffer();

    const pdfDocument = await PDFDocument.load(originalBytes);

    const pages = pdfDocument.getPages();
    const selectedPage = pages[pageNumber - 1];

    const pageWidth = selectedPage.getWidth();
    const pageHeight = selectedPage.getHeight();

    if (x > pageWidth || y > pageHeight) {
      setExportMessage(
        `Coordinates exceed page size (${pageWidth.toFixed(0)} × ${pageHeight.toFixed(0)}).`
      );
      setIsExporting(false);
      return;
    }

    // Validate font size
const fontSize = Number(overlayFontSize);

if (
  !Number.isFinite(fontSize) ||
  fontSize < 6 ||
  fontSize > 72
) {
  setExportMessage("Font size must be between 6 and 72.");
  return;
}

// Convert HEX color to RGB
const hex = overlayColor.replace("#", "");

const red = parseInt(hex.substring(0, 2), 16) / 255;
const green = parseInt(hex.substring(2, 4), 16) / 255;
const blue = parseInt(hex.substring(4, 6), 16) / 255;

// Select font
const font = await pdfDocument.embedFont(
  overlayBold
    ? StandardFonts.HelveticaBold
    : StandardFonts.Helvetica
);

// Calculate text width for alignment
const textWidth = font.widthOfTextAtSize(
  overlayText,
  fontSize
);

// Calculate final X position
let alignedX = x;

if (overlayAlignment === "center") {
  alignedX = x - textWidth / 2;
} else if (overlayAlignment === "right") {
  alignedX = x - textWidth;
}

// Add aligned text to PDF
selectedPage.drawText(overlayText, {
  x: alignedX,
  y,
  size: fontSize,
  font,
  color: rgb(red, green, blue),
});

    const editedPdfBytes = await pdfDocument.save();

// Convert PDF bytes to a standard ArrayBuffer
const pdfArrayBuffer = new ArrayBuffer(
  editedPdfBytes.byteLength
);

new Uint8Array(pdfArrayBuffer).set(editedPdfBytes);

// Create the PDF Blob
const blob = new Blob([pdfArrayBuffer], {
  type: "application/pdf",
});

    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `edited-${file.name}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(downloadUrl);

    setExportMessage("Edited PDF downloaded successfully.");
  } catch (err) {
    console.error("PDF export failed:", err);
    setExportMessage("Could not export the PDF.");
  } finally {
    setIsExporting(false);
  }
}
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
          pageWrappersRef.current[pageNumber - 1] = pageWrapper;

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
          const textOverlay = document.createElement("div");

          textOverlay.className = "pdf-live-text-overlay";

          pageWrapper.appendChild(textOverlay);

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
  // Update live PDF text overlay
useEffect(() => {
  const pageNumber = Number(overlayPage);

  if (
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > pageCount
  ) {
    return;
  }

  const pageWrapper = pageWrappersRef.current[pageNumber - 1];

  if (!pageWrapper) {
    return;
  }

  const overlay = pageWrapper.querySelector(
    ".pdf-live-text-overlay"
  ) as HTMLDivElement | null;

  const canvas = pageWrapper.querySelector("canvas");

  if (!overlay || !canvas) {
    return;
  }

  const scale = 1.25;

  const x = Number(overlayX);
  const y = Number(overlayY);

  overlay.textContent = overlayText;

  overlay.style.left = `${12 + x * scale}px`;
  overlay.style.top = `${12 + (canvas.height / scale - y) * scale}px`;
  // Apply live text formatting
  overlay.style.fontSize = `${Number(overlayFontSize) * scale}px`;
  overlay.style.color = overlayColor;
  overlay.style.fontWeight = overlayBold ? "bold" : "normal";
  // Apply text alignment
if (overlayAlignment === "center") {
  overlay.style.transform = "translateX(-50%)";
} else if (overlayAlignment === "right") {
  overlay.style.transform = "translateX(-100%)";
} else {
  overlay.style.transform = "translateX(0)";
}

}, [
  overlayText,
  overlayPage,
  overlayX,
  overlayY,
  overlayFontSize,
  overlayColor,
  overlayBold,
  pageCount,
  isLoading
]);
// Drag PDF text overlay with the mouse
useEffect(() => {
  const pageNumber = Number(overlayPage);

  if (
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > pageCount
  ) {
    return;
  }

  const pageWrapper = pageWrappersRef.current[pageNumber - 1];

  if (!pageWrapper) {
    return;
  }

  const overlay = pageWrapper.querySelector(
    ".pdf-live-text-overlay"
  ) as HTMLDivElement | null;

  const canvas = pageWrapper.querySelector("canvas");

  if (!overlay || !canvas) {
    return;
  }

  let startX = 0;
  let startY = 0;
  let initialPdfX = 0;
  let initialPdfY = 0;

  function handlePointerDown(event: PointerEvent) {
    if (!overlayTextRef.current.trim()) {
      return;
    }

    event.preventDefault();

    const canvasRect = canvas!.getBoundingClientRect();

    const scaleX = canvasRect.width / canvas!.width;
    const scaleY = canvasRect.height / canvas!.height;

    if (scaleX === 0 || scaleY === 0) {
      return;
    }

    startX = event.clientX;
    startY = event.clientY;

    initialPdfX = Number(overlayXRef.current);
    initialPdfY = Number(overlayYRef.current);

    overlay!.setPointerCapture(event.pointerId);

    overlay!.style.cursor = "grabbing";
  }

  function handlePointerMove(event: PointerEvent) {
    if (!overlay!.hasPointerCapture(event.pointerId)) {
      return;
    }

    const canvasRect = canvas!.getBoundingClientRect();

    const scaleX = canvasRect.width / canvas!.width;
    const scaleY = canvasRect.height / canvas!.height;

    const deltaX = (event.clientX - startX) / scaleX;
    const deltaY = (event.clientY - startY) / scaleY;

    const newX = Math.max(0, initialPdfX + deltaX);

    const newY = Math.max(
      0,
      initialPdfY - deltaY
    );

    overlayXRef.current = String(newX);
    overlayYRef.current = String(newY);

    setOverlayX(String(newX));
    setOverlayY(String(newY));
  }

  function handlePointerUp(event: PointerEvent) {
    if (overlay!.hasPointerCapture(event.pointerId)) {
      overlay!.releasePointerCapture(event.pointerId);
    }

    overlay!.style.cursor = "grab";
  }

  overlay.addEventListener("pointerdown", handlePointerDown);
  overlay.addEventListener("pointermove", handlePointerMove);
  overlay.addEventListener("pointerup", handlePointerUp);
  overlay.addEventListener("pointercancel", handlePointerUp);

  return () => {
    overlay.removeEventListener("pointerdown", handlePointerDown);
    overlay.removeEventListener("pointermove", handlePointerMove);
    overlay.removeEventListener("pointerup", handlePointerUp);
    overlay.removeEventListener("pointercancel", handlePointerUp);
  };
}, [overlayPage, pageCount, isLoading]);

  return (
  <div className="original-pdf-editor">

    {/* ORIGINAL PDF TOOLBAR */}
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

    {/* PDF TEXT OVERLAY TOOLBAR */}
    <div className="pdf-overlay-toolbar">

      <div className="pdf-overlay-heading">
        <strong>Add Text to PDF</strong>
        <span>Add new text to a selected page.</span>
      </div>

      <div className="pdf-overlay-controls">

        <input
          type="text"
          value={overlayText}
          onChange={(event) => setOverlayText(event.target.value)}
          placeholder="Enter text to add..."
          className="pdf-overlay-input"
        />

        <input
          type="number"
          value={overlayPage}
          onChange={(event) => setOverlayPage(event.target.value)}
          min="1"
          max={pageCount}
          placeholder="Page"
          title="Page number"
          className="pdf-overlay-small-input"
        />

        <input
          type="number"
          value={overlayX}
          onChange={(event) => setOverlayX(event.target.value)}
          min="0"
          placeholder="X"
          title="X coordinate"
          className="pdf-overlay-small-input"
        />

        <input
          type="number"
          value={overlayY}
          onChange={(event) => setOverlayY(event.target.value)}
          min="0"
          placeholder="Y"
          title="Y coordinate"
          className="pdf-overlay-small-input"
        />
        {/* FONT SIZE */}
<input
  type="number"
  value={overlayFontSize}
  onChange={(event) => setOverlayFontSize(event.target.value)}
  min="6"
  max="72"
  title="Font size"
  placeholder="Size"
  className="pdf-overlay-small-input"
/>

{/* TEXT COLOR */}
<label className="pdf-color-control">
  <span>Color</span>

  <input
    type="color"
    value={overlayColor}
    onChange={(event) => setOverlayColor(event.target.value)}
    title="Text color"
  />
</label>

{/* BOLD TEXT */}
<label className="pdf-bold-control">
  <input
    type="checkbox"
    checked={overlayBold}
    onChange={(event) => setOverlayBold(event.target.checked)}
  />

  <span>Bold</span>
</label>
{/* TEXT ALIGNMENT */}
<div className="pdf-alignment-control">

  <span>Align</span>

  <select
    value={overlayAlignment}
    onChange={(event) =>
      setOverlayAlignment(
        event.target.value as "left" | "center" | "right"
      )
    }
    title="Text alignment"
  >
    <option value="left">Left</option>
    <option value="center">Center</option>
    <option value="right">Right</option>
  </select>

</div>

        <button
          type="button"
          className="pdf-overlay-export-button"
          onClick={handleExportPDF}
          disabled={isExporting || pageCount === 0}
        >
          {isExporting ? "Exporting..." : "Download Edited PDF"}
        </button>

      </div>

      <div className="pdf-overlay-help">
        X and Y use PDF points. The origin (0, 0) is the bottom-left corner.
      </div>

      {exportMessage && (
        <div className="pdf-overlay-message">
          {exportMessage}
        </div>
      )}

    </div>

    {/* LOADING MESSAGE */}
    {isLoading && (
      <div className="original-pdf-message">
        Rendering original PDF pages...
      </div>
    )}

    {/* ERROR MESSAGE */}
    {error && (
      <div className="original-pdf-error">
        {error}
      </div>
    )}

    {/* PDF PAGES */}
    <div
      className="original-pdf-pages-container"
      ref={pagesContainerRef}
    />

  </div>
);
}
