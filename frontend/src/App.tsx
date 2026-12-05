
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  Home,
  FolderOpen,
  Clock3,
  Star,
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
} from "lucide-react";

import Login from "./Login";
import "./App.css";

import {
  saveDocument,
  getAllDocuments,
  deleteDocument,
  updateDocument,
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
  const [prompt, setPrompt] = useState("");
  // Document sorting and filtering
  const [sortBy, setSortBy] = useState("newest");
  const [fileFilter, setFileFilter] = useState("all");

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

          {/* DOCUMENT GRID */}
          <div className="document-grid">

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
                  <ArrowUpRight size={16} />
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
