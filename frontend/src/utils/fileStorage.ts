
export interface StoredDocument {
  id: string;
  name: string;
  type: string;
  size: string;
  date: string;
  file: File;
  isFavorite?: boolean;
  editedContent?: string;
}
const DB_NAME = "DocuMindDatabase";
const STORE_NAME = "documents";
const DB_VERSION = 1;

// Open or create the browser database
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(request.error || new Error("Database could not open."));
    };
  });
}

// Save an actual file in IndexedDB
export async function saveDocument(
  file: File
): Promise<StoredDocument> {
  const db = await openDatabase();

  const extension = file.name.split(".").pop()?.toUpperCase() || "FILE";

  const document: StoredDocument = {
    id: crypto.randomUUID(),
    name: file.name,
    type: extension,
    size: `${(file.size / 1024).toFixed(1)} KB`,
    date: new Date().toLocaleString(),
    file,
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    store.put(document);

    transaction.oncomplete = () => {
      db.close();
      resolve(document);
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("File could not be saved."));
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("File storage was aborted."));
    };
  });
}

// Retrieve all uploaded documents
export async function getAllDocuments(): Promise<StoredDocument[]> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const documents = request.result as StoredDocument[];

      db.close();

      resolve(
        documents.sort(
          (a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
        )
      );
    };

    request.onerror = () => {
      db.close();
      reject(request.error || new Error("Could not load documents."));
    };
  });
}

// Delete a document from browser storage
export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    store.delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Could not delete document."));
    };
  });
}
// Update document information
export async function updateDocument(
  id: string,
  updates: Partial<Pick<StoredDocument, "name" | "isFavorite">>
): Promise<StoredDocument> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    const request = store.get(id);

    request.onsuccess = () => {
      const document = request.result as StoredDocument | undefined;

      if (!document) {
        transaction.abort();
        return;
      }

      const updatedDocument: StoredDocument = {
        ...document,
        ...updates,
      };

      store.put(updatedDocument);

      transaction.oncomplete = () => {
        db.close();
        resolve(updatedDocument);
      };
    };

    request.onerror = () => {
      db.close();
      reject(request.error || new Error("Could not find document."));
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Could not update document."));
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("Document update was aborted."));
    };
  });
}
// Save edited document content
export async function saveEditedContent(
  id: string,
  editedContent: string
): Promise<StoredDocument> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    const request = store.get(id);

    request.onsuccess = () => {
      const document = request.result as StoredDocument | undefined;

      if (!document) {
        transaction.abort();
        return;
      }

      const updatedDocument: StoredDocument = {
        ...document,
        editedContent,
        date: new Date().toLocaleString(),
      };

      store.put(updatedDocument);

      transaction.oncomplete = () => {
        db.close();
        resolve(updatedDocument);
      };
    };

    request.onerror = () => {
      db.close();
      reject(request.error || new Error("Could not find document."));
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Could not save edited content."));
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("Saving edited content was aborted."));
    };
  });
}