import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { User } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimestamp(isoString: string) {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function logAction(user: User, action: string, details?: string) {
  try {
    await addDoc(collection(db, 'logs'), {
      action,
      user: user.name,
      userId: user.uid,
      time: new Date().toISOString(),
      details: details || null
    });
  } catch (error) {
    console.error("Failed to log action", error);
  }
}
