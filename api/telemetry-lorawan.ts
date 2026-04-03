import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, collection } from 'firebase/firestore';

// ---------------------------------------------------------------
// This route receives webhooks from The Things Network (TTN) or
// ChirpStack and converts their payload format into Sortyx format.
//
// In TTN Console:
//   Integrations → Webhooks → Add Webhook → Custom
//   URL: https://your-app.vercel.app/api/telemetry-lorawan
//   Add header:  x-lorawan-key: <your LORAWAN_WEBHOOK_KEY>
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

// TTN v3 payload shape (simplified)
interface TTNPayload {
  end_device_ids?: { device_id?: string };
  uplink_message?: {
    decoded_payload?: {
      // DingTek GS501 / generic ultrasonic sensor decoded fields
      distance?: number;       // cm from sensor to waste surface
      battery?: number;        // percentage 0-100
      temperature?: number;    // degrees C
      fill_level?: number;     // percentage 0-100 (if device pre-calculates)
    };
    f_port?: number;
  };
}

function calculateFillLevel(distanceCm: number, binHeightCm: number): number {
  // distance = space between sensor and waste
  // fill = (1 - distance/height) * 100
  const fill = (1 - distanceCm / binHeightCm) * 100;
  return Math.max(0, Math.min(100, Math.round(fill)));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  // Verify webhook key (set this in TTN header and Vercel env vars)
  const webhookKey = req.headers['x-lorawan-key'];
  if (webhookKey !== process.env.LORAWAN_WEBHOOK_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const body = req.body as TTNPayload;
    const deviceEui = body?.end_device_ids?.device_id;
    const decoded = body?.uplink_message?.decoded_payload;

    if (!deviceEui || !decoded) {
      return res.status(400).json({ error: 'Invalid TTN payload structure' });
    }

    const db = getDb();

    // Look up Sortyx device by LoRaWAN EUI stored in device name or a custom field
    // Convention: when registering device in Sortyx, set device name = TTN device_id
    // Or you can add a lorawanEui field to your Device type
    const deviceRef = doc(db, 'devices', deviceEui);
    const deviceDoc = await getDoc(deviceRef);

    if (!deviceDoc.exists()) {
      // Try searching by name (fallback) - log and skip for now
      console.warn(`LoRaWAN device not found in Sortyx: ${deviceEui}`);
      return res.status(404).json({ error: `Device ${deviceEui} not registered in Sortyx` });
    }

    const deviceData = deviceDoc.data();
    const binHeight = deviceData?.height || 100; // default 100cm

    // Calculate fill level from distance if not pre-calculated
    let fillLevel = decoded.fill_level;
    if (fillLevel === undefined && decoded.distance !== undefined) {
      fillLevel = calculateFillLevel(decoded.distance, binHeight);
    }
    if (fillLevel === undefined) {
      return res.status(400).json({ error: 'Cannot determine fill level from payload' });
    }

    const batteryLevel = decoded.battery ?? 100;
    const temperature = decoded.temperature ?? 25;

    // Save telemetry
    await setDoc(doc(collection(db, 'telemetry')), {
      deviceId: deviceEui,
      fillLevel,
      batteryLevel,
      temperature,
      ownerId: deviceData.ownerId,
      timestamp: new Date().toISOString(),
    });

    // Auto-alerts
    if (fillLevel >= 90) {
      await setDoc(doc(collection(db, 'alerts')), {
        time: new Date().toISOString(),
        device: deviceData.name,
        deviceId: deviceEui,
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
        deviceId: deviceEui,
        type: 'Battery',
        severity: 'warning',
        status: 'open',
        ownerId: deviceData.ownerId,
      });
    }

    return res.status(200).json({ status: 'received', fillLevel, batteryLevel });
  } catch (err) {
    console.error('LoRaWAN handler error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
