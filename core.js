"use strict";
// CORE.JS — HRD & Legal IJEF Corp v16.1.5
// Firebase Config, Auth, Router, Helpers
// ============================================================
console.log("IMS Core Initializing...");

// Unlock screen orientation on mobile/tablet if supported
if (window.screen && window.screen.orientation && typeof window.screen.orientation.unlock === 'function') {
  try {
    window.screen.orientation.unlock();
  } catch (e) {}
}

const firebaseConfig = {
  apiKey: "AIzaSyDUEJX1ftmysOTY1HBe3W7PsDWncPGuEwo",
  authDomain: "ijef-dev-73165.firebaseapp.com",
  projectId: "ijef-dev-73165",
  storageBucket: "ijef-dev-73165.appspot.com",
  messagingSenderId: "226084568947",
  appId: "1:226084568947:web:bff9684bfb22d870ff8f06",
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
try {
  db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
} catch (e) {}
const auth = firebase.auth();
const storage = firebase.storage();
const MAX_STORAGE_UPLOAD_BYTES = 500 * 1024 * 1024;
let storageAuthReadyPromise = null;

// == FILE UPLOAD HELPER — Firebase Storage (max 500MB) ========-
async function ensureStorageAuth() {
  if (auth.currentUser) return auth.currentUser;
  if (!storageAuthReadyPromise) {
    storageAuthReadyPromise = auth
      .signInAnonymously()
      .then((cred) => cred.user)
      .catch((e) => {
        storageAuthReadyPromise = null;
        throw e;
      });
  }
  return storageAuthReadyPromise;
}

function getStorageAuthUid() {
  return auth.currentUser?.uid || "";
}

async function uploadFileToStorage(file, path) {
  if (!file) throw new Error("No file provided");
  if (file.size > MAX_STORAGE_UPLOAD_BYTES)
    throw new Error("File terlalu besar (max 500MB)");

  // Ensure authentication before upload (Fixed unauthorized error)
  try {
    await ensureStorageAuth();
  } catch (e) {
    console.warn("Storage Auth failed, attempting upload anyway...", e);
  }

  const storageRef = storage.ref(path);
  const metadata = { contentType: file.type || "application/octet-stream" };
  const snapshot = await storageRef.put(file, metadata);
  const downloadURL = await snapshot.ref.getDownloadURL();
  return downloadURL;
}

async function deleteFileFromStorage(url) {
  if (!url || !url.includes("firebasestorage")) return;
  try {
    const fileRef = storage.refFromURL(url);
    await fileRef.delete();
  } catch (e) {
    console.warn("[Storage] Delete failed:", e.message);
  }
}

function getStorageErrorMessage(error) {
  const code = error && error.code ? error.code : "";
  if (
    code === "auth/admin-restricted-operation" ||
    code === "auth/operation-not-allowed"
  ) {
    return "Firebase Anonymous Auth belum aktif. Login aplikasi tetap bisa, tapi upload file butuh Anonymous Auth di Firebase Console.";
  }
  if (code === "storage/unauthorized" || code === "storage/permission-denied") {
    return "Akses upload ditolak Firebase Storage. Cek Storage Rules atau App Check.";
  }
  if (code === "storage/bucket-not-found") {
    return "Bucket Firebase Storage tidak ditemukan. Cek konfigurasi storageBucket.";
  }
  if (code === "storage/quota-exceeded") {
    return "Kuota Firebase Storage habis.";
  }
  if (code === "storage/retry-limit-exceeded") {
    return "Upload timeout. Coba lagi.";
  }
  return (error && error.message) || "Gagal upload file.";
}

function normalizeWhatsAppNumber(raw) {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

function parseWhatsAppNumbers(raw) {
  var items = Array.isArray(raw) ? raw : String(raw || "").split(/[\n,;]+/);
  var uniq = {};
  var out = [];
  items.forEach(function (it) {
    var n = normalizeWhatsAppNumber(it);
    if (!n || uniq[n]) return;
    uniq[n] = true;
    out.push(n);
  });
  return out;
}

async function getRegisteredWhatsAppNumbers() {
  try {
    const snap = await db.collection("hrd_settings").doc("perusahaan").get();
    const data = snap.exists ? snap.data() || {} : {};
    const rawList =
      data.whatsappList ||
      data.whatsapp ||
      data.whatsApp ||
      data.wa ||
      data.telepon ||
      "";
    window._registeredWaNumbers = parseWhatsAppNumbers(rawList);
    window._registeredWaNumber = window._registeredWaNumbers[0] || "";
    return window._registeredWaNumbers;
  } catch (e) {
    console.warn("[WA] Failed to load registered number(s):", e.message);
    window._registeredWaNumbers = [];
    window._registeredWaNumber = "";
    return [];
  }
}

async function getRegisteredWhatsAppNumber() {
  const numbers = await getRegisteredWhatsAppNumbers();
  return numbers[0] || "";
}

async function getWaGatewayConfig() {
  try {
    const snap = await db.collection("hrd_settings").doc("perusahaan").get();
    const data = snap.exists ? snap.data() || {} : {};
    let rawList = data.whatsappList || data.whatsapp || data.whatsApp || data.wa || data.telepon || "";
    let numbers = parseWhatsAppNumbers(rawList);
    if (!numbers.length) numbers = ["62818900821"];

    return {
      provider: (data.waProvider || "fonnte").toLowerCase(),
      apiUrl: data.waApiUrl || "https://api.fonnte.com/send",
      apiToken: (data.waApiToken || "").trim(),
      targetNumbers: numbers
    };
  } catch (e) {
    console.warn("Error load WA Gateway config:", e);
    return {
      provider: "fonnte",
      apiUrl: "https://api.fonnte.com/send",
      apiToken: "",
      targetNumbers: ["62818900821"]
    };
  }
}

async function sendWaDirectGateway(messageText, customNumbers) {
  const cfg = await getWaGatewayConfig();
  const targets = (customNumbers && customNumbers.length) ? customNumbers : cfg.targetNumbers;

  if (!targets || !targets.length) {
    throw new Error("Nomor WhatsApp tujuan belum terdaftar di Pengaturan Perusahaan");
  }

  if (!cfg.apiToken) {
    throw new Error("WA API Token belum diisi di Pengaturan Perusahaan (Manajemen Akun)");
  }

  const results = [];
  for (const num of targets) {
    try {
      const formData = new FormData();
      formData.append("target", num);
      formData.append("message", messageText);
      formData.append("countryCode", "62");

      const res = await fetch(cfg.apiUrl || "https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          "Authorization": cfg.apiToken
        },
        body: formData
      });

      const resJson = await res.json().catch(() => ({ status: false, reason: "Response non-JSON dari gateway" }));
      results.push({ number: num, success: resJson.status === true, response: resJson });
    } catch (err) {
      console.warn(`[WA Direct] Failed sending to ${num}:`, err.message);
      results.push({ number: num, success: false, error: err.message });
    }
  }

  return results;
}

function buildWhatsAppShareUrl(message, phoneNumber) {
  const text = encodeURIComponent(message || "");
  let cleanNumber = (phoneNumber || "").replace(/[^0-9]/g, "");
  if (cleanNumber.startsWith("0")) {
    cleanNumber = "62" + cleanNumber.slice(1);
  }
  return cleanNumber
    ? `https://api.whatsapp.com/send?phone=${cleanNumber}&text=${text}`
    : `https://api.whatsapp.com/send?text=${text}`;
}

// == FCM (Firebase Cloud Messaging) Push Notifications ==================
// IMPORTANT: Replace this placeholder with your actual VAPID public key.
// Generate it in Firebase Console > Project Settings > Cloud Messaging >
// Web Push certificates > "Generate key pair". Without a valid key,
// getToken() will fail and push notifications will not work.
const VAPID_KEY =
  "BKGJy5_3Z0dSIifKhousIb_mp06c0-bLVcUcOq0HyOTnpHY65DuUJ4hpyz0xyO48bJgwBId_LPfM1Twcn_QGwUc";
let messagingInstance = null;

/**
 * Generate a simple hash string from an FCM token to use as a document ID.
 * This allows storing multiple device tokens per user.
 */
