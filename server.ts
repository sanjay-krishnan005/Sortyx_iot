import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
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
