import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';

// ---------------------------------------------------------------
// DingTek GS501 Ultrasonic Bin Sensor — Adapter Route
//
// In the DingTek Cloud Platform (iotsense.dingtek.com):
//   Device → HTTP Callback (or "Data Push")
//   URL: https://your-app.vercel.app/api/telemetry-dingtek
//   Method: POST
//   Add header:  x-dingtek-key: <your DINGTEK_WEBHOOK_KEY>
//
// DingTek GS501 sends:
//  {
//    "devEUI": "A84041XXXXXX",
//    "data": {
//      "distance": 45,       <- cm from sensor to waste top
//      "battery": 3.6,       <- volts (3.0-3.6V range)
//      "temperature": 28,
//      "rssi": -87
//    },
//    "time": "2025-04-03T10:22:00Z"
//  }
// ---------------------------------------------------------------

function getDb() {
  const app = getApps().length === 0
    ? initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
        appId: process.env.FIREBASE_APP_ID,
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
      })
    : getApps()[0];
  return getFirestore(app, process.env.FIREBASE_FIRESTORE_DATABASE_ID!);
}

interface DingTekPayload {
  devEUI?: string;
  data?: {
    distance?: number;    // cm
    battery?: number;     // volts (3.0 - 3.6)
    temperature?: number;
    rssi?: number;
  };
  time?: string;
}

// Convert DingTek battery voltage (3.0-3.6V) to percentage
function voltsToPercent(volts: number): number {
  const min = 3.0, max = 3.6;
  const pct = ((volts - min) / (max - min)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function calculateFillLevel(distanceCm: number, binHeightCm: number): number {
  const fill = (1 - distanceCm / binHeightCm) * 100;
  return Math.max(0, Math.min(100, Math.round(fill)));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const webhookKey = req.headers['x-dingtek-key'];
  if (webhookKey !== process.env.DINGTEK_WEBHOOK_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const body = req.body as DingTekPayload;
    const devEUI = body?.devEUI;
    const sensorData = body?.data;

    if (!devEUI || !sensorData) {
      return res.status(400).json({ error: 'Invalid DingTek payload' });
    }

    if (sensorData.distance === undefined) {
      return res.status(400).json({ error: 'Missing distance reading' });
    }

    const db = getDb();

    // Look up device by devEUI field (stored when registering device in Sortyx UI)
    const q = query(collection(db, 'devices'), where('devEUI', '==', devEUI));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      console.warn(`DingTek devEUI not found in Sortyx: ${devEUI}`);
      return res.status(404).json({
        error: `Device "${devEUI}" not registered. Add it in Sortyx Device Management with this devEUI.`,
      });
    }

    const deviceDoc = snapshot.docs[0];
    const deviceData = deviceDoc.data();
    const deviceId = deviceDoc.id;
    const binHeight: number = deviceData?.height || 100;

    const fillLevel = calculateFillLevel(sensorData.distance, binHeight);

    // DingTek sends battery as volts — convert to percentage
    const batteryLevel = sensorData.battery
      ? voltsToPercent(sensorData.battery)
      : 100;

    const temperature = sensorData.temperature ?? 25;

    // Save telemetry — Monitoring page updates instantly via onSnapshot
    await setDoc(doc(collection(db, 'telemetry')), {
      deviceId,
      fillLevel,
      batteryLevel,
      temperature,
      ownerId: deviceData.ownerId,
      timestamp: body.time || new Date().toISOString(),
      source: 'dingtek',
      devEUI,
    });

    // Auto-alerts
    if (fillLevel >= 90) {
      await setDoc(doc(collection(db, 'alerts')), {
        time: new Date().toISOString(),
        device: deviceData.name,
        deviceId,
        type: 'Full',
        severity: 'critical',
        status: 'open',
        ownerId: deviceData.ownerId,
      });
    }

    if (batteryLevel <= 20) {
      await setDoc(doc(collection(db, 'alerts')), {
        time: new Date().toISOString(),
        device: deviceData.name,
        deviceId,
        type: 'Battery',
        severity: 'warning',
        status: 'open',
        ownerId: deviceData.ownerId,
      });
    }

    return res.status(200).json({ status: 'received', device: deviceData.name, fillLevel, batteryLevel });
  } catch (err) {
    console.error('DingTek handler error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