function hashToken(token) {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    const chr = token.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

async function initFCM() {
  try {
    if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
    if (!currentUser) return;

    // Request permission - retry if user dismisses
    var permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    if (permission !== "granted") {
      console.warn("[FCM] Notification permission not granted:", permission);
      return;
    }

    // Get existing service worker registration
    var swRegistration;
    try {
      swRegistration = await navigator.serviceWorker.getRegistration();
      if (!swRegistration) {
        swRegistration = await navigator.serviceWorker.register(
          "/firebase-messaging-sw.js",
        );
      }
      await navigator.serviceWorker.ready;
    } catch (swErr) {
      console.warn("[FCM] SW registration failed:", swErr.message);
      return;
    }

    messagingInstance = firebase.messaging();

    var token;
    try {
      token = await messagingInstance.getToken({
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: swRegistration,
      });
    } catch (tokenErr) {
      console.warn("[FCM] getToken failed, retrying...", tokenErr.message);
      // Retry once after 2 seconds
      await new Promise(function (r) {
        setTimeout(r, 2000);
      });
      try {
        token = await messagingInstance.getToken({
          vapidKey: VAPID_KEY,
          serviceWorkerRegistration: swRegistration,
        });
      } catch (e) {
        console.error("[FCM] getToken retry failed:", e.message);
        return;
      }
    }

    if (token) {
      console.log("[FCM] Token registered successfully");
      // Store FCM token in subcollection to support multiple devices per user.
      const tokenId = hashToken(token);
      await db
        .collection("hrd_fcm_tokens")
        .doc(currentUser.id)
        .collection("devices")
        .doc(tokenId)
        .set({
          token: token,
          userId: currentUser.id,
          userName: currentUser.nama,
          role: currentUser.role,
          departemen: currentUser.departemen || "",
          device: navigator.userAgent,
          updatedAt: new Date().toISOString(),
        });
    } else {
      console.warn("[FCM] No token received");
    }

    // Handle foreground messages
    messagingInstance.onMessage((payload) => {
      const notification = payload.notification || payload.data || {};
      var title = notification.title || payload.data?.title || "IMS Notifikasi";
      var body = notification.body || payload.data?.body || "";
      playNotificationSound();
      showSystemNotification(title, body);
      showInAppNotification(title, body, "");
    });
  } catch (e) {
    console.warn("FCM init failed:", e);
  }
}

async function cleanupFCMToken(userId) {
  try {
    if (!userId) return;
    // Only delete the current device's token, not all devices.
    // Get the current token before deleting it, then remove its Firestore doc.
    if (messagingInstance) {
      const currentToken = await messagingInstance.getToken();
      if (currentToken) {
        const tokenId = hashToken(currentToken);
        await db
          .collection("hrd_fcm_tokens")
          .doc(userId)
          .collection("devices")
          .doc(tokenId)
          .delete();
      }
      await messagingInstance.deleteToken();
      messagingInstance = null;
    }
  } catch (e) {
    console.warn("FCM cleanup failed:", e);
  }
}

const ROLES = { admin: 6, bod: 5, head: 4, manager: 3, leader: 2, staff: 1 };
const APP_VERSION = "16.6.80";

// Indonesian National Holidays 2025
const HARI_LIBUR_NASIONAL_2025 = [
  { tanggal: "2025-01-01", nama: "Tahun Baru Masehi", tipe: "nasional" },
  {
    tanggal: "2025-01-27",
    nama: "Isra Mi'raj Nabi Muhammad SAW",
    tipe: "nasional",
  },
  {
    tanggal: "2025-01-29",
    nama: "Tahun Baru Imlek 2576 Kongzili",
    tipe: "nasional",
  },
  {
    tanggal: "2025-03-29",
    nama: "Hari Raya Nyepi Tahun Baru Saka 1947",
    tipe: "nasional",
  },
  {
    tanggal: "2025-03-30",
    nama: "Hari Raya Idul Fitri 1446 H (Hari 1)",
    tipe: "nasional",
  },
  {
    tanggal: "2025-03-31",
    nama: "Hari Raya Idul Fitri 1446 H (Hari 2)",
    tipe: "nasional",
  },
  {
    tanggal: "2025-03-28",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2025-04-01",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2025-04-02",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2025-04-03",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2025-04-04",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  { tanggal: "2025-04-18", nama: "Wafat Isa Al Masih", tipe: "nasional" },
  { tanggal: "2025-05-01", nama: "Hari Buruh Internasional", tipe: "nasional" },
  { tanggal: "2025-05-12", nama: "Hari Raya Waisak 2569 BE", tipe: "nasional" },
  { tanggal: "2025-05-29", nama: "Kenaikan Isa Al Masih", tipe: "nasional" },
  { tanggal: "2025-06-01", nama: "Hari Lahir Pancasila", tipe: "nasional" },
  {
    tanggal: "2025-06-06",
    nama: "Hari Raya Idul Adha 1446 H",
    tipe: "nasional",
  },
  { tanggal: "2025-06-27", nama: "Tahun Baru Islam 1447 H", tipe: "nasional" },
  { tanggal: "2025-08-17", nama: "Hari Kemerdekaan RI", tipe: "nasional" },
  { tanggal: "2025-09-05", nama: "Maulid Nabi Muhammad SAW", tipe: "nasional" },
  { tanggal: "2025-12-25", nama: "Hari Natal", tipe: "nasional" },
  { tanggal: "2025-12-26", nama: "Cuti Bersama Natal", tipe: "cuti_bersama" },
];

const HARI_LIBUR_NASIONAL_2026 = [
  { tanggal: "2026-01-01", nama: "Tahun Baru Masehi", tipe: "nasional" },
  {
    tanggal: "2026-01-16",
    nama: "Isra Mi'raj Nabi Muhammad SAW",
    tipe: "nasional",
  },
  {
    tanggal: "2026-02-17",
    nama: "Tahun Baru Imlek 2577 Kongzili",
    tipe: "nasional",
  },
  {
    tanggal: "2026-03-19",
    nama: "Hari Raya Nyepi Tahun Baru Saka 1948",
    tipe: "nasional",
  },
  {
    tanggal: "2026-03-20",
    nama: "Hari Raya Idul Fitri 1447 H (Hari 1)",
    tipe: "nasional",
  },
  {
    tanggal: "2026-03-21",
    nama: "Hari Raya Idul Fitri 1447 H (Hari 2)",
    tipe: "nasional",
  },
  {
    tanggal: "2026-03-18",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2026-03-22",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2026-03-23",
    nama: "Cuti Bersama Idul Fitri",
    tipe: "cuti_bersama",
  },
  { tanggal: "2026-04-03", nama: "Wafat Isa Al Masih", tipe: "nasional" },
  { tanggal: "2026-05-01", nama: "Hari Buruh Internasional", tipe: "nasional" },
  { tanggal: "2026-05-14", nama: "Kenaikan Isa Al Masih", tipe: "nasional" },
  {
    tanggal: "2026-05-27",
    nama: "Hari Raya Idul Adha 1447 H",
    tipe: "nasional",
  },
  {
    tanggal: "2026-05-28",
    nama: "Cuti Bersama Idul Adha",
    tipe: "cuti_bersama",
  },
  {
    tanggal: "2026-05-29",
    nama: "Cuti Bersama Idul Adha",
    tipe: "cuti_bersama",
  },
  { tanggal: "2026-05-31", nama: "Hari Raya Waisak 2570 BE", tipe: "nasional" },
  { tanggal: "2026-06-01", nama: "Hari Lahir Pancasila", tipe: "nasional" },
  { tanggal: "2026-06-16", nama: "Tahun Baru Islam 1448 H", tipe: "nasional" },
  { tanggal: "2026-08-17", nama: "Hari Kemerdekaan RI", tipe: "nasional" },
  { tanggal: "2026-08-25", nama: "Maulid Nabi Muhammad SAW", tipe: "nasional" },
  { tanggal: "2026-12-24", nama: "Cuti Bersama Natal", tipe: "cuti_bersama" },
  { tanggal: "2026-12-25", nama: "Hari Natal", tipe: "nasional" },
  {
    tanggal: "2026-12-31",
    nama: "Cuti Bersama Tahun Baru",
    tipe: "cuti_bersama",
  },
];

async function autoLoadHariLiburNasional() {
  const years = [2025, 2026];
  for (const year of years) {
    const dataToSync =
      year === 2025 ? HARI_LIBUR_NASIONAL_2025 : HARI_LIBUR_NASIONAL_2026;
    try {
      const existingSnap = await db
        .collection("hrd_hari_libur")
        .where("tahun", "==", year)
        .get();

      // Proactive Fix: Correct Maulid Nabi 2026 if it exists on the wrong date (Aug 26 -> Aug 25)
      if (year === 2026) {
          existingSnap.forEach(doc => {
              const d = doc.data();
              if (d.tanggal === "2026-08-26" && d.nama.includes("Maulid")) {
                  console.log("[HOLIDAY] Correcting Maulid Nabi 2026 date...");
                  doc.ref.update({ tanggal: "2026-08-25" });
              }
          });
      }

      let alreadyPopulated = false;
      existingSnap.forEach((d) => {
        const t = d.data().tipe;
        if (t === "nasional" || t === "cuti_bersama") alreadyPopulated = true;
      });
      if (!alreadyPopulated) {
        console.log(`[HOLIDAY] Auto-loading holidays for ${year}...`);
        const batch = db.batch();
        dataToSync.forEach((h) => {
          const ref = db.collection("hrd_hari_libur").doc();
          batch.set(ref, {
            tanggal: h.tanggal,
            nama: h.nama,
            tipe: h.tipe,
            tahun: year,
            createdAt: new Date().toISOString(),
            autoLoaded: true,
          });
        });
        await batch.commit();
      }
    } catch (err) {
      console.warn(`[HOLIDAY] Auto-load failed for ${year}:`, err.message);
    }
  }
}

const DEFAULT_ACCOUNTS = [
  {
    username: "admin",
    password: "admin123",
    role: "admin",
    nama: "Administrator",
    departemen: "Management",
  },
];

let currentUser = null;
let currentPage = "dashboard";
let lastPage = null;
let unsubscribers = [];

/**
 * Monitor app version from Firestore to force updates on client devices.
 */
function checkAppVersion() {
  db.collection("hrd_settings")
    .doc("app")
    .onSnapshot((doc) => {
      if (doc.exists) {
        const data = doc.data();
        const remoteVersion = data.version || "1.0";

        if (
          remoteVersion !== APP_VERSION &&
          parseFloat(remoteVersion) > parseFloat(APP_VERSION)
        ) {
          console.log(
            `[UPDATE] New version detected: ${remoteVersion}. Current: ${APP_VERSION}. Reloading...`,
          );

          // Notify user if possible, then reload
          if (typeof toast === "function") {
            toast(`IMS sedang diperbarui ke v${remoteVersion}...`, "info");
          }

          setTimeout(() => {
            window.location.reload(true);
          }, 2000);
        }
      }
    });
}

async function initApp() {
  try {
    checkAppVersion();

    // Check if public portal (calon karyawan), form pelamar, or psychology test via hash
    if (
      window.location.hash === "#psychology-test" ||
      window.location.hash.startsWith("#psychology-test") ||
      window.location.hash === "#tes-psikologi" ||
      window.location.hash.startsWith("#tes-psikologi")
    ) {
      if (typeof renderPublicPsychologyTest === "function") {
        renderPublicPsychologyTest();
      } else {
        window.location.href = "psychology-test.html";
      }
      return;
    }

    if (
      window.location.hash === "#form-pelamar" ||
      window.location.hash.startsWith("#form-pelamar") ||
      window.location.hash === "#pelamar" ||
      window.location.hash.startsWith("#pelamar")
    ) {
      if (typeof renderPublicFormPelamar === "function") {
        renderPublicFormPelamar();
      } else {
        window.location.href = "form-pelamar.html";
      }
      return;
    }

    if (
      window.location.hash === "#calon" ||
      window.location.hash.startsWith("#calon-")
    ) {
      renderPublicPortalCalon();
      return;
    }

    if (window.location.hash.startsWith("#portal-karyawan-")) {
      window._sharedPortalUser = window.location.hash.replace(
        "#portal-karyawan-",
        "",
      );
      window.location.hash = "";
    }

    try {
      await seedDefaultAccounts();
    } catch (seedErr) {
      console.warn("Seed default accounts skipped:", seedErr);
    }

    const saved = localStorage.getItem("hrd_session");
    if (saved) {
      try {
        currentUser = JSON.parse(saved);
        const adminRoles = ["admin", "bod", "head", "manager"];
        currentPage = adminRoles.includes(currentUser.role)
          ? "dashboard"
          : "portal";
        ensureStorageAuth().catch((e) => {
          console.warn("[StorageAuth] init skipped:", e.code || e.message);
        });
        renderApp();
      } catch (e) {
        renderLogin();
      }
    } else {
      renderLogin();
    }
  } catch (err) {
    console.error("Critical initApp error:", err);
    try {
      renderLogin();
    } catch (fallbackErr) {
      const appEl = document.getElementById("app");
      if (appEl) {
        appEl.innerHTML = `<div style="padding:40px;text-align:center"><h3>Gagal Memuat Aplikasi</h3><p>${escHtml(err.message || "")}</p><button onclick="localStorage.clear();location.reload()" class="btn btn-primary mt-16">Reset & Muat Ulang</button></div>`;
      }
    }
  }
}

async function seedDefaultAccounts() {
  const snap = await db.collection("hrd_users").limit(1).get();
  if (snap.empty) {
    const batch = db.batch();
    DEFAULT_ACCOUNTS.forEach((acc) => {
      batch.set(db.collection("hrd_users").doc(acc.username), {
        ...acc,
        status: "aktif",
        createdAt: new Date().toISOString(),
        nip: generateNIP(),
      });
    });
    await batch.commit();
  }
}

async function doLogin(username, password) {
  let doc = await db.collection("hrd_users").doc(username).get();
  let data;
  if (!doc.exists) {
    // Fallback: search by username field (in case doc ID is NIP or something else)
    const snap = await db
      .collection("hrd_users")
      .where("username", "==", username)
      .limit(1)
      .get();
    if (snap.empty) throw new Error("Akun tidak ditemukan");
    doc = snap.docs[0];
  }
  data = doc.data();
  if (data.password !== password) throw new Error("Password salah");
  if (data.status === "nonaktif") throw new Error("Akun dinonaktifkan");
  currentUser = { id: doc.id, ...data };
  localStorage.setItem("hrd_session", JSON.stringify(currentUser));
  ensureStorageAuth().catch((e) => {
    console.warn("[StorageAuth] login skipped:", e.code || e.message);
  });
  // Langsung ke beranda - admin/bod/head/manager get dashboard, leader/staff get portal
  const adminRoles = ["admin", "bod", "head", "manager"];
  currentPage = adminRoles.includes(currentUser.role) ? "dashboard" : "portal";
  renderApp();
}

function doLogout() {
  // Capture userId before nulling currentUser to avoid race condition
  const userId = currentUser?.id;
  cleanupFCMToken(userId);
  currentUser = null;
  currentPage = "dashboard";
  storageAuthReadyPromise = null;
  auth.signOut().catch(() => {});
  localStorage.removeItem("hrd_session");
  unsubscribers.forEach((fn) => fn());
  unsubscribers = [];
  renderLogin();
}

function handleFirebaseError(err, contextMsg = "Operasi gagal") {
  const msg = err?.message || String(err);
  if (msg.includes("resource-exhausted") || msg.includes("Quota exceeded") || msg.includes("quota")) {
    const quotaMsg = "⚠️ BATAS KUOTA FIREBASE HARI INI TELAH HABIS (Quota Exceeded). Mohon tunggu reset kuota besok atau upgrade plan di Firebase Console.";
    console.error(quotaMsg, err);
    if (typeof toast === 'function') toast(quotaMsg, "error", 10000);
    return quotaMsg;
  }
  return null;
}
window.handleFirebaseError = handleFirebaseError;

function hasAccess(minLevel) {
  return (ROLES[currentUser?.role?.toLowerCase()] || 0) >= minLevel;
}

function hasHeadLevelAccess() {
  if (hasAccess(4)) return true;
  var nama = (currentUser?.nama || "").toLowerCase();
  if (nama.includes("irsan janwar")) return true;
  var posisi = (currentUser?.posisi || "").toUpperCase();
  return (
    posisi.includes("HEAD") ||
    posisi.includes("KEPALA") ||
    posisi.includes("GENERAL MANAGER") ||
    posisi === "GM"
  );
}

function getUserDepartments(userObj) {
  const u = userObj || (typeof currentUser !== 'undefined' ? currentUser : {}) || {};
  const nama = (u.nama || "").toLowerCase().trim();
  if (nama.includes("irsan janwar")) {
    return [
      "academic", "akademik", "office", "manajemen", "management", "general",
      "hr", "legal", "hr & legal", "finance", "marketing", "sales", "ga",
      "general affair", "facility", "facility's", "promosi", "document",
      "siswa", "sensei", "curriculum", "tsk-job"
    ];
  }
  const primary = (u.departemen || u.dept || "").toLowerCase().trim();
  const secondary = (u.secondaryDept || u.departemenLain || u.tanggungJawabDivisi || u.divisi || "").toLowerCase().trim();
  const rawList = [primary, secondary].filter(Boolean);
  if (Array.isArray(u.departemenTambahan)) {
    u.departemenTambahan.forEach(d => { if (d) rawList.push(String(d).toLowerCase().trim()); });
  } else if (u.departemenTambahan) {
    rawList.push(String(u.departemenTambahan).toLowerCase().trim());
  }
  const depts = new Set();
  rawList.forEach(d => {
    d.split(/[,;/]+/).forEach(s => {
      const trimmed = s.trim();
      if (trimmed) depts.add(trimmed);
    });
  });
  return Array.from(depts);
}

function matchesUserDepartment(userObj, itemDept) {
  if (!itemDept) return true;
  const u = userObj || (typeof currentUser !== 'undefined' ? currentUser : {}) || {};
  const nama = (u.nama || "").toLowerCase().trim();
  if (nama.includes("irsan janwar")) return true;
  const target = (itemDept || "").toLowerCase().trim();
  if (!target) return true;
  const userDepts = getUserDepartments(userObj);
  if (userDepts.length === 0) return true;
  return userDepts.some(d => d === target || d.includes(target) || target.includes(d));
}

function canSeeRekrutmen() {
  if (hasAccess(6)) return true; // Admin
  const nama = (currentUser?.nama || "").toLowerCase().trim();
  const dept = (currentUser?.departemen || "").toLowerCase().trim();
  const allowedNames = [
    "irsan janwar wibawa",
    "agus puriyanto",
    "muhammad agus ryanda",
    "maharani ali putri",
  ];
  if (allowedNames.includes(nama)) return true;
  if (dept.includes("hr") && dept.includes("legal")) return true;
  return false;
}

function isHRDAdmin() {
  if (!currentUser) return false;
  if (hasAccess(3) || hasAccess(6) || ['admin', 'manager', 'head', 'bod'].includes((currentUser.role || '').toLowerCase())) return true;
  const nama = (currentUser?.nama || '').toLowerCase().trim();
  const dept = (currentUser?.departemen || '').toLowerCase().trim();
  const allowedNames = [
    'irsan janwar wibawa',
    'agus puriyanto',
    'muhammad agus ryanda',
    'maharani ali putri',
  ];
  if (allowedNames.some(n => nama.includes(n))) return true;
  if (dept.includes('hr') || dept.includes('legal') || dept.includes('human resource') || dept.includes('hrd')) return true;
  return false;
}

function userHasDepartmentAccess(targetDept) {
  if (!currentUser) return false;
  const nama = (currentUser.nama || "").toLowerCase().trim();
  if (nama.includes("irsan janwar")) return true;
  if (hasAccess(6) || currentUser.role === 'admin' || currentUser.role === 'bod' || hasAccess(4)) return true;

  const allowedDepts = [];
  if (currentUser.departemen) allowedDepts.push((currentUser.departemen || "").toLowerCase().trim());
  if (Array.isArray(currentUser.departemenTambahan)) {
    currentUser.departemenTambahan.forEach(d => { if (d) allowedDepts.push(String(d).toLowerCase().trim()); });
  } else if (currentUser.departemenTambahan) {
    allowedDepts.push(String(currentUser.departemenTambahan).toLowerCase().trim());
  }

  const isAgusP = nama.includes("agus");
  if (isAgusP) {
    if (!allowedDepts.includes("academic")) allowedDepts.push("academic");
    if (!allowedDepts.includes("office")) allowedDepts.push("office");
  }

  const target = (targetDept || "").toLowerCase().trim();
  if (!target) return true;

  return allowedDepts.some(d => target.includes(d) || d.includes(target));
}

function renderLogin() {
  const logo = localStorage.getItem("ims_company_logo");
  const logoHtml = logo
    ? `<img src="${logo}" style="width:72px;height:72px;border-radius:50%;margin:0 auto 12px;display:block;object-fit:contain">`
    : "";
  document.getElementById("app").innerHTML = `
  <div class="login-page"><div class="login-box">
    ${logoHtml}
    <h2 style="color:#c62828">IMS</h2><p class="subtitle">IJEF Management System</p>
    <div class="form-group"><label>Username</label><input type="text" class="form-control" id="loginUser" placeholder="Username" onkeydown="if(event.key==='Enter')document.getElementById('loginPass').focus()"></div>
    <div class="form-group"><label>Password</label>
      <div style="position:relative">
        <input type="password" class="form-control" id="loginPass" placeholder="Password" onkeydown="if(event.key==='Enter')handleLogin()" style="padding-right:40px">
        <button type="button" onclick="toggleLoginPassword()" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:1.1rem" title="Tampilkan Password" id="togglePassBtn">👁️</button>
      </div>
    </div>
    <button class="btn btn-primary" style="width:100%;padding:12px;font-size:.9rem;margin-top:8px;background:#1a1a1a;border:none" onclick="handleLogin()">Masuk</button>
    <p style="text-align:center;margin-top:16px;font-size:.75rem;color:#999">© 2026 LPK IJEF Corp — International Japan Eco-Future</p>
  </div></div>`;
  setTimeout(() => document.getElementById("loginUser")?.focus(), 100);
}

function toggleLoginPassword() {
  const passInput = document.getElementById("loginPass");
  const btn = document.getElementById("togglePassBtn");
  if (!passInput) return;
  if (passInput.type === "password") {
    passInput.type = "text";
    if (btn) btn.textContent = "🙈";
  } else {
    passInput.type = "password";
    if (btn) btn.textContent = "👁️";
  }
}

async function handleLogin() {
  const u = document.getElementById("loginUser").value.trim(),
    p = document.getElementById("loginPass").value;
  if (!u || !p) return toast("Isi username dan password", "warning");
  try {
    await doLogin(u, p);
    toast(`Selamat datang, ${currentUser.nama}!`, "success");
  } catch (e) {
    toast(e.message, "error");
  }
}

function renderApp() {
  const adminRoles = ["admin", "bod", "head", "manager"];
  const isPortalUser = !adminRoles.includes(currentUser.role);
  const safeCurrentUserName = escHtml(currentUser.nama || "");
  const safeCurrentUserAvatar = escAttr(currentUser.profilePic || "");
  document.getElementById("app").innerHTML = `
  <div class="sidebar" id="sidebar">
    <div class="logo">🏛️ <span>IMS</span></div>
    <nav>${buildNavItems(isPortalUser)}</nav>
    <div style="padding:16px 20px;border-top:1px solid rgba(255,255,255,.1)"><div style="font-size:.75rem;color:rgba(255,255,255,.5)">v${APP_VERSION} (LATEST) — ${safeCurrentUserName}</div></div>
  </div>
  <div class="header">
    <button class="menu-btn" onclick="toggleSidebar()">☰</button>
    <div class="home-btn" onclick="navigateTo('${isPortalUser ? "portal" : "dashboard"}')" title="Beranda" style="cursor:pointer;font-size:1.3rem;margin-right:8px">🏠</div>
    <div class="title">${isPortalUser ? "IMS Karyawan" : "IMS (IJEF Management System)"}</div>
    <div class="notif-badge" onclick="navigateTo('notifikasi')" title="Notifikasi">🔔<span class="count" id="notifCount" style="display:none">0</span></div>
    <div class="user-info">
      <div class="avatar" id="headerProfileAvatar" style="cursor:pointer">${currentUser.profilePic ? `<img src="${safeCurrentUserAvatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` : escHtml(currentUser.nama.charAt(0))}</div>
      <span id="headerProfileName" style="cursor:pointer">${safeCurrentUserName}</span>
      <button class="btn btn-xs" style="background:rgba(255,255,255,.15);color:#fff" onclick="doLogout()">Keluar</button>
    </div>
  </div>
  <div class="main" id="mainContent"></div>`;
  const openCurrentUserProfile = () => viewUserProfile(currentUser.nama || "");
  document
    .getElementById("headerProfileAvatar")
    ?.addEventListener("click", openCurrentUserProfile);
  document
    .getElementById("headerProfileName")
    ?.addEventListener("click", openCurrentUserProfile);
  navigateTo(currentPage);
  listenNotifications();
  initFCM();
  setupRealtimeSync();
  // Load company branding (logo)
  if (typeof loadCompanyBranding === "function") loadCompanyBranding();
  // Refresh user data from Firestore (get latest profilePic etc)
  db.collection("hrd_users")
    .doc(currentUser.id)
    .get()
    .then((doc) => {
      if (!doc.exists) return;
      const d = doc.data();
      let changed = false;
      if (d.profilePic && d.profilePic !== currentUser.profilePic) {
        currentUser.profilePic = d.profilePic;
        changed = true;
      }
      if (d.departemen && d.departemen !== currentUser.departemen) {
        currentUser.departemen = d.departemen;
        changed = true;
      }
      if (d.secondaryDept && d.secondaryDept !== currentUser.secondaryDept) {
        currentUser.secondaryDept = d.secondaryDept;
        changed = true;
      }
      // Ensure IRSAN JANWAR WIBAWA has both ACADEMIC and OFFICE responsibilities assigned
      if (currentUser.id === "icei" || (currentUser.nama || "").toLowerCase().includes("irsan janwar")) {
        if (!currentUser.secondaryDept || !currentUser.secondaryDept.includes("ACADEMIC") || !currentUser.secondaryDept.includes("OFFICE")) {
          currentUser.secondaryDept = "ACADEMIC, OFFICE";
          currentUser.departemenTambahan = ["ACADEMIC", "OFFICE"];
          changed = true;
          db.collection("hrd_users").doc(currentUser.id).update({ secondaryDept: "ACADEMIC, OFFICE", departemenTambahan: ["ACADEMIC", "OFFICE"] }).catch(() => {});
        }
      }
      if (d.posisi && d.posisi !== currentUser.posisi) {
        currentUser.posisi = d.posisi;
        changed = true;
      }
      if (changed) {
        localStorage.setItem("hrd_session", JSON.stringify(currentUser));
        const av = document.querySelector(".header .avatar");
        if (av && currentUser.profilePic)
          av.innerHTML = `<img src="${currentUser.profilePic}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
      }
    })
    .catch(() => {});
  // Auto-load national holidays if not yet populated
  autoLoadHariLiburNasional().catch(() => {});
  // Start task reminder checker
  if (typeof startTaskReminderCheck === "function") startTaskReminderCheck();
  // Start report summary scheduler (for Head/BOD)
  if (typeof startReportSummaryScheduler === "function")
    startReportSummaryScheduler();
}

