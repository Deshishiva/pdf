import express from "express";
import cors from "cors";
import multer from "multer";
import OpenAI from "openai";
import { extractTextFromPDF } from "./utils/pdfHelper.js";

const app = express();
app.use(cors());
app.use(express.json());

// Optional security: simple API key header check
app.use((req, res, next) => {
  const key = req.headers["x-api-key"];
  if (process.env.SECRET_KEY && key !== process.env.SECRET_KEY) {
    return res.status(403).json({ error: "Unauthorized" });
  }
  next();
});

// Upload handler
const upload = multer({ storage: multer.memoryStorage() });

// OpenAI client
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY, // Set this in deployment platform
});

// Upload PDF endpoint
app.post("/upload", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const pdf = await extractTextFromPDF(req.file.buffer);
    pdf.fileName = req.file.originalname;
    req.app.locals.pdf = pdf;

    res.json({
      message: "PDF uploaded successfully",
      fileName: pdf.fileName,
      totalPages: pdf.totalPages,
    });
  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    res.status(500).json({ error: "Failed to process PDF" });
  }
});

// Chat endpoint
app.post("/chat", async (req, res) => {
  try {
    const { question } = req.body;
    const pdf = req.app.locals.pdf;

    if (!pdf) return res.json({ answer: "Please upload a PDF first." });

    const fullText = pdf.pages.map(p => `Page ${p.page}:\n${p.text}`).join("\n\n");

    const prompt = `
You are an assistant answering questions ONLY using this PDF.

PDF NAME: ${pdf.fileName}
TOTAL PAGES: ${pdf.totalPages}

CONTENT:
${fullText}

QUESTION:
${question}
    `;

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL, // Set this in deployment platform
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
    });

    res.json({ answer: completion.choices[0].message.content });
  } catch (error) {
    console.error("CHAT ERROR:", error);
    res.json({ answer: "Error generating answer." });
  }
});

// Listen on deployment port
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log("Backend running on port", PORT));
