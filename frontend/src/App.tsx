import { Document, Packer, Paragraph, TextRun } from "docx";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

import type { FormEvent } from "react";

import {
  Home,
  FolderOpen,
  Clock3,
  Star,
  X,
  Download,
  Settings,
  Plus,
  Search,
  UploadCloud,
  Sparkles,
  FileText,
  FileImage,
  ArrowUpRight,
  Command,
  FilePlus2,
  LogOut,
  Trash2,
  Pencil,
  LayoutGrid,
  List,
} from "lucide-react";

import Login from "./Login";
import "./App.css";

import {
  saveDocument,
  getAllDocuments,
  deleteDocument,
  updateDocument,
  saveEditedContent,
} from "./utils/fileStorage";
import type { StoredDocument } from "./utils/fileStorage";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  "pdf",
  "docx",
  "txt",
  "jpg",
  "jpeg",
  "png",
  "zip",
];

function App() {
  // User login
  const [userName, setUserName] = useState(
    () => localStorage.getItem("documind-user") || ""
  );

  // Dashboard
  const [activeNav, setActiveNav] = useState("Home");
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [search, setSearch] = useState("");
  // Document Reader
  const [selectedDocument, setSelectedDocument] =
  useState<StoredDocument | null>(null);
  // Document Editor
  const [editingDocument, setEditingDocument] =
  useState<StoredDocument | null>(null);
  // Document Editor Content
  const [editorContent, setEditorContent] = useState("");
  const [isEditorLoading, setIsEditorLoading] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [isSavingEditor, setIsSavingEditor] = useState(false);
  const [editorSaveMessage, setEditorSaveMessage] = useState("");
  // DOCX and TXT reader states
 const [readerText, setReaderText] = useState("");
 const [readerError, setReaderError] = useState<string | null>(null);
 const [isReaderLoading, setIsReaderLoading] = useState(false);
  // PDF preview URL
  const [readerUrl, setReaderUrl] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  // Image preview URL
  const [imagePreviewUrl, setImagePreviewUrl] =
  useState<string | null>(null);
  // Document sorting and filtering
  const [sortBy, setSortBy] = useState("newest");
  const [fileFilter, setFileFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Upload states
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  const fileInput = useRef<HTMLInputElement>(null);

  // Load saved documents when the dashboard opens
  useEffect(() => {
    getAllDocuments()
      .then(setDocuments)
      .catch((error) => {
        console.error("Document loading failed:", error);
        setUploadMessage("Could not load browser documents.");
      });
  }, []);
    // Create and clean up PDF preview URL
  useEffect(() => {
    if (
      !selectedDocument ||
      selectedDocument.type.toUpperCase() !== "PDF"
    ) {
      setReaderUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedDocument.file);

    setReaderUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedDocument]);

// Create and clean up image preview URL
useEffect(() => {
  if (!selectedDocument) {
    setImagePreviewUrl(null);
    return;
  }

  const fileType = selectedDocument.type
    .toUpperCase()
    .replace(".", "");

  const supportedImageTypes = ["JPG", "JPEG", "PNG"];

  if (!supportedImageTypes.includes(fileType)) {
    setImagePreviewUrl(null);
    return;
  }

  const imageUrl = URL.createObjectURL(selectedDocument.file);

  setImagePreviewUrl(imageUrl);

  return () => {
    URL.revokeObjectURL(imageUrl);
  };
}, [selectedDocument]);


// Read DOCX and TXT documents
useEffect(() => {
  if (!selectedDocument) {
    setReaderText("");
    setReaderError(null);
    setIsReaderLoading(false);
    return;
  }

  // Keep a safe reference to the selected document
  const documentToRead = selectedDocument;

  const fileType = documentToRead.type
    .toUpperCase()
    .replace(".", "");

  // Only process DOCX and TXT files here
  if (fileType !== "DOCX" && fileType !== "TXT") {
    setReaderText("");
    setReaderError(null);
    setIsReaderLoading(false);
    return;
  }

  let isActive = true;

  async function readDocument() {
    try {
      setIsReaderLoading(true);
      setReaderError(null);
      setReaderText("");

      let extractedText = "";

      // Read TXT file
      if (fileType === "TXT") {
        extractedText = await documentToRead.file.text();
      }

      // Read DOCX file
      if (fileType === "DOCX") {
        const arrayBuffer =
          await documentToRead.file.arrayBuffer();

        const result = await mammoth.extractRawText({
          arrayBuffer: arrayBuffer,
        });

        extractedText = result.value;
      }

      // Display extracted text
      if (isActive) {
        setReaderText(extractedText);
      }
    } catch (error) {
      console.error("Document reading failed:", error);

      if (isActive) {
        setReaderError(
          "Could not read this document. Please check that the file is valid."
        );
      }
    } finally {
      if (isActive) {
        setIsReaderLoading(false);
      }
    }
  }

  readDocument();

  // Prevent outdated reading operations from updating the reader
  return () => {
    isActive = false;
  };
}, [selectedDocument]);

// Load DOCX and TXT content into the editor
useEffect(() => {
  if (!editingDocument) {
    setEditorContent("");
    setEditorError(null);
    setIsEditorLoading(false);
    return;
  }

  const documentToEdit = editingDocument;

  const fileType = documentToEdit.type
    .toUpperCase()
    .replace(".", "");

  if (
  fileType !== "DOCX" &&
  fileType !== "TXT" &&
  fileType !== "PDF"
) {
  setEditorContent("");
  setEditorError(
    "Editing is currently supported only for PDF, DOCX and TXT documents."
  );
  setIsEditorLoading(false);
  return;
}

  let isActive = true;

  async function loadEditorContent() {
    try {
      setIsEditorLoading(true);
      setEditorError(null);
      setEditorContent("");

      let extractedText = "";

      // Load previously saved edited content first

if (fileType === "TXT") {
  extractedText = await documentToEdit.file.text();
}

else if (fileType === "DOCX") {
  const arrayBuffer =
    await documentToEdit.file.arrayBuffer();

  const result = await mammoth.extractRawText({
    arrayBuffer,
  });

  extractedText = result.value;
}

else if (fileType === "PDF") {
  const arrayBuffer =
    await documentToEdit.file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;
  setPdfPageCount(pdf.numPages);

  const extractedPages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);

    const textContent = await page.getTextContent();

    const pageText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");

    extractedPages.push(pageText);
  }

  extractedText = extractedPages.join("\n\n");
}


      if (isActive) {
        setEditorContent(extractedText);
      }
    } catch (error) {
      console.error("Editor document loading failed:", error);

      if (isActive) {
        setEditorError(
          "Could not load this document. Please check whether the file is valid."
        );
      }
    } finally {
      if (isActive) {
        setIsEditorLoading(false);
      }
    }
  }

  loadEditorContent();

  return () => {
    isActive = false;
  };
}, [editingDocument]);

  // Login
  function handleLogin(name: string) {
    localStorage.setItem("documind-user", name);
    setUserName(name);
  }

  // Logout
  function handleLogout() {
    localStorage.removeItem("documind-user");
    setUserName("");
  }

  // Upload and validate files
  async function handleUpload(
    selectedFiles: FileList | File[] | null
  ) {
    if (!selectedFiles || selectedFiles.length === 0) return;

    const files = Array.from(selectedFiles);

    setIsUploading(true);
    setUploadMessage("");

    const savedDocuments: StoredDocument[] = [];
    const errors: string[] = [];

    for (const file of files) {
      const extension = file.name.split(".").pop()?.toLowerCase() || "";

      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name}: Unsupported format`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: File exceeds 25 MB`);
        continue;
      }

      try {
        const saved = await saveDocument(file);
        savedDocuments.push(saved);
      } catch (error) {
        console.error("Upload failed:", error);
        errors.push(`${file.name}: Could not save file`);
      }
    }

    if (savedDocuments.length > 0) {
      setDocuments((previous) => [
        ...savedDocuments,
        ...previous,
      ]);
    }

    setIsUploading(false);

    if (errors.length > 0) {
      setUploadMessage(
        `${savedDocuments.length} saved. ${errors.join("; ")}`
      );
    } else if (savedDocuments.length > 0) {
      setUploadMessage(
        `${savedDocuments.length} document(s) saved successfully.`
      );
    }

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  // Delete a document
  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      await deleteDocument(id);

      setDocuments((previous) =>
        previous.filter((document) => document.id !== id)
      );

      setUploadMessage("Document deleted successfully.");
    } catch (error) {
      console.error(error);
      setUploadMessage("Could not delete document.");
    }
  }
  // Open document in reader