function buildNavItems(isPortalUser) {
  if (isPortalUser) {
    // STAFF & LEADER portal
    let nav = "";
    nav += navGroup("🏠 Utama", [
      ["portal", "🏠", "Beranda"],
      ["portal-absensi", "📍", "Absensi"],
      ["portal-cuti", "🏖️", "Cuti & Izin"],
      ["portal-overtime", "⏰", "Overtime"],
      ["portal-perjalanan-dinas", "✈️", "Perjalanan Dinas"],
      ["daily-task", "📋", "Daily Task"],
      ["kaizen", "⚡", "FORM KAIZEN"],
    ]);
    nav += navGroup("💰 Keuangan", [
      ["portal-gaji", "💰", "Slip Gaji"],
      ["portal-reimburse", "🧾", "Reimburse"],
      ["portal-kasbon", "💳", "Kasbon & Loan"],
    ]);
    nav += navGroup("💼 Pekerjaan", [
      ["portal-jobdesk", "📋", "Jobdesk"],
      ["portal-disc", "🧠", "DISC Test"],
      ["portal-kpi", "📈", "KPI Saya"],
      ["portal-test-kesehatan", "🏥", "Test Kesehatan"],
      ["portal-dokumen", "📁", "Dokumen Saya"],
    ]);
    nav += navGroup("🏢 Organisasi", [
      ["portal-struktur", "🌳", "Struktur Org"],
      ["portal-libur", "📅", "Hari Libur"],
      ["portal-peraturan", "📜", "Peraturan"],
    ]);
    nav += navGroup("💬 Komunikasi", [
      ["portal-pengumuman", "📢", "Pengumuman"],
      ["portal-broadcast", "📡", "Broadcast"],
      ["portal-meeting", "📅", "Meeting"],
      ["portal-invite", "✉️", "Undangan"],
      ["inbox", "📥", "Inbox"],
      ["chat", "💬", "Obrolan"],
    ]);
    // Leader gets approval access, also Siti Sofuroh for Finance Approval
    if (currentUser.role === "leader" || (currentUser.nama || "").toLowerCase().includes("siti sofuroh"))
      nav += navGroup("✅ Approval", [
        ["approval-center", "✅", "Approval Center"],
      ]);
    nav += navGroup("⚙️ Pengaturan", [
      ["portal-setting", "⚙️", "Setting Akun"],
      ["panduan", "📖", "Panduan Sistem"],
    ]);
    return nav;
  }
  // ADMIN / BOD / HEAD / MANAGER dashboard
  let nav = "";
  nav += navGroup("🏠 Utama", [
    ["dashboard", "🏠", "Beranda"],
    ["approval-center", "✅", "Approval Center"],
    ["notifikasi", "🔔", "Notifikasi"],
    ["pengumuman", "📢", "Pengumuman"],
  ]);
  nav += navGroup("🏢 Perusahaan", [
    ["departemen", "🏢", "Departemen"],
    ["posisi", "💼", "Posisi"],
    ["cabang", "🏛️", "Cabang"],
  ]);
  nav += navGroup("👥 Karyawan", [
    ["karyawan", "👥", "Data Karyawan"],
    ["struktur-org", "🌳", "Struktur Org"],
    ["jobdesk-mgmt", "📋", "Kelola Jobdesk"],
    ["onboarding", "🚀", "Onboarding"],
    ["offboarding", "📦", "Offboarding"],
    ["test-kesehatan", "🏥", "Test Kesehatan"],
  ]);
  // Specific users/roles get Rekrutmen
  if (canSeeRekrutmen())
    nav += navGroup("🔍 Rekrutmen", [
      ["lowongan", "📝", "Lowongan"],
      ["pipeline", "🔄", "Pipeline Kanban"],
      ["kandidat", "🧑‍💼", "Kandidat"],
      ["form-pelamar-mgmt", "📋", "Form Data Pelamar"],
    ]);
  nav += navGroup("📍 Kehadiran", [
    ["absensi", "📍", "Absensi IJEF"],
    ["cuti", "🏖️", "Cuti/Izin/WFH"],
    ["overtime", "⏰", "Overtime"],
    ["perjalanan-dinas", "✈️", "Perjalanan Dinas"],
    ["hari-libur", "📅", "Hari Libur"],
    ["penalty", "⚠️", "Penalty Point"],
    ["daily-task", "📋", "Daily Task"],
    ["kaizen", "⚡", "FORM KAIZEN"],
  ]);
  const _lkSidebarUsers = [
    "muhammad agus ryanda",
    "siti sofuroh",
    "irsan janwar wibawa",
    "misriana",
  ];
  const _showLaporanKeuangan = _lkSidebarUsers.includes(
    (currentUser.nama || "").toLowerCase(),
  );
  nav += navGroup(
    "💰 Keuangan",
    currentUser.role === "bod"
      ? [
          ["penggajian", "💰", "Penggajian"],
          ["laporan-keuangan", "📊", "Laporan Keuangan"],
        ]
      : _showLaporanKeuangan
        ? [
            ["penggajian", "💰", "Penggajian"],
            ["tax-calc", "🧮", "Tax & BPJS"],
            ["insentif", "🏆", "Insentif"],
            ["reimbursement", "🧾", "Reimbursement"],
            ["kasbon", "💳", "Kasbon & Loan"],
            ["tunjangan", "🎁", "Tunjangan"],
            ["laporan-keuangan", "📊", "Laporan Keuangan"],
          ]
        : [
            ["penggajian", "💰", "Penggajian"],
            ["tax-calc", "🧮", "Tax & BPJS"],
            ["insentif", "🏆", "Insentif"],
            ["reimbursement", "🧾", "Reimbursement"],
            ["kasbon", "💳", "Kasbon & Loan"],
            ["tunjangan", "🎁", "Tunjangan"],
          ],
  );
  nav += navGroup("📈 Kinerja", [
    ["kpi", "📈", "KPI & Penilaian"],
    ["pelatihan", "🎓", "Pelatihan"],
    ["disc-test", "🧠", "DISC Test"],
  ]);
  // Manager+ gets Legal & Aset
  if (hasAccess(3))
    nav += navGroup(
      "📄 Legal & Aset",
      currentUser.role === "bod"
        ? [["kontrak", "📄", "Kontrak"]]
        : [
            ["kontrak", "📄", "Manajemen Kontrak"],
            ["legal-perizinan", "⚖️", "Legalitas & Perizinan"],
            ["legal-kajian", "🔨", "Kajian Hukum / Tiket"],
            ["legal-sengketa", "⚠️", "Sengketa & Kasus"],
            ["asset", "💻", "Asset"],
            ["peraturan", "📜", "Peraturan"],
            ["surat", "✉️", "Generator Surat"],
          ],
    );
  nav += navGroup("💬 Komunikasi", [
    ["meeting", "📅", "Meeting & Invite"],
    ["chat", "💬", "Obrolan Divisi"],
    ["broadcast", "📡", "Broadcast"],
    ["inbox", "📥", "Inbox Saya"],
  ]);
  // Manager+ gets QR & PWA, Admin gets full settings
  if (hasAccess(3))
    nav += navGroup("🔗 Portal", [["portal-share", "🔗", "Download Aplikasi"]]);
  if (hasAccess(6)) {
    nav += navGroup("⚙️ Pengaturan", [
      ["akun", "👤", "Manajemen Akun"],
      ["approval-mgmt", "⚙️", "Approval Mgmt"],
      ["system-admin", "🔧", "Reset & Backup"],
      ["qr-share", "📱", "QR & PWA"],
      ["panduan", "📖", "Panduan Sistem"],
    ]);
  } else if (hasAccess(3)) {
    nav += navGroup("⚙️ Pengaturan", [
      ["qr-share", "📱", "QR & PWA"],
      ["panduan", "📖", "Panduan Sistem"],
    ]);
  }
  return nav;
}

