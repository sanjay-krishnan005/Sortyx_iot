import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
import { GoogleGenAI } from '@google/genai';
import { getFirestore, doc, getDoc, setDoc, collection } from "firebase/firestore";
import firebaseConfig from "./firebase-applet-config.json";

// Initialize Firebase Client SDK (Works in Node.js and bypasses Admin SDK permission issues)
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Telemetry API Endpoint for Hardware Integration
  app.post("/api/telemetry", async (req, res) => {
    const { deviceId, fillLevel, batteryLevel, temperature, apiKey } = req.body;

    // 1. Security: API Key check
    const validKey = process.env.VITE_TELEMETRY_API_KEY || 'your_secret_key_here';
    if (apiKey !== validKey) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // 2. Validation
    if (!deviceId || fillLevel === undefined) {
      return res.status(400).json({ error: "Missing required data" });
    }

    try {
      // 3. Find device to get ownerId
      const deviceRef = doc(db, 'devices', deviceId);
      const deviceDoc = await getDoc(deviceRef);
      
      if (!deviceDoc.exists()) {
        return res.status(404).json({ error: "Device not registered" });
      }
      
      const deviceData = deviceDoc.data();
      const ownerId = deviceData?.ownerId;

      // 4. Save Telemetry
      const telemetryRef = doc(collection(db, 'telemetry'));
      await setDoc(telemetryRef, {
        deviceId,
        fillLevel: Number(fillLevel),
        batteryLevel: Number(batteryLevel || 100),
        temperature: Number(temperature || 25),
        ownerId,
        timestamp: new Date().toISOString()
      });

      // 5. Automatic Alert Generation (if bin is full)
      if (fillLevel >= 90) {
        const alertRef = doc(collection(db, 'alerts'));
        await setDoc(alertRef, {
          time: new Date().toISOString(),
          device: deviceData?.name || 'Unknown Device',
          deviceId,
          type: 'Full',
          severity: 'critical',
          status: 'open',
          ownerId
        });
      }

      res.json({ 
        status: "received", 
        message: "Telemetry data processed successfully",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Telemetry processing error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // AI Proxy Endpoint - server-side calls to Google GenAI (keeps API key secret)
  app.post('/api/ai', async (req, res) => {
    const serverKey = process.env.SORTYX_AI_SERVER_KEY || 'dev_sortyx_ai_key';
    const provided = (req.headers['x-sortyx-ai-key'] as string) || '';

    // In production require the server key; in development allow calls without it
    if (process.env.NODE_ENV === 'production' && provided !== serverKey) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { input, context } = req.body || {};
    if (!input) return res.status(400).json({ error: 'Missing input' });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const prompt = `Context: ${context || ''}\n\nUser Question: ${input}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        config: {
          systemInstruction: "You are Sortyx AI, a specialized AI twin for a smart waste management system. Be professional, helpful, and concise. If a bin is full or battery is low, mention it specifically. Use the provided context to answer accurately."
        }
      });

      // The response may expose text in different shapes depending on SDK version
      const text = (response as any).text || (response as any)?.candidates?.[0]?.content?.[0]?.text || '';

      res.json({ text });
    } catch (error) {
      console.error('AI proxy error:', error);
      res.status(500).json({ error: 'AI proxy error' });
    }
  });

  // Streaming AI Proxy Endpoint - returns chunked response for progressive rendering
  app.post('/api/ai/stream', async (req, res) => {
    const serverKey = process.env.SORTYX_AI_SERVER_KEY || 'dev_sortyx_ai_key';
    const provided = (req.headers['x-sortyx-ai-key'] as string) || '';

    if (process.env.NODE_ENV === 'production' && provided !== serverKey) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { input, context } = req.body || {};
    if (!input) return res.status(400).json({ error: 'Missing input' });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Context: ${context || ''}\n\nUser Question: ${input}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          { role: 'user', parts: [{ text: prompt }] }
        ],
        config: {
          systemInstruction: "You are Sortyx AI, a specialized AI twin for a smart waste management system. Be professional, helpful, and concise. If a bin is full or battery is low, mention it specifically. Use the provided context to answer accurately."
        }
      });

      const text = (response as any).text || (response as any)?.candidates?.[0]?.content?.[0]?.text || '';

      // Stream the text to the client in chunks
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');
      res.writeHead(200);

      const chunkSize = 80; // characters per chunk
      for (let i = 0; i < text.length; i += chunkSize) {
        const chunk = text.slice(i, i + chunkSize);
        res.write(chunk);
      }

      res.end();
    } catch (error) {
      console.error('AI stream proxy error:', error);
      res.status(500).json({ error: 'AI proxy error' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