function handleOpenDocument(doc: StoredDocument) {
  setSelectedDocument(doc);
}
// Open document in editor
function handleEditDocument(doc: StoredDocument) {
  setEditingDocument(doc);
}
// Close document editor
function handleCloseEditor() {
  setEditingDocument(null);
}
async function handleSaveEditedContent() {
  if (!editingDocument) {
  setPdfPageCount(0);
  return;
  }

  try {
    setIsSavingEditor(true);
    setEditorSaveMessage("");

    const updatedDocument = await saveEditedContent(
      editingDocument.id,
      editorContent
    );

    setDocuments((previousDocuments) =>
      previousDocuments.map((doc) =>
        doc.id === updatedDocument.id ? updatedDocument : doc
      )
    );

    setEditingDocument(updatedDocument);
    setEditorSaveMessage("Changes saved successfully!");
  } catch (error) {
    console.error("Could not save edited document:", error);
    setEditorSaveMessage("Failed to save changes. Please try again.");
  } finally {
    setIsSavingEditor(false);
  }
}
async function handleDownloadEditedDocument() {
  if (!editingDocument) return;

  try {
    const fileType = editingDocument.type
      .toUpperCase()
      .replace(".", "");

    let blob: Blob;

    if (fileType === "TXT") {
      blob = new Blob([editorContent], {
        type: "text/plain;charset=utf-8",
      });
    } else if (fileType === "DOCX") {
      const paragraphs = editorContent.split(/\r?\n/).map(
        (line) =>
          new Paragraph({
            children: [new TextRun(line)],
          })
      );

      const wordDocument = new Document({
        sections: [
          {
            properties: {},
            children: paragraphs,
          },
        ],
      });

      blob = await Packer.toBlob(wordDocument);
    } else {
      setEditorSaveMessage(
        "Download is supported only for TXT and DOCX."
      );
      return;
    }

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `edited-${editingDocument.name.replace(/\.[^/.]+$/, "")}.${fileType.toLowerCase()}`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(downloadUrl);

    setEditorSaveMessage("Edited document downloaded successfully!");
  } catch (error) {
    console.error("Edited document download failed:", error);
    setEditorSaveMessage("Could not download the edited document.");
  }
}
// Download the original document
function handleDownloadDocument(doc: StoredDocument) {
  try {
    const downloadUrl = URL.createObjectURL(doc.file);

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = doc.name || doc.file.name;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Release the temporary download URL
    window.setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 1000);
  } catch (error) {
    console.error("Document download failed:", error);
    setUploadMessage("Could not download this document.");
  }
}
// Close document reader
function handleCloseReader() {
  setSelectedDocument(null);
  setReaderText("");
  setReaderError(null);
  setIsReaderLoading(false);
}

  // Search
  const filteredDocuments = useMemo(() => {
  let result = [...documents];

  // Search documents by name
  result = result.filter((doc) =>
    doc.name.toLowerCase().includes(search.toLowerCase())
  );

  // Filter by file format
  if (fileFilter !== "all") {
    if (fileFilter === "images") {
      result = result.filter((doc) =>
        ["JPG", "JPEG", "PNG"].includes(doc.type)
      );
    } else {
      result = result.filter(
        (doc) => doc.type.toLowerCase() === fileFilter
      );
    }
  }

  // Show favourites only
  if (activeNav === "Favourites") {
    result = result.filter((doc) => doc.isFavorite);
  }

  // Sorting
  result.sort((a, b) => {
    switch (sortBy) {
      case "oldest":
        return new Date(a.date).getTime() -
          new Date(b.date).getTime();

      case "name-asc":
        return a.name.localeCompare(b.name);

      case "name-desc":
        return b.name.localeCompare(a.name);

      case "size-largest":
        return parseFloat(b.size) - parseFloat(a.size);

      case "size-smallest":
        return parseFloat(a.size) - parseFloat(b.size);

      case "newest":
      default:
        return new Date(b.date).getTime() -
          new Date(a.date).getTime();
    }
  });

  return result;
}, [documents, search, fileFilter, sortBy, activeNav]);
  // Rename a document