function canAccessPage(page) {
  if (!currentUser) return false;
  if (hasAccess(6) || currentUser.role === 'admin' || currentUser.role === 'bod') return true;
  if (!currentUser.allowedModules || !Array.isArray(currentUser.allowedModules)) return true;

  if (["portal", "dashboard", "notifikasi", "pengumuman", "panduan"].includes(page)) return true;

  const normalized = page.startsWith('portal-') ? page.replace('portal-', '') : page;
  return currentUser.allowedModules.includes(page) || currentUser.allowedModules.includes(normalized);
}

function navGroup(title, items) {
  const allowedItems = items.filter(([page]) => canAccessPage(page));
  if (!allowedItems.length) return "";
  const hasActive = allowedItems.some(([page]) => currentPage === page);
  let html = `<div class="nav-group"><div class="nav-group-title" onclick="toggleNavGroup(this)"><span>${title}</span><span class="nav-arrow${hasActive ? " open" : ""}">⌵</span></div><div class="nav-group-items"${hasActive ? "" : ' style="display:none"'}>`;
  allowedItems.forEach(([page, icon, label]) => {
    html += `<div class="nav-item${currentPage === page ? " active" : ""}" onclick="navigateTo('${page}')"><span class="icon">${icon}</span><span>${label}</span></div>`;
  });
  return html + "</div></div>";
}

