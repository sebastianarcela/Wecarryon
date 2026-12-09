import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CONFIG,
  INITIAL_TRIPS,
  INITIAL_AI_MEMORY,
} from '../data/defaults';

let currentApp = null;
let currentDb = null;

export function initFirebaseClient(firebaseConfig) {
  const cfg = firebaseConfig || DEFAULT_CONFIG.firebase;
  if (!cfg?.apiKey || !cfg?.projectId) return null;

  try {
    const existing = getApps().find((a) => a.name === 'wecarryon_app');
    if (existing) {
      currentApp = existing;
      currentDb = getFirestore(existing);
      return currentDb;
    }
    currentApp = initializeApp(cfg, 'wecarryon_app');
    currentDb = getFirestore(currentApp);
    return currentDb;
  } catch (err) {
    console.error('Error inicializando Firebase:', err);
    return null;
  }
}

export async function reinitFirebaseClient(firebaseConfig) {
  try {
    const existing = getApps().find((a) => a.name === 'wecarryon_app');
    if (existing) await deleteApp(existing);
  } catch (_) {}
  currentApp = null;
  currentDb = null;
  return initFirebaseClient(firebaseConfig);
}

export function getDb() {
  if (!currentDb) return initFirebaseClient(DEFAULT_CONFIG.firebase);
  return currentDb;
}

function deepMergeConfig(saved = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...saved,
    usaAddress: { ...DEFAULT_CONFIG.usaAddress, ...(saved.usaAddress || {}) },
    branding: { ...DEFAULT_CONFIG.branding, ...(saved.branding || {}) },
    firebase: { ...DEFAULT_CONFIG.firebase, ...(saved.firebase || {}) },
    cloudinary: { ...DEFAULT_CONFIG.cloudinary, ...(saved.cloudinary || {}) },
    emailjs: { ...DEFAULT_CONFIG.emailjs, ...(saved.emailjs || {}) },
    quotaLimits: { ...DEFAULT_CONFIG.quotaLimits, ...(saved.quotaLimits || {}) },
    tariffs:
      Array.isArray(saved.tariffs) && saved.tariffs.length > 0
        ? saved.tariffs
        : DEFAULT_CONFIG.tariffs,
  };
}

export async function ensureInitialSeed(db) {
  if (!db) return;
  try {
    const configRef = doc(db, 'config', 'main');
    const configSnap = await getDoc(configRef);
    if (!configSnap.exists()) {
      await setDoc(configRef, DEFAULT_CONFIG);
    }

    const tripsSnap = await getDocs(collection(db, 'trips'));
    if (tripsSnap.empty) {
      const batch = writeBatch(db);
      INITIAL_TRIPS.forEach((trip) => batch.set(doc(db, 'trips', trip.id), trip));
      await batch.commit();
    }

    const memSnap = await getDocs(collection(db, 'ai_memory'));
    if (memSnap.empty) {
      const batch = writeBatch(db);
      INITIAL_AI_MEMORY.forEach((item) =>
        batch.set(doc(db, 'ai_memory', item.id), { ...item, createdAt: new Date().toISOString() })
      );
      await batch.commit();
    }
  } catch (err) {
    console.warn('Aviso al inicializar datos base en Firestore:', err);
  }
}

export function subscribeToAppData(db, callbacks) {
  if (!db) return () => {};
  const unsubs = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'config', 'main'),
      (snap) => {
        callbacks.onConfig?.(snap.exists() ? deepMergeConfig(snap.data()) : DEFAULT_CONFIG);
        callbacks.onStatus?.('connected');
      },
      (err) => callbacks.onStatus?.('offline', err.message)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(a.cutoffDate || '').localeCompare(String(b.cutoffDate || '')));
        callbacks.onTrips?.(list);
      },
      () => {}
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        callbacks.onOrders?.(list);
      },
      () => {}
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        callbacks.onUsers?.(list);
      },
      () => {}
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'ai_memory'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        callbacks.onAiMemory?.(list);
      },
      () => {}
    )
  );

  return () => {
    unsubs.forEach((u) => {
      try { u(); } catch (_) {}
    });
  };
}

export async function saveConfigToCloud(db, newConfig) {
  localStorage.setItem('wco_config', JSON.stringify(newConfig));
  if (!db) return;
  await setDoc(doc(db, 'config', 'main'), newConfig, { merge: true });
}

export async function saveTripToCloud(db, trip) {
  if (!db) return;
  await setDoc(doc(db, 'trips', trip.id), trip, { merge: true });
}

export async function deleteTripFromCloud(db, tripId) {
  if (!db) return;
  await deleteDoc(doc(db, 'trips', tripId));
}

export async function saveOrderToCloud(db, order) {
  if (!db) return;
  await setDoc(doc(db, 'orders', order.id), order, { merge: true });
}

export async function deleteOrderFromCloud(db, orderId) {
  if (!db) return;
  await deleteDoc(doc(db, 'orders', orderId));
}

export async function saveUserToCloud(db, user) {
  if (!db) return;
  await setDoc(doc(db, 'users', user.id), user, { merge: true });
}

export async function deleteUserFromCloud(db, userId) {
  if (!db) return;
  await deleteDoc(doc(db, 'users', userId));
}

export async function saveAiMemoryToCloud(db, entry) {
  if (!db) return;
  await setDoc(doc(db, 'ai_memory', entry.id), entry, { merge: true });
}

export async function deleteAiMemoryFromCloud(db, entryId) {
  if (!db) return;
  await deleteDoc(doc(db, 'ai_memory', entryId));
}