async function handleRename(id: string, currentName: string) {
  const newName = window.prompt(
    "Enter the new document name:",
    currentName
  );

  if (newName === null) return;

  const trimmedName = newName.trim();

  if (!trimmedName) {
    setUploadMessage("Document name cannot be empty.");
    return;
  }

  try {
    const updated = await updateDocument(id, {
      name: trimmedName,
    });

    setDocuments((previous) =>
      previous.map((doc) =>
        doc.id === id ? updated : doc
      )
    );

    setUploadMessage("Document renamed successfully.");
  } catch (error) {
    console.error(error);
    setUploadMessage("Could not rename document.");
  }
}
// Toggle document favourite
async function handleFavorite(
  id: string,
  currentFavorite: boolean
) {
  try {
    const updated = await updateDocument(id, {
      isFavorite: !currentFavorite,
    });

    setDocuments((previous) =>
      previous.map((doc) =>
        doc.id === id ? updated : doc
      )
    );

    setUploadMessage(
      updated.isFavorite
        ? "Added to favourites."
        : "Removed from favourites."
    );
  } catch (error) {
    console.error(error);
    setUploadMessage("Could not update favourite.");
  }
}

  // AI prompt placeholder
  function handlePromptSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!prompt.trim()) return;

    alert(
      "AI integration will be added in a later phase.\n" +
      "Your prompt: " + prompt
    );

    setPrompt("");
  }

  // Drag and drop
  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    void handleUpload(event.dataTransfer.files);
  }

  if (!userName) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <FileText size={22} />
          </div>

          <div>
            <h2>DocuMind</h2>
            <span>AI WORKSPACE</span>
          </div>
        </div>

        <button
          className="new-document"
          onClick={() => fileInput.current?.click()}
        >
          <Plus size={18} />
          New document
        </button>

        <p className="nav-label">WORKSPACE</p>

        <nav className="navigation">

          {[
            { name: "Home", icon: Home },
            { name: "My Documents", icon: FolderOpen },
            { name: "Recent", icon: Clock3 },
            { name: "Favourites", icon: Star },
          ].map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${
                activeNav === name ? "active" : ""
              }`}
              onClick={() => setActiveNav(name)}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}

        </nav>

        <div className="sidebar-bottom">

          <button
            className={`nav-item ${
              activeNav === "Settings" ? "active" : ""
            }`}
            onClick={() => setActiveNav("Settings")}
          >
            <Settings size={18} />
            Settings
          </button>

          <button
            className="nav-item"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>

          <div className="user-profile">
            <div className="avatar">
              {userName.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{userName}</strong>
              <span>Personal workspace</span>
            </div>
          </div>

        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        <header className="topbar">

          <div className="breadcrumb">
            Workspace <span>/</span> {activeNav}
          </div>

          <div className="topbar-right">

            <div className="search-box">
              <Search size={17} />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search documents..."
              />

              <kbd>⌘ K</kbd>
            </div>

            <div className="avatar small">
              {userName.charAt(0).toUpperCase()}
            </div>

          </div>

        </header>

        <section className="dashboard">

          {/* WELCOME */}
          <div className="welcome-row">

            <div>
              <p className="eyebrow">
                YOUR PERSONAL DOCUMENT SPACE
              </p>

              <h1>
                Welcome, {userName} <span>✦</span>
              </h1>

              <p className="subtitle">
                Everything you need to work smarter with your documents.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => fileInput.current?.click()}
            >
              <Plus size={18} />
              Upload document
            </button>

          </div>

          {/* AI BANNER */}
          <div className="ai-banner">

            <div className="ai-banner-icon">
              <Sparkles size={24} />
            </div>

            <div className="ai-banner-copy">
              <span>YOUR AI DOCUMENT ASSISTANT</span>

              <h2>
                What would you like to work on today?
              </h2>

              <p>
                Ask AI to summarize, rewrite, explain or improve your documents.
              </p>
            </div>

            <div className="ai-decoration">✳</div>

          </div>

          {/* AI PROMPT */}
          <form
            className="prompt-box"
            onSubmit={handlePromptSubmit}
          >

            <Sparkles size={19} />

            <input
              value={prompt}
              onChange={(event) =>
                setPrompt(event.target.value)
              }
              placeholder="Ask AI anything about your documents..."
            />

            <button type="submit">
              Ask AI <ArrowUpRight size={16} />
            </button>

          </form>

          {/* DOCUMENT HEADING */}
          <div className="section-heading">

            <div>
              <h2>Recent documents</h2>
              <p>Your latest work, all in one place.</p>
            </div>

            <span className="text-button">
              {documents.length} documents
            </span>

          </div>
          {/* Document Filter and Sort Controls */}
<div className="document-toolbar">

  <div className="toolbar-control">
    <label htmlFor="fileFilter">Filter by type</label>

    <select
      id="fileFilter"
      value={fileFilter}
      onChange={(e) => setFileFilter(e.target.value)}
    >
      <option value="all">All Files</option>
      <option value="pdf">PDF</option>
      <option value="docx">DOCX</option>
      <option value="txt">TXT</option>
      <option value="images">Images</option>
      <option value="zip">ZIP</option>
    </select>
  </div>

  <div className="toolbar-control">
    <label htmlFor="sortBy">Sort by</label>

    <select
      id="sortBy"
      value={sortBy}
      onChange={(e) => setSortBy(e.target.value)}
    >
      <option value="newest">Newest First</option>
      <option value="oldest">Oldest First</option>
      <option value="name-asc">Name: A to Z</option>
      <option value="name-desc">Name: Z to A</option>
      <option value="size-largest">Largest First</option>
      <option value="size-smallest">Smallest First</option>
    </select>
  </div>

</div>
<div className="view-toggle">
  <button
    type="button"
    className={`view-button ${
      viewMode === "grid" ? "active" : ""
    }`}
    onClick={() => setViewMode("grid")}
    title="Grid view"
    aria-label="Grid view"
  >
    <LayoutGrid size={18} />
  </button>

  <button
    type="button"
    className={`view-button ${
      viewMode === "list" ? "active" : ""
    }`}
    onClick={() => setViewMode("list")}
    title="List view"
    aria-label="List view"
  >
    <List size={18} />
  </button>
</div>

          {/* DOCUMENT GRID */}
          <div
  className={`document-grid ${
    viewMode === "list" ? "documents-list-view" : ""
  }`}
>

            {filteredDocuments.map((doc) => (

              <article
                className="document-card"
                key={doc.id}
              >

                <div className="document-card-top">

  <div
    className={`file-icon ${doc.type.toLowerCase()}`}
  >
    {["JPG", "JPEG", "PNG"].includes(doc.type) ? (
      <FileImage size={22} />
    ) : (
      <FileText size={22} />
    )}
  </div>

  <div className="document-actions">

    {/* Favourite */}
    <button
      className={`action-button ${
        doc.isFavorite ? "favorite-active" : ""
      }`}
      title={
        doc.isFavorite
          ? "Remove from favourites"
          : "Add to favourites"
      }
      onClick={() =>
        void handleFavorite(doc.id, !!doc.isFavorite)
      }
    >
      <Star
        size={17}
        fill={doc.isFavorite ? "currentColor" : "none"}
      />
    </button>

    {/* Rename */}
    <button
      className="action-button"
      title="Rename document"
      onClick={() => void handleRename(doc.id, doc.name)}
    >
      <Pencil size={17} />
    </button>

    {/* Delete */}
    <button
      className="more-button"
      aria-label={`Delete ${doc.name}`}
      onClick={() => void handleDelete(doc.id)}
      title="Delete document"
    >
      <Trash2 size={17} />
    </button>

  </div>

</div>

                <h3>{doc.name}</h3>

                <p>
                  {doc.type} · {doc.size}
                </p>

                <div className="document-card-footer">
                 <span>{doc.date}</span>
 {/* EDIT BUTTON */}
  <button
    className="edit-document-button"
    onClick={() => handleEditDocument(doc)}
    title="Edit document"
  >
    <Pencil size={15} />
    Edit
  </button>

  {/* OPEN BUTTON */}
  <button
    className="open-document-button"
    onClick={() => handleOpenDocument(doc)}
    title="Open document"
  >
    Open
    <ArrowUpRight size={16} />
  </button>

</div>


              </article>

            ))}

            {filteredDocuments.length === 0 && (

              <p className="empty-state">
                {documents.length === 0
                  ? "No documents uploaded yet. Choose a file to get started."
                  : "No documents found. Try another search."}
              </p>

            )}

          </div>

          {/* UPLOAD AREA */}
          <div
            className={`upload-panel ${
              isDragging ? "drag-active" : ""
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >

            <div className="upload-icon">
              <UploadCloud size={25} />
            </div>

            <div>
              <h3>
                {isDragging
                  ? "Drop your documents here"
                  : "Bring your documents to life"}
              </h3>

              <p>
                Drag and drop your files here or choose them from your computer.
              </p>

              <span>
                PDF · DOCX · TXT · JPG · PNG · ZIP · Maximum 25 MB per file
              </span>
            </div>

            <button
              className="secondary-button"
              disabled={isUploading}
              onClick={() => fileInput.current?.click()}
            >
              <FilePlus2 size={17} />

              {isUploading ? "Saving..." : "Choose files"}
            </button>

          </div>

          {uploadMessage && (
            <p role="status" className="upload-message">
              {uploadMessage}
            </p>
          )}

          {isUploading && (
            <p role="status" className="upload-message">
              Saving files to this browser...
            </p>
          )}

          {/* FOOTER */}
          <footer className="dashboard-footer">
            <Command size={14} />
            Your workspace, powered by AI.
          </footer>

        </section>
        {/* DOCUMENT READER MODAL */}
{selectedDocument && (
      <div
       className="reader-overlay"
       onClick={handleCloseReader}
    >
    <div
      className="reader-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-title"
      onClick={(event) => event.stopPropagation()}
    >
      {/* Reader Header */}
      <div className="reader-header">
        <div className="reader-document-info">
          <FileText size={22} />

          <div>
            <h2 id="reader-title">
              {selectedDocument.name}
            </h2>

            <p>
              {selectedDocument.type} · {selectedDocument.size}
            </p>
          </div>
        </div>

      {/* DOWNLOAD BUTTON */}
             <button
               className="reader-download-button"
                onClick={() => handleDownloadDocument(selectedDocument)}
                title="Download original document"
                    >
                <Download size={17} />
                <span>Download</span>
                </button>

                 {/* CLOSE BUTTON */}
                <button
                 className="reader-close-button"
                 onClick={handleCloseReader}
                 aria-label="Close document reader"
                title="Close"
                >
                <X size={21} />
                </button>

            </div>


      {/* Reader Content */}
      
<div className="reader-content">

  {/* PDF PREVIEW */}
  {selectedDocument.type.toUpperCase().replace(".", "") === "PDF" ? (
    readerUrl ? (
      <iframe
        className="pdf-preview"
        src={readerUrl}
        title={`Preview of ${selectedDocument.name}`}
      />
    ) : (
      <p className="reader-loading">
        Loading PDF preview...
      </p>
    )
  ) : null}

  {/* IMAGE PREVIEW */}
  {["JPG", "JPEG", "PNG"].includes(
    selectedDocument.type.toUpperCase().replace(".", "")
  ) ? (
    imagePreviewUrl ? (
      <div className="image-preview-container">
        <img
          src={imagePreviewUrl}
          alt={selectedDocument.name}
          className="document-image-preview"
        />
      </div>
    ) : (
      <p className="reader-loading">
        Loading image preview...
      </p>
    )
  ) : null}

  {/* DOCX AND TXT READER */}
  {["DOCX", "TXT"].includes(
    selectedDocument.type.toUpperCase().replace(".", "")
  ) ? (
    <div className="text-preview-container">

      {isReaderLoading ? (
        <p className="reader-loading">
          Reading document...
        </p>
      ) : readerError ? (
        <p className="reader-error">
          {readerError}
        </p>
      ) : (
        <pre className="document-text-preview">
          {readerText || "This document does not contain readable text."}
        </pre>
      )}

    </div>
  ) : null}

  {/* UNSUPPORTED FILE FORMAT */}
  {!["PDF", "DOCX", "TXT", "JPG", "JPEG", "PNG"].includes(
    selectedDocument.type.toUpperCase().replace(".", "")
  ) ? (
    <div className="reader-placeholder">
      <FileText size={48} />
      <h3>Preview Not Available</h3>
      <p>
        Preview is not currently supported for this file format.
      </p>
    </div>
  ) : null}
</div>

    </div>
  </div>
)}

{/* DOCUMENT EDITOR MODAL */}
{editingDocument && (
  <div
    className="editor-overlay"
    onClick={handleCloseEditor}
  >
    <div
      className="editor-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-title"
      onClick={(event) => event.stopPropagation()}
    >
      {/* EDITOR HEADER */}
      <div className="editor-header">

        <div className="editor-document-info">
          <Pencil size={22} />

          <div>
            <h2 id="editor-title">
              {editingDocument.name}
            </h2>

            <p>
              {editingDocument.type} Document
            </p>
          </div>
        </div>

        <button
          className="editor-close-button"
          onClick={handleCloseEditor}
          title="Close editor"
          aria-label="Close document editor"
        >
          <X size={21} />
        </button>

      </div>

      {/* EDITOR TOOLBAR */}
<div className="editor-toolbar">
  <span className="editor-status">Document Editor</span>

  <div className="editor-toolbar-actions">
    <span className="editor-format">
      {editingDocument.type.toUpperCase()} Format
    </span>

    <button
      className="editor-save-button"
      onClick={handleSaveEditedContent}
      disabled={isSavingEditor || isEditorLoading || !!editorError}
    >
      {isSavingEditor ? "Saving..." : "Save Changes"}
    </button>
    <button
  className="editor-download-button"
  onClick={handleDownloadEditedDocument}
  disabled={isEditorLoading || !!editorError}
>
  Download Edited
</button>
  </div>
</div>

      

{/* EDITOR BODY */}
<div className="editor-body">

  {isEditorLoading ? (
    <div className="editor-placeholder">
      <p>Loading document content...</p>
    </div>
  ) : editorError ? (
    <div className="editor-placeholder">
      <FileText size={42} />
      <h3>Cannot Load Document</h3>
      <p>{editorError}</p>
    </div>
  ) : editingDocument.type.toUpperCase() === "PDF" ? (

    /* PDF EDITING WORKSPACE */
    <div className="pdf-workspace">

      {/* LEFT SIDEBAR */}
      <aside className="pdf-sidebar">

        <div className="pdf-sidebar-heading">
          <span>PAGE THUMBNAILS</span>
          <span>{pdfPageCount} Pages</span>
        </div>

        <div className="pdf-thumbnail-list">

          {Array.from(
            { length: Math.min(pdfPageCount, 10) },
            (_, index) => index + 1
          ).map((pageNumber) => (

            <div
              className="pdf-thumbnail-item"
              key={pageNumber}
            >
              <div className="pdf-thumbnail-paper">
                <div className="pdf-mini-title"></div>
                <div className="pdf-mini-line"></div>
                <div className="pdf-mini-line"></div>
                <div className="pdf-mini-line short"></div>
                <div className="pdf-mini-gap"></div>
                <div className="pdf-mini-line"></div>
                <div className="pdf-mini-line"></div>
                <div className="pdf-mini-line short"></div>
              </div>

              <span>Page {pageNumber}</span>
            </div>

          ))}

          {pdfPageCount > 10 && (
            <div className="pdf-more-pages">
              + {pdfPageCount - 10} more pages
            </div>
          )}

        </div>
      </aside>

      {/* MAIN PDF CANVAS */}
      <main className="pdf-canvas-area">

        <div className="pdf-canvas-toolbar">
          <div>
            <span className="pdf-canvas-title">
              Editing PDF Content
            </span>

            <span className="pdf-canvas-subtitle">
              Changes will be included in your regenerated PDF.
            </span>
          </div>

          <span className="pdf-page-indicator">
            {pdfPageCount} Pages
          </span>
        </div>

        <div className="pdf-document-stage">

          <div className="pdf-document-page">

            <div className="pdf-page-header">
              <span>DOCUMIND DOCUMENT WORKSPACE</span>
              <span>EDITABLE CONTENT</span>
            </div>

            <div className="pdf-page-content">

              <textarea
                className="pdf-page-textarea"
                value={editorContent}
                onChange={(event) =>
                  setEditorContent(event.target.value)
                }
                placeholder="Your extracted PDF content will appear here..."
                spellCheck={true}
              />

            </div>

            <div className="pdf-page-footer">
              <span>{editingDocument.name}</span>
              <span>Original PDF: {pdfPageCount} pages</span>
            </div>

          </div>
        </div>

        <div className="pdf-editor-footer">

          <span>Characters: {editorContent.length}</span>

          <span>
            Words: {
              editorContent.trim()
                ? editorContent.trim().split(/\s+/).length
                : 0
            }
          </span>

          <span className="editor-save-message">
            {editorSaveMessage}
          </span>

        </div>

      </main>
    </div>

  ) : (

    /* EXISTING DOCX AND TXT EDITOR */
    <div className="editor-text-container">

      <div className="editor-content-label">
        Document Content
      </div>

      <textarea
        className="editor-textarea"
        value={editorContent}
        onChange={(event) =>
          setEditorContent(event.target.value)
        }
        placeholder="Start editing your document..."
        spellCheck={true}
      />

      <div className="editor-footer">

        <span className="editor-save-message">
          {editorSaveMessage}
        </span>

        <span>
          Characters: {editorContent.length}
        </span>

        <span>
          Words: {
            editorContent.trim()
              ? editorContent.trim().split(/\s+/).length
              : 0
          }
        </span>

        <span>Editing</span>

      </div>
    </div>
  )}

</div>



    </div>
  </div>
)}


        {/* HIDDEN FILE INPUT */}
        <input
          ref={fileInput}
          type="file"
          hidden
          multiple
          accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.zip"
          onChange={(event) => {
            void handleUpload(event.target.files);
          }}
        />

      </main>

    </div>
  );
}

export default App;