function toggleNavGroup(el) {
  const items = el.nextElementSibling;
  const arrow = el.querySelector(".nav-arrow");
  if (!items) return;
  const isHidden = items.style.display === "none";
  items.style.display = isHidden ? "block" : "none";
  if (arrow) arrow.classList.toggle("open", isHidden);
}

window._routeScriptPromises = window._routeScriptPromises || {};
function getRouteScript(page) {
  const routeScriptMap = {
    karyawan: "modules-karyawan.js",
    "struktur-org": "modules-karyawan.js",
    onboarding: "modules-karyawan.js",
    offboarding: "modules-karyawan.js",
    "jobdesk-mgmt": "modules-karyawan.js",
    lowongan: "modules-karyawan.js",
    pipeline: "modules-karyawan.js",
    kandidat: "modules-karyawan.js",
  };
  return routeScriptMap[page] || null;
}
function getScriptVersion(src) {
  const tags = Array.from(document.querySelectorAll("script[src]"));
  const found = tags.find((s) => {
    const clean = (s.getAttribute("src") || "").split("?")[0];
    return clean === src;
  });
  if (!found) return "";
  try {
    const u = new URL(found.src, window.location.origin);
    return u.searchParams.get("v") || "";
  } catch (e) {
    return "";
  }
}
function loadScriptOnce(src) {
  if (!src) return Promise.resolve();
  if (window._routeScriptPromises[src]) return window._routeScriptPromises[src];
  window._routeScriptPromises[src] = new Promise((resolve, reject) => {
    const staticScript = Array.from(
      document.querySelectorAll("script[src]"),
    ).find((el) => {
      const clean = (el.getAttribute("src") || "").split("?")[0];
      return clean === src && !el.hasAttribute("data-lazy-src");
    });
    if (staticScript) return resolve();

    const existing = Array.from(
      document.querySelectorAll("script[data-lazy-src]"),
    ).find((el) => el.getAttribute("data-lazy-src") === src);
    if (existing) {
      if (existing.getAttribute("data-error") === "1") {
        delete window._routeScriptPromises[src];
        return reject(new Error(`Gagal load ${src}`));
      }
      if (existing.getAttribute("data-loaded") === "1") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          existing.setAttribute("data-error", "1");
          delete window._routeScriptPromises[src];
          reject(new Error(`Gagal load ${src}`));
        },
        { once: true },
      );
      return;
    }
    const s = document.createElement("script");
    const version = getScriptVersion(src);
    s.src = version
      ? `${src}?v=${encodeURIComponent(version)}`
      : `${src}?v=${Date.now()}`;
    s.charset = "utf-8";
    s.setAttribute("data-lazy-src", src);
    s.onload = () => {
      s.setAttribute("data-loaded", "1");
      resolve();
    };
    s.onerror = () => {
      s.setAttribute("data-error", "1");
      delete window._routeScriptPromises[src];
      reject(new Error(`Gagal load ${src}`));
    };
    document.body.appendChild(s);
  });
  return window._routeScriptPromises[src];
}

function runPageResourceCleanup(reason) {
  if (typeof window.cleanupCurrentPageResources === "function") {
    try {
      window.cleanupCurrentPageResources(reason);
    } catch (e) {
      console.warn("cleanupCurrentPageResources failed:", e);
    }
  }
  const handlers = Array.isArray(window._pageResourceCleanupHandlers)
    ? window._pageResourceCleanupHandlers
    : [];
  handlers.forEach((handler) => {
    try {
      handler(reason);
    } catch (e) {
      console.warn("page resource cleanup handler failed:", e);
    }
  });
}

function navigateTo(page) {
  runPageResourceCleanup("navigate");
  const adminRoles = ["admin", "bod", "head", "manager"];
  const isPortalUser = !adminRoles.includes(currentUser?.role || "");
  if (!canAccessPage(page)) {
    toast("Akses ke menu/sub-menu ini dibatasi oleh Administrator (RBAC)", "error");
    navigateTo(isPortalUser ? "portal" : "dashboard");
    return;
  }
  if (["lowongan", "pipeline", "kandidat"].includes(page) && !canSeeRekrutmen()) {
    toast("Akses menu Rekrutmen ditolak", "error");
    navigateTo(isPortalUser ? "portal" : "dashboard");
    return;
  }
  if (currentPage !== page) {
    lastPage = currentPage;
  }
  currentPage = page;
  unsubscribers.forEach((fn) => fn());
  unsubscribers = [];
  document
    .querySelectorAll(".nav-item")
    .forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((el) => {
    if (el.getAttribute("onclick")?.includes(`'${page}'`))
      el.classList.add("active");
  });
  // Auto-expand nav-group containing active page
  document.querySelectorAll(".nav-item.active").forEach((el) => {
    const groupItems = el.closest(".nav-group-items");
    if (groupItems) {
      groupItems.style.display = "block";
      const arrow =
        groupItems.previousElementSibling?.querySelector(".nav-arrow");
      if (arrow) arrow.classList.add("open");
    }
  });
  const main = document.getElementById("mainContent");
  if (!main) return;
  closeSidebar();
  const routes = {
    dashboard: "renderDashboard",
    departemen: "renderDepartemen",
    posisi: "renderPosisi",
    cabang: "renderCabang",
    karyawan: "renderKaryawan",
    "struktur-org": "renderStrukturOrg",
    onboarding: "renderOnboarding",
    offboarding: "renderOffboarding",
    "jobdesk-mgmt": "renderJobdeskMgmt",
    lowongan: "renderLowongan",
    pipeline: "renderPipeline",
    kandidat: "renderKandidat",
    "form-pelamar-mgmt": "renderFormPelamarMgmt",
    "form-pelamar": "renderPublicFormPelamar",
    pelamar: "renderPublicFormPelamar",
    "psychology-test": "renderPublicPsychologyTest",
    "tes-psikologi": "renderPublicPsychologyTest",
    absensi: "renderAbsensiIJEF",
    cuti: "renderCuti",
    overtime: "renderOvertime",
    "hari-libur": "renderHariLibur",
    penalty: "renderPenalty",
    penggajian: "renderPenggajian",
    "laporan-keuangan": "renderLaporanKeuangan",
    "tax-calc": "renderTaxCalc",
    insentif: "renderInsentif",
    "system-admin": "renderSystemAdmin",
    reimbursement: "renderReimbursement",
    kasbon: "renderKasbon",
    tunjangan: "renderTunjangan",
    kpi: "renderKPI",
    pelatihan: "renderPelatihan",
    "disc-test": "renderDiscTestPage",
    kontrak: "renderKontrak",
    "legal-perizinan": "renderLegalPerizinan",
    "legal-kajian": "renderKajianHukum",
    "legal-sengketa": "renderLegalSengketa",
    asset: "renderAsset",
    peraturan: "renderPeraturan",
    surat: "renderSurat",
    meeting: "renderMeeting",
    chat: "renderChat",
    broadcast: "renderBroadcast",
    inbox: "renderInbox",
    notifikasi: "renderNotifikasi",
    pengumuman: "renderPengumuman",
    akun: "renderAkun",
    "approval-center": "renderApprovalCenter",
    "approval-mgmt": "renderApprovalMgmt",
    "qr-share": "renderQRShare",
    portal: "renderPortal",
    "portal-absensi": "renderPortalAbsensi",
    "portal-cuti": "renderPortalCuti",
    "portal-gaji": "renderPortalGaji",
    "portal-jobdesk": "renderPortalJobdesk",
    "portal-dokumen": "renderPortalDokumen",
    "portal-peraturan": "renderPortalPeraturan",
    "portal-disc": "renderPortalDisc",
    "portal-reimburse": "renderPortalReimburse",
    "portal-kasbon": "renderPortalKasbon",
    "portal-kpi": "renderPortalKPI",
    "portal-struktur": "renderStrukturOrg",
    "portal-libur": "renderHariLibur",
    "portal-pengumuman": "renderPortalPengumuman",
    "portal-broadcast": "renderPortalBroadcast",
    "portal-meeting": "renderPortalMeeting",
    "portal-invite": "renderPortalInvite",
    "portal-overtime": "renderPortalOvertime",
    "portal-setting": "renderPortalSetting",
    "portal-share": "renderPortalShare",
    "perjalanan-dinas": "renderPerjalananDinas",
    "portal-perjalanan-dinas": "renderPortalPerjalananDinas",
    "test-kesehatan": "renderTestKesehatan",
    "portal-test-kesehatan": "renderPortalTestKesehatan",
    "daily-task": "renderDailyTask",
    "report-summary": "renderReportSummary",
    kaizen: "renderFormKaizen",
    panduan: "renderPanduan",
  };

  const funcName = routes[page];
  const fn = window[funcName];

  if (typeof fn === "function") {
    try {
      fn();
    } catch (e) {
      console.error(`Error rendering page "${page}":`, e);
      main.innerHTML = `<div class="empty-state"><div class="icon">❌</div><p>Gagal memuat halaman "${page}". Silakan refresh browser.</p></div>`;
    }
  } else if (funcName) {
    // Retry with increasing delays (in case scripts are still loading on slow connections)
    main.innerHTML = `<div class="empty-state"><div class="icon">⌛</div><p>Memuat modul "${page}"...</p></div>`;
    const startRetry = () => {
      let attempt = 0;
      const delays = [300, 700, 1500, 3000];
      const tryRender = () => {
        const retryFn = window[funcName];
        if (typeof retryFn === "function") {
          try {
            retryFn();
          } catch (e) {
            console.error(`Error rendering "${page}":`, e);
            main.innerHTML = `<div class="empty-state"><div class="icon">❌</div><p>Gagal memuat halaman "${page}". Silakan refresh browser.</p></div>`;
          }
        } else if (attempt < delays.length) {
          setTimeout(tryRender, delays[attempt++]);
        } else {
          main.innerHTML = `<div class="empty-state"><div class="icon">⚠️</div><p>Halaman "${page}" gagal dimuat. Periksa koneksi lalu refresh browser.</p></div>`;
        }
      };
      setTimeout(tryRender, delays[attempt++]);
    };

    const routeScript = getRouteScript(page);
    if (routeScript) {
      loadScriptOnce(routeScript)
        .then(startRetry)
        .catch((e) => {
          console.warn("Lazy-load route script failed:", e);
          main.innerHTML = `<div class="empty-state"><div class="icon">⚠️</div><p>Modul "${page}" gagal dimuat. Coba refresh browser.</p></div>`;
        });
    } else {
      startRetry();
    }
  } else {
    main.innerHTML = `<div class="empty-state"><div class="icon">🚧</div><p>Halaman "${page}" dalam pengembangan</p></div>`;
  }
}

