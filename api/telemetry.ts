import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, collection } from 'firebase/firestore';

// Initialize Firebase (safe to call multiple times in serverless)
function getDb() {
  const firebaseConfig = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    appId: process.env.FIREBASE_APP_ID,
    apiKey: process.env.FIREBASE_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  };

  const app = getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApps()[0];

  return getFirestore(app, process.env.FIREBASE_FIRESTORE_DATABASE_ID!);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { deviceId, fillLevel, batteryLevel, temperature, apiKey } = req.body;

  // 1. API key check
  const validKey = process.env.TELEMETRY_API_KEY;
  if (!validKey || apiKey !== validKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // 2. Required field validation
  if (!deviceId || fillLevel === undefined) {
    return res.status(400).json({ error: 'Missing required fields: deviceId and fillLevel' });
  }

  // 3. Value range validation
  const fill = Number(fillLevel);
  const battery = Number(batteryLevel ?? 100);
  const temp = Number(temperature ?? 25);

  if (fill < 0 || fill > 100) {
    return res.status(400).json({ error: 'fillLevel must be between 0 and 100' });
  }

  try {
    const db = getDb();

    // 4. Find device to get ownerId
    const deviceRef = doc(db, 'devices', deviceId);
    const deviceDoc = await getDoc(deviceRef);

    if (!deviceDoc.exists()) {
      return res.status(404).json({ error: 'Device not registered. Add this device in Device Management first.' });
    }

    const deviceData = deviceDoc.data();
    const ownerId = deviceData?.ownerId;

    // 5. Save telemetry record
    const telemetryRef = doc(collection(db, 'telemetry'));
    await setDoc(telemetryRef, {
      deviceId,
      fillLevel: fill,
      batteryLevel: battery,
      temperature: temp,
      ownerId,
      timestamp: new Date().toISOString(),
    });

    // 6. Auto-alert if bin is >= 90% full
    if (fill >= 90) {
      const alertRef = doc(collection(db, 'alerts'));
      await setDoc(alertRef, {
        time: new Date().toISOString(),
        device: deviceData?.name || 'Unknown Device',
        deviceId,
        type: 'Full',
        severity: 'critical',
        status: 'open',
        ownerId,
      });
    }

    // 7. Auto-alert if battery is <= 20%
    if (battery <= 20) {
      const alertRef = doc(collection(db, 'alerts'));
      await setDoc(alertRef, {
        time: new Date().toISOString(),
        device: deviceData?.name || 'Unknown Device',
        deviceId,
        type: 'Battery',
        severity: 'warning',
        status: 'open',
        ownerId,
      });
    }

    return res.status(200).json({
      status: 'received',
      message: 'Telemetry saved successfully',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Telemetry error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
