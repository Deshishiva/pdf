import React, { useState, useMemo, useRef } from "react";
import API from "./utils/api";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";
import "react-pdf/dist/esm/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

export default function App() {
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [docInfo, setDocInfo] = useState(null);
  const [numPages, setNumPages] = useState(null);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const fileRef = useRef(null);

  const chooseFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    setDocInfo(null);
    setMessages([]);
  };

  const upload = async () => {
    if (!file) return alert("Choose a PDF first");
    setUploading(true);
    const form = new FormData();
    form.append("pdf", file);
    try {
      const res = await API.post("/upload", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setDocInfo({
        fileName: res.data.fileName || file.name,
        totalPages: res.data.totalPages || res.data.pages || null
      });
      setMessages([{ role: "system", text: `Uploaded ${res.data.fileName} (${res.data.totalPages} pages)` }]);
    } catch (err) {
      console.error(err);
      alert("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const sendQuestion = async () => {
    const q = input.trim();
    if (!q) return;
    if (!docInfo) return alert("Upload the file to the server first");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    try {
      const res = await API.post("/chat", { question: q });
      const answer = res.data.answer || "No answer from server";
      setMessages((m) => [...m, { role: "bot", text: answer }]);
    } catch (err) {
      console.error(err);
      setMessages((m) => [...m, { role: "bot", text: "Server error" }]);
    }
  };

  const pdfView = useMemo(() => {
    if (!fileUrl) return <p className="text-gray-500">Upload a PDF to preview</p>;
    return (
      <Document
        file={fileUrl}
        onLoadSuccess={({ numPages }) => {
          setNumPages(numPages);
          if (!docInfo) setDocInfo((d) => ({ ...(d || {}), totalPages: numPages }));
        }}
        loading={<p className="text-gray-500">Loading PDF...</p>}
        error={<p className="text-red-500">Failed to load PDF.</p>}
      >
        {Array.from(new Array(numPages || 0), (_, i) => (
          <div key={i} className="mb-8 flex flex-col items-center">
            <Page pageNumber={i + 1} width={600} />
            <p className="text-sm text-gray-600 mt-2">Page {i + 1} of {numPages}</p>
          </div>
        ))}
      </Document>
    );
  }, [fileUrl, numPages]);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      <div className="flex-1 p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">NotebookLM — PDF AI</h1>
          <div className="text-sm text-gray-600">
            {docInfo ? (
              <span>{docInfo.fileName} · {docInfo.totalPages} pages</span>
            ) : (
              <span>No file uploaded</span>
            )}
          </div>
        </div>

        <div className="bg-white p-4 rounded shadow mb-4 flex items-center gap-4">
          <input ref={fileRef} type="file" accept="application/pdf" onChange={chooseFile} />
          <button onClick={upload} disabled={!file || uploading} className="bg-blue-600 text-white px-3 py-2 rounded">
            {uploading ? "Uploading..." : (docInfo ? "Re-upload" : "Upload to server")}
          </button>
          <button onClick={() => { setFile(null); setFileUrl(null); setDocInfo(null); setNumPages(null); setMessages([]); if (fileRef.current) fileRef.current.value = null; }} className="ml-auto text-sm text-gray-600">
            Reset
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-white rounded p-4 shadow">
          {pdfView}
        </div>
      </div>

      <div className="w-[420px] bg-white border-l flex flex-col">
        <div className="p-4 border-b font-semibold bg-gray-50">Chat</div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`max-w-[85%] p-3 rounded-lg ${m.role === "user" ? "bg-blue-100 ml-auto" : "bg-gray-100"}`}>
              {m.text}
            </div>
          ))}
        </div>

        <div className="p-3 border-t flex bg-gray-50">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about the document..." className="flex-1 border rounded px-3 py-2" />
          <button onClick={sendQuestion} className="ml-2 bg-green-600 text-white px-4 py-2 rounded">Send</button>
        </div>
      </div>
    </div>
  );
}