function renderBackButton() {
  if (!lastPage || lastPage === currentPage) return "";
  return `<button class="btn btn-xs btn-outline" onclick="navigateTo('${lastPage}')" style="margin-right:8px;padding:4px 8px;display:inline-flex;align-items:center;gap:4px">← Kembali</button>`;
}

function toggleSidebar() {
  const sb = document.getElementById("sidebar");
  const ov = document.getElementById("overlaySidebar");
  if (sb) {
    sb.classList.toggle("open");
  }
  if (ov) {
    ov.classList.toggle("active");
  }
}
function closeSidebar() {
  const sb = document.getElementById("sidebar");
  const ov = document.getElementById("overlaySidebar");
  if (sb) {
    sb.classList.remove("open");
  }
  if (ov) {
    ov.classList.remove("active");
  }
}

let _modalPersistent = false;
function openModal(html, large, persistent = false) {
  _modalPersistent = persistent;
  const o = document.getElementById("modalOverlay"),
    c = document.getElementById("modalContent");
  c.className = "modal" + (large ? " modal-lg" : "");
  c.innerHTML = html;
  o.classList.add("active");
}
function closeModal(e) {
  if (_modalPersistent && e && e.target === document.getElementById("modalOverlay")) return;
  runPageResourceCleanup("modal-close");
  document.getElementById("modalOverlay").classList.remove("active");
  _modalPersistent = false;
}
function closeModalDirect() {
  runPageResourceCleanup("modal-close");
  document.getElementById("modalOverlay").classList.remove("active");
  _modalPersistent = false;
  // Clean up zoom drag listeners
  if (typeof handleZoomDrag === "function") {
    document.removeEventListener("mousemove", handleZoomDrag);
    document.removeEventListener("mouseup", handleZoomDragEnd);
  }
}

function toast(msg, type = "info") {
  const c = document.getElementById("toastContainer"),
    el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function escHtml(str) {
  const d = document.createElement("div");
  d.textContent = str || "";
  return d.innerHTML;
}

function normalizeGAStaffName(name) {
  if (!name) return name;
  const upper = String(name).toUpperCase();
  if (upper.includes("NANDA") || upper.includes("YOGA")) {
    return "MUHAMMAD RIZKY NUR FADILAH";
  }
  return name;
}

function escAttr(str) {
  return escHtml(str).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// == APPROVAL FLOW CACHE — Pending approver visibility ========-
var _approvalFlowCache = null;
async function loadApprovalFlows() {
  if (_approvalFlowCache) return _approvalFlowCache;
  const snap = await db.collection("hrd_approval_flow").get();
  _approvalFlowCache = [];
  snap.forEach(function (d) {
    _approvalFlowCache.push({ id: d.id, ...d.data() });
  });
  return _approvalFlowCache;
}
function invalidateApprovalFlowCache() {
  _approvalFlowCache = null;
}

/**
 * AUTO DETECT DEVICE TYPE
 * returns: 'mobile', 'tablet', or 'desktop'
 */
function getDeviceType() {
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return "tablet";
  }
  if (
    /Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(
      ua,
    )
  ) {
    return "mobile";
  }
  return "desktop";
}

function normalizePersonName(name) {
  return String(name || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isSameName(name1, name2) {
  if (!name1 || !name2) return false;
  const n1 = normalizePersonName(name1);
  const n2 = normalizePersonName(name2);
  if (n1 === n2) return true;
  if (n1.length > 3 && n2.length > 3 && (n1.includes(n2) || n2.includes(n1))) return true;
  return false;
}

function isUserAllowedToApprove(currentApprover) {
  if (!currentUser) return false;
  if (hasAccess(6) || currentUser.role === 'admin' || currentUser.role === 'bod') return true;

  const myName = (currentUser.nama || "").toLowerCase().trim();
  const approver = (currentApprover || "").toLowerCase().trim();

  if (isSameName(approver, myName)) return true;

  const isIrsan = myName.includes("irsan janwar");
  if (isIrsan && approver.includes("agus")) {
    return true;
  }

  return false;
}

function getTaskOwnerDisplayName(task) {
  return task?.targetUserName || task?.nama || task?.pic || "";
}

function doesTaskBelongToUser(task, user) {
  const targetUser = user || (typeof currentUser !== 'undefined' ? currentUser : null);
  if (!task || !targetUser) return false;
  const userId = String(targetUser.id || "").toLowerCase().trim();
  const taskUserId = String(task.userId || "").toLowerCase().trim();
  const taskKaryawanId = String(task.karyawanId || "").toLowerCase().trim();

  if (userId && (taskUserId === userId || taskKaryawanId === userId))
    return true;

  const ownerName = getTaskOwnerDisplayName(task);
  const userNama = targetUser.nama || "";

  if (isSameName(ownerName, userNama)) return true;

  const userLower = String(userNama).toLowerCase();
  const isIrsanUser = userLower.includes("irsan janwar") || userId === "icei" || userId === "irsan";
  const isAgusUser = userLower.includes("agus");
  if (isIrsanUser || isAgusUser) {
    const ownerLower = String(ownerName).toLowerCase();
    if (
      ownerLower.includes("irsan janwar") ||
      ownerLower.includes("agus") ||
      taskUserId === "icei" ||
      taskUserId === "irsan" ||
      taskUserId === "agus" ||
      taskUserId === "admin"
    ) return true;
  }

  return false;
}

function wasTaskAssignedByUser(task, user) {
  const targetUser = user || currentUser;
  if (!task || !targetUser) return false;
  const userId = targetUser.id || "";
  if (userId && task.assignedBy === userId) return true;
  return isSameName(task.assignedByName || "", targetUser.nama || "");
}

function isDailyReportEntry(task) {
  return (
    task?.type === "report" ||
    String(task?.title || "").includes("Daily Report")
  );
}

function isTaskInDivision(t, divFilter) {
  if (!divFilter || divFilter === "all" || divFilter === "Semua") return true;
  const divUpper = String(divFilter).toUpperCase().trim();
  const mainDept = String(t?.departemen || t?.divisi || "").toUpperCase().trim();
  const extraDepts = Array.isArray(t?.departemenTambahan)
    ? t.departemenTambahan.map((x) => String(x).toUpperCase().trim())
    : [];
  const cat = String(t?.kategori || "").toUpperCase().trim();

  const academicDeptsAndCats = [
    "ACADEMIC", "AKADEMIK", "SISWA", "SENSEI", "CURRICULUM", "TSK-JOB"
  ];
  const isAcademicMatch =
    academicDeptsAndCats.some((a) => mainDept.includes(a)) ||
    academicDeptsAndCats.some((a) => extraDepts.some((d) => d.includes(a))) ||
    academicDeptsAndCats.includes(cat);

  if (divUpper === "ACADEMIC") {
    return isAcademicMatch;
  } else if (divUpper === "OFFICE") {
    const officeDeptsAndCats = [
      "OFFICE", "MANAJEMEN", "MANAGEMENT", "GENERAL", "HR", "LEGAL",
      "FINANCE", "MARKETING", "SALES", "GA", "FACILITY", "PROMOSI",
      "DOCUMENT", "KEUANGAN", "KINERJA"
    ];
    const isOfficeMatch =
      officeDeptsAndCats.some((o) => mainDept.includes(o)) ||
      officeDeptsAndCats.some((o) => extraDepts.some((d) => d.includes(o))) ||
      officeDeptsAndCats.includes(cat) ||
      ["FACILITY'S", "FINANCE", "HR & LEGAL", "PROMOSI", "DOCUMENT", "MARKETING & SALES"].includes(cat);

    return isOfficeMatch || !isAcademicMatch;
  }
  return mainDept.includes(divUpper);
}

function getApprovalCategory(col, data) {
  const type = (data.jenis || data.type || "").toUpperCase();
  if (col === "hrd_cuti") {
    if (type.includes("WFH")) return "WFH";
    return "Cuti/Izin";
  }
  if (col === "hrd_overtime") return "Overtime";
  if (col === "hrd_reimbursement" || col === "hrd_reimburse_dinas")
    return "Reimbursement";
  if (col === "hrd_kasbon") return "Kasbon";
  if (col === "hrd_dinas_luar") return "Dinas Luar";
  if (col === "hrd_perjalanan_dinas") return "SPPD";
  return "";
}

function getApprovalStepsForItem(flows, itemOrName, category) {
  const item =
    itemOrName && typeof itemOrName === "object"
      ? itemOrName
      : { nama: itemOrName };
  const namaLow = (item.nama || "").toLowerCase().trim();
  if (!namaLow) return [];
  const itemCategory =
    category ||
    (item.collection ? getApprovalCategory(item.collection, item) : "");
  if (Array.isArray(item.approvalFlow) && item.approvalFlow.length) {
    if (Array.isArray(item.approvalFlow[0]?.steps)) {
      const embeddedFlow =
        (itemCategory &&
          item.approvalFlow.find((flow) => flow?.jenis === itemCategory)) ||
        item.approvalFlow[0];
      return embeddedFlow?.steps || [];
    }
    const looksLikeStepArray = item.approvalFlow.every(
      (step) =>
        step &&
        typeof step === "object" &&
        "nama" in step &&
        !("steps" in step) &&
        !("pengaju" in step) &&
        !("jenis" in step),
    );
    if (looksLikeStepArray) return item.approvalFlow;
  }
  if (!flows || !flows.length) return [];
  const personFlows = flows.filter(
    (f) => isSameName(f.pengaju, namaLow) && f.steps && f.steps.length > 0,
  );
  if (!personFlows.length) return [];
  if (itemCategory) {
    const exactFlow = personFlows.find((f) => f.jenis === itemCategory);
    if (exactFlow) return exactFlow.steps || [];
  }
  return (
    personFlows.sort(
      (a, b) => (b.steps?.length || 0) - (a.steps?.length || 0),
    )[0]?.steps || []
  );
}

function getApproverForItem(flows, itemOrName, approvalStep, category) {
  const steps = getApprovalStepsForItem(flows, itemOrName, category);
  var step = approvalStep || 0;
  return (steps[step] && steps[step].nama) || null;
}

function pendingApproverHtml(
  flows,
  itemOrName,
  status,
  approvalStep,
  category,
) {
  var isPending =
    status === "pending" || (status && status.indexOf("step") === 0);
  if (!isPending) return "";
  var approver = getApproverForItem(flows, itemOrName, approvalStep, category);
  if (!approver) return "";
  return (
    '<div class="text-xs" style="color:#1565c0;margin-top:2px">\u23F3 Menunggu: <b>' +
    escHtml(approver) +
    "</b></div>"
  );
}
function formatDate(d) {
  if (!d) return "-";
  const dt =
    typeof d === "string" ? new Date(d) : d.toDate ? d.toDate() : new Date(d);
  return dt.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function formatDateTime(d) {
  if (!d) return "-";
  const dt = typeof d === "string" ? new Date(d) : d.toDate ? d.toDate() : new Date(d);
  if (isNaN(dt)) return "-";
  return dt.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Jakarta"
  }).replace(/\./g, ':');
}
function formatCurrency(n) {
  return "Rp " + (Number(n) || 0).toLocaleString("id-ID");
}
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}
function generateNIP() {
  return (
    "NIP" + Date.now().toString().slice(-8) + Math.floor(Math.random() * 100)
  );
}
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function monthStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
function getSafeDateString(val) {
  if (!val) return "";
  let d = null;
  try {
    if (typeof val === "string") {
      if (val.includes("T")) d = new Date(val);
      else d = new Date(val + "T00:00:00");
    } else if (
      val &&
      typeof val === "object" &&
      typeof val.toDate === "function"
    ) {
      d = val.toDate();
    } else if (val instanceof Date) {
      d = val;
    } else {
      d = new Date(val);
    }
  } catch (e) {
    return "";
  }

  if (!d || isNaN(d.getTime())) return "";

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function getMonthDays(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/**
 * Counts work days between two dates, excluding Saturdays and Sundays.
 */
function countWorkDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  // Use T00:00:00 to ensure local time interpretation
  let start = new Date(startDate + "T00:00:00");
  let end = new Date(endDate + "T00:00:00");
  if (start > end) return 0;

  let count = 0;
  let cur = new Date(start);
  while (cur <= end) {
    let day = cur.getDay();
    if (day !== 0 && day !== 6) {
      // 0 = Sunday, 6 = Saturday
      count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

function listenNotifications() {
  // Request notification permission on mobile
  requestNotifPermission();
  // Listen for notifications targeted to this user's ID (single-field query to avoid composite index)
  const unsub1 = db
    .collection("hrd_notifikasi")
    .where("targetUser", "==", currentUser.id)
    .onSnapshot((snap) => {
      updateNotifBadge();
      snap.docChanges().forEach((change) => {
        if (change.type === "added") {
          const d = change.doc.data();
          if (d.read === false) {
            // Only show popup for truly new notifications (created within last 30s)
            var created = d.createdAt ? new Date(d.createdAt) : null;
            var isRecent = created && new Date() - created < 60000;
            if (isRecent) {
              playNotificationSound();
              showSystemNotification(d.title || "Notifikasi", d.message || "");
              showInAppNotification(
                d.title || "Notifikasi",
                d.message || "",
                d.link || "",
              );
            }
          }
        }
      });
    });
  unsubscribers.push(unsub1);
  // Also listen for notifications targeted to this user's role (e.g. 'hr', 'admin')
  const unsub2 = db
    .collection("hrd_notifikasi")
    .where("targetUser", "==", currentUser.role)
    .onSnapshot((snap) => {
      updateNotifBadge();
      snap.docChanges().forEach((change) => {
        if (change.type === "added") {
          const d = change.doc.data();
          if (d.read === false) {
            var created = d.createdAt ? new Date(d.createdAt) : null;
            var isRecent = created && new Date() - created < 60000;
            if (isRecent) {
              playNotificationSound();
              showInAppNotification(
                d.title || "Notifikasi",
                d.message || "",
                d.link || "",
              );
            }
          }
        }
      });
    });
  unsubscribers.push(unsub2);
  // Listen for broadcast messages
  const unsub3 = db.collection("hrd_broadcast").onSnapshot((snap) => {
    snap.docChanges().forEach((change) => {
      if (change.type === "added" && change.doc.data().createdAt) {
        const created = new Date(change.doc.data().createdAt);
        const now = new Date();
        if (now - created < 30000) playNotificationSound(); // Only play for recent (30s)
      }
    });
  });
  unsubscribers.push(unsub3);
  // Listen for meeting invites (single-field query to avoid composite index)
  const unsub4 = db
    .collection("hrd_meeting_invites")
    .where("targetUser", "==", currentUser.id)
    .onSnapshot((snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === "added") {
          const d = change.doc.data();
          if (d.read === false) playNotificationSound();
        }
      });
    });
  unsubscribers.push(unsub4);
  // Listen for new pengumuman
  const unsub5 = db.collection("hrd_pengumuman").onSnapshot((snap) => {
    snap.docChanges().forEach((change) => {
      if (change.type === "added" && change.doc.data().createdAt) {
        const created = new Date(change.doc.data().createdAt);
        const now = new Date();
        if (now - created < 30000) playNotificationSound();
      }
    });
  });
  unsubscribers.push(unsub5);
  // Listen for new meeting
  const unsub6 = db.collection("hrd_meeting").onSnapshot((snap) => {
    snap.docChanges().forEach((change) => {
      if (change.type === "added" && change.doc.data().createdAt) {
        const created = new Date(change.doc.data().createdAt);
        const now = new Date();
        if (now - created < 30000) playNotificationSound();
      }
    });
  });
  unsubscribers.push(unsub6);
  // Listen for chat messages
  const unsub7 = db.collection("hrd_chat").onSnapshot((snap) => {
    snap.docChanges().forEach((change) => {
      if (change.type === "added" && change.doc.data().createdAt) {
        const d = change.doc.data();
        if (d.userId !== currentUser.id) {
          const created = new Date(d.createdAt);
          const now = new Date();
          if (now - created < 15000) playNotificationSound();
        }
      }
    });
  });
  unsubscribers.push(unsub7);
}

// == NOTIFICATION SOUND — Loud & Clear ========================-
let _notifSoundCooldown = false;
let _notifAudioCtx = null;
let _audioUnlocked = false;
let _notifAudioEl = null;

// Create a reusable audio element with generated WAV (works better on mobile than Web Audio API)
function createNotifAudio() {
  if (_notifAudioEl) return _notifAudioEl;
  // Generate a short WAV notification sound programmatically
  const sampleRate = 22050;
  const duration = 1.2;
  const numSamples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  // WAV header
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++)
      view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);
  // Generate tones: 3 ascending beeps
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let val = 0;
    // Beep 1: 0-0.15s (880Hz)
    if (t < 0.15)
      val = Math.sin(2 * Math.PI * 880 * t) * 0.9 * (1 - (t / 0.15) * 0.3);
    // Beep 2: 0.18-0.33s (1109Hz)
    else if (t >= 0.18 && t < 0.33)
      val =
        Math.sin(2 * Math.PI * 1109 * t) *
        0.9 *
        (1 - ((t - 0.18) / 0.15) * 0.3);
    // Beep 3: 0.36-0.55s (1319Hz)
    else if (t >= 0.36 && t < 0.55)
      val =
        Math.sin(2 * Math.PI * 1319 * t) *
        0.95 *
        (1 - ((t - 0.36) / 0.19) * 0.5);
    // Repeat: Beep 4-6
    else if (t >= 0.6 && t < 0.75) val = Math.sin(2 * Math.PI * 880 * t) * 0.9;
    else if (t >= 0.78 && t < 0.93)
      val = Math.sin(2 * Math.PI * 1109 * t) * 0.9;
    else if (t >= 0.96 && t < 1.2)
      val =
        Math.sin(2 * Math.PI * 1568 * t) *
        1.0 *
        (1 - ((t - 0.96) / 0.24) * 0.6);
    view.setInt16(
      44 + i * 2,
      Math.max(-32768, Math.min(32767, Math.floor(val * 32767))),
      true,
    );
  }
  const blob = new Blob([buffer], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);
  _notifAudioEl = new Audio(url);
  _notifAudioEl.volume = 1.0;
  return _notifAudioEl;
}

function getAudioContext() {
  if (!_notifAudioCtx || _notifAudioCtx.state === "closed") {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    _notifAudioCtx = new AudioCtx();
  }
  if (_notifAudioCtx.state === "suspended") _notifAudioCtx.resume();
  return _notifAudioCtx;
}

function unlockAudio() {
  if (_audioUnlocked) return;
  try {
    // Method 1: Unlock Web Audio API
    const ctx = getAudioContext();
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
    // Method 2: Unlock HTML5 Audio element (critical for iOS)
    const audio = createNotifAudio();
    audio.muted = true;
    audio
      .play()
      .then(() => {
        audio.pause();
        audio.muted = false;
        audio.currentTime = 0;
      })
      .catch(() => {});
    _audioUnlocked = true;
  } catch (e) {}
}

function playNotificationSound() {
  if (_notifSoundCooldown) return;
  _notifSoundCooldown = true;
  setTimeout(() => {
    _notifSoundCooldown = false;
  }, 2000); // Reduced cooldown

  // Vibrate on mobile
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);

  // Method 1: HTML5 Audio - the most standard way
  try {
    const audio = createNotifAudio();
    audio.currentTime = 0;
    audio.volume = 1.0;

    // Play with fallback
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((e) => {
        // Fallback to Web Audio if autoplay is blocked
        playNotifWebAudio();
      });
    }
  } catch (e) {
    playNotifWebAudio();
  }
}

function playNotifWebAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx.state === "suspended") ctx.resume();
    const playTone = (freq, startTime, duration, vol) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
      gain.gain.setValueAtTime(vol || 1.0, ctx.currentTime + startTime);
      gain.gain.setValueAtTime(
        vol || 1.0,
        ctx.currentTime + startTime + duration * 0.7,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.01,
        ctx.currentTime + startTime + duration,
      );
      osc.start(ctx.currentTime + startTime);
      osc.stop(ctx.currentTime + startTime + duration);
    };
    playTone(880, 0, 0.12, 1.0);
    playTone(1109, 0.12, 0.12, 1.0);
    playTone(1319, 0.24, 0.25, 1.0);
    playTone(880, 0.55, 0.12, 1.0);
    playTone(1109, 0.67, 0.12, 1.0);
    playTone(1568, 0.79, 0.3, 1.0);
  } catch (e) {}
}

// Unlock audio on ANY user interaction (critical for mobile)
["click", "touchstart", "touchend", "keydown"].forEach((evt) => {
  document.addEventListener(evt, unlockAudio, { once: false, passive: true });
});
// Request notification permission for mobile (enables audio + system notifications)
function requestNotifPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().then((p) => {
      if (p === "granted") console.log("Notification permission granted");
    });
  }
}
// Show system notification (works even when tab is in background on mobile)
async function showSystemNotification(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted")
    return;

  // Use ServiceWorker for better reliability (especially on mobile background)
  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(title, {
        body: body,
        icon: "/icon-ijef-v3.png",
        badge: "/icon-ijef-v3.png",
        vibrate: [200, 100, 200],
        tag: "ims-notif-" + Date.now(),
        renotify: true,
        data: { url: window.location.origin },
      });
      return;
    } catch (e) {
      console.warn(
        "[Notif] SW showNotification failed, fallback to standard:",
        e.message,
      );
    }
  }

  // Fallback to standard Notification API
  try {
    new Notification(title, {
      body,
      icon: "/icon-ijef-v3.png",
      vibrate: [200, 100, 200],
    });
  } catch (e) {
    console.warn("[Notif] Standard Notification failed:", e.message);
  }
}

function showInAppNotification(title, message, link) {
  var container = document.getElementById("inAppNotifContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "inAppNotifContainer";
    container.style.cssText =
      "position:fixed;top:16px;right:16px;z-index:99999;display:flex;flex-direction:column;gap:10px;max-width:360px;width:calc(100% - 32px);pointer-events:none";
    document.body.appendChild(container);
  }
  var popup = document.createElement("div");
  popup.style.cssText =
    "background:#fff;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.15);padding:14px 16px;display:flex;gap:12px;align-items:flex-start;pointer-events:auto;cursor:pointer;border-left:4px solid #1565c0;transition:transform .3s ease,opacity .3s ease";
  popup.innerHTML =
    '<div style="font-size:1.4rem;flex-shrink:0">\u{1F514}</div><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:.88rem;color:#1a1a1a;margin-bottom:2px">' +
    escHtml(title) +
    '</div><div style="font-size:.8rem;color:#555;line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">' +
    escHtml(message) +
    '</div></div><button onclick="this.parentElement.remove()" style="background:none;border:none;font-size:1.1rem;cursor:pointer;color:#999;padding:0;line-height:1">\u00d7</button>';
  popup.onclick = function (e) {
    if (e.target.tagName === "BUTTON") return;
    popup.remove();
    if (link) navigateTo(link);
    else navigateTo("notifikasi");
  };
  container.appendChild(popup);
  setTimeout(function () {
    if (popup.parentElement) {
      popup.style.transform = "translateX(120%)";
      popup.style.opacity = "0";
      setTimeout(function () {
        popup.remove();
      }, 300);
    }
  }, 6000);
}

let _notifUnsubscribe = [];
async function updateNotifBadge() {
  if (!currentUser) return;
  try {
    // Initialize real-time listener if not already done
    if (_notifUnsubscribe.length === 0) {
      const handleSnapshot = (snap) => {
        let hasNewAdded = false;
        try {
          snap.docChanges().forEach(change => {
              if (change.type === "added" && change.doc.data().read === false) {
                  hasNewAdded = true;
              }
          });
          if (hasNewAdded) {
              playNotificationSound();
          }
        } catch (err) {}
        _calculateTotalUnread();
      };

      const q1 = db.collection("hrd_notifikasi").where("targetUser", "==", currentUser.id);
      _notifUnsubscribe.push(q1.onSnapshot(handleSnapshot, () => {}));
    }
  } catch (e) {
    console.warn("updateNotifBadge err:", e);
  }
}

async function _calculateTotalUnread() {
  if (!currentUser) return;
  try {
    const targets = [currentUser.id, currentUser.role, currentUser.nama, currentUser.posisi].filter(Boolean);
    let totalUnread = 0;
    const seenIds = new Set();
    for (const t of targets) {
      const snap = await db.collection("hrd_notifikasi").where("targetUser", "==", t).get();
      snap.forEach(doc => {
        if (!seenIds.has(doc.id)) {
          seenIds.add(doc.id);
          if (doc.data().read === false) totalUnread++;
        }
      });
    }

    const badge = document.getElementById("notifCount");
    if (badge) {
      badge.textContent = totalUnread;
      badge.style.display = totalUnread > 0 ? "block" : "none";
    }
  } catch (e) {
    console.warn("_calculateTotalUnread err:", e);
  }
}

async function sendNotification(targetUser, title, message, link) {
  await db.collection("hrd_notifikasi").add({
    targetUser,
    title,
    message,
    link: link || "",
    read: false,
    createdAt: new Date().toISOString(),
  });
}
async function sendNotificationBulk(userIds, title, message, link) {
  const batch = db.batch();
  userIds.forEach((uid) => {
    const ref = db.collection("hrd_notifikasi").doc();
    batch.set(ref, {
      targetUser: uid,
      title,
      message,
      link: link || "",
      read: false,
      createdAt: new Date().toISOString(),
    });
  });
  await batch.commit();
}

// Get all active user accounts
async function getAllUsers() {
  const snap = await db
    .collection("hrd_users")
    .where("status", "==", "aktif")
    .get();
  const users = [];
  snap.forEach((d) => users.push({ id: d.id, ...d.data() }));
  return users;
}

// == PWA INSTALL PROMPT ========================================-
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  // Show install button if visible
  const btn = document.getElementById("btnInstallPWA");
  if (btn) btn.style.display = "inline-flex";
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  toast("✅ Aplikasi berhasil diinstall!", "success");
  const btn = document.getElementById("btnInstallPWA");
  if (btn) btn.style.display = "none";
});

function triggerInstallPWA() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((result) => {
      if (result.outcome === "accepted")
        toast("✅ Aplikasi diinstall!", "success");
      deferredInstallPrompt = null;
    });
  } else {
    // Fallback instructions
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);
    if (isIOS) {
      toast('iOS: Tap Share (📈) → "Add to Home Screen"', "info");
    } else if (isAndroid) {
      toast('Android: Tap Menu (⋮) → "Add to Home Screen"', "info");
    } else {
      toast("Klik ikon install ([+]) di address bar browser Anda", "info");
    }
  }
}

if ("serviceWorker" in navigator) {
  // Only unregister service workers that are NOT firebase-messaging-sw.js
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => {
      if (r.active && r.active.scriptURL.includes("firebase-messaging-sw.js"))
        return;
      r.unregister();
    });
  });
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
document.addEventListener("DOMContentLoaded", initApp);

// == REAL-TIME SYNC: Auto-refresh current page when data changes ==-
function setupRealtimeSync() {
  // Listen to key collections and refresh current page when changes detected
  const watchCollections = [
    "hrd_karyawan",
    "hrd_absensi",
    "hrd_disc_results",
    "hrd_notifikasi",
    "hrd_pengumuman",
    "hrd_kandidat",
    "hrd_cuti",
  ];
  watchCollections.forEach((col) => {
    const unsub = db.collection(col).onSnapshot(
      () => {
        // Update notification badge always
        if (currentUser) updateNotifBadge();

        // == LIVE PORTAL REFRESH ==
        // If employee is viewing their own portal-absensi, refresh it automatically on data change
        if (
          col === "hrd_absensi" &&
          typeof currentPage !== "undefined" &&
          currentPage === "portal-absensi"
        ) {
          if (typeof renderPortalAbsensi === "function") {
            console.log("[SYNC] Live refreshing portal-absensi...");
            renderPortalAbsensi();
          }
        }
      },
      () => {},
    );
    unsubscribers.push(unsub);
  });

  // Listen for benefit config changes (invalidate cache so portals auto-update)
  const unsubBenefit = db
    .collection("hrd_config_benefit")
    .doc("current")
    .onSnapshot(
      () => {
        if (typeof invalidateBenefitCache === "function")
          invalidateBenefitCache();
      },
      () => {},
    );
  unsubscribers.push(unsubBenefit);

  // == REAL-TIME ACCESS CONTROL: Logout if account disabled ==-
  if (currentUser) {
    const unsubStatus = db
      .collection("hrd_users")
      .doc(currentUser.id)
      .onSnapshot((doc) => {
        if (doc.exists) {
          const d = doc.data();
          if (d.status === "nonaktif") {
            toast("Akun Anda dinonaktifkan oleh Admin. Keluar...", "error");
            setTimeout(doLogout, 3000);
          }
        }
      });
    unsubscribers.push(unsubStatus);
  }
}

function downloadBlob(data, fileName) {
  if (!data) return;
  const link = document.createElement("a");
  link.href = data;
  link.download = fileName || "download";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function hitungMasaKerja(tanggalMasuk) {
  if (!tanggalMasuk) return "-";
  const masuk = new Date(tanggalMasuk);
  const sekarang = new Date();
  let years = sekarang.getFullYear() - masuk.getFullYear();
  let months = sekarang.getMonth() - masuk.getMonth();
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years > 0) return years + " thn " + months + " bln";
  return months + " bulan";
}
