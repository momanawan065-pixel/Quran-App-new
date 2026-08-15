import { useState, useRef, useEffect } from "react";
import { initializeApp, getApps } from "firebase/app";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  addDoc,
  serverTimestamp,
  onSnapshot
} from "firebase/firestore";

import {
  getDatabase,
  ref,
  set,
  onValue,
  onDisconnect,
  remove
} from "firebase/database";
// ══════════════════════════════════════════════════════════════
//  FIREBASE CONFIG — line-quran-app
// ══════════════════════════════════════════════════════════════
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyAgZ75vERsq28DxEyDIWuojgQD8EQgN6Sk",
  authDomain:        "line-quran-app.firebaseapp.com",
  projectId:         "line-quran-app",
  storageBucket: "line-quran-app.firebasestorage.app",
messagingSenderId: "884151290442",
appId: "1:884151290442:web:396910466a93ba8a94b4b3",
measurementId: "G-PW7JENPZR0",
databaseURL: "https://line-quran-app-default-rtdb.firebaseio.com",
};

let fbApp = null;
let fbDb = null;
let fbRtdb = null;
let fbAuth = null;
let fbReady = false;
// ── Firebase state (CDN سے load ہوگا جب deploy کریں) ─────────
async function initFB() {
  if (fbReady) return true;

  try {
    if (!getApps().length) {
      fbApp = initializeApp(FIREBASE_CONFIG);
    } else {
      fbApp = getApps()[0];
    }

    fbDb = {
      getFirestore,
      doc,
      getDoc,
      setDoc,
      collection,
      getDocs,
      addDoc,
      serverTimestamp,
      onSnapshot,
      fs: getFirestore(fbApp)
    };

    fbRtdb = {
      ref,
      set,
      onValue,
      onDisconnect,
      remove,
      db: getDatabase(fbApp)
    };

    fbReady = true;
    return true;
  } catch (e) {
    console.warn("Firebase not available:", e.message);
    return false;
  }
}

// ── Firebase Helper Functions ─────────────────────────────────
async function fbGet(path) {
  if (!fbReady) return null;
  try {
    const snap = await fbDb.getDoc(fbDb.doc(fbDb.fs, path));
    return snap.exists() ? snap.data() : null;
  } catch(e) { return null; }
}

async function fbSet(path, data) {
  if (!fbReady) return false;
  try {
    await fbDb.setDoc(fbDb.doc(fbDb.fs, path),
      { ...data, updatedAt: fbDb.serverTimestamp() }, { merge: true });
    return true;
  } catch(e) { return false; }
}

async function fbAdd(colPath, data) {
  if (!fbReady) return null;
  try {
    return await fbDb.addDoc(fbDb.collection(fbDb.fs, colPath),
      { ...data, createdAt: fbDb.serverTimestamp() });
  } catch(e) { return null; }
}

// ── Live User Presence ────────────────────────────────────────
let currentUserId = null;

function getUserId() {
  if (currentUserId) return currentUserId;
  let id = localStorage.getItem("qli_user_id");
  if (!id) {
    id = "u_" + Math.random().toString(36).substr(2, 9);
    localStorage.setItem("qli_user_id", id);
  }
  currentUserId = id;
  return id;
}

async function updatePresence(page, lang) {
  if (!fbReady) return;
  try {
    const userId  = getUserId();
    const userRef = fbRtdb.ref(fbRtdb.db, "online/" + userId);
    await fbRtdb.set(userRef, {
      page, lang: lang || "none",
      device: /iPhone|iPad/.test(navigator.userAgent) ? "iOS" : "Android",
      time: Date.now(),
    });
    fbRtdb.onDisconnect(userRef).remove();
  } catch(e) {}
}

async function removePresence() {
  if (!fbReady) return;
  try {
    const userRef = fbRtdb.ref(fbRtdb.db, "online/" + getUserId());
    await fbRtdb.remove(userRef);
  } catch(e) {}
}

const SURAS = [
  { number:1,   name:"الفاتحة",       english:"Al-Fatihah",        ayahs:7,   juzz:1,  page:1   },
  { number:2,   name:"البقرة",        english:"Al-Baqarah",        ayahs:286, juzz:1,  page:2   },
  { number:3,   name:"آل عمران",      english:"Aal-Imran",         ayahs:200, juzz:3,  page:50  },
  { number:4,   name:"النساء",        english:"An-Nisa",           ayahs:176, juzz:4,  page:77  },
  { number:5,   name:"المائدة",       english:"Al-Maidah",         ayahs:120, juzz:6,  page:107 },
  { number:6,   name:"الأنعام",       english:"Al-Anam",           ayahs:165, juzz:7,  page:128 },
  { number:7,   name:"الأعراف",       english:"Al-Araf",           ayahs:206, juzz:8,  page:151 },
  { number:8,   name:"الأنفال",       english:"Al-Anfal",          ayahs:75,  juzz:9,  page:177 },
  { number:9,   name:"التوبة",        english:"At-Tawbah",         ayahs:129, juzz:10, page:187 },
  { number:10,  name:"يونس",          english:"Yunus",             ayahs:109, juzz:11, page:208 },
  { number:11,  name:"هود",           english:"Hud",               ayahs:123, juzz:11, page:221 },
  { number:12,  name:"يوسف",          english:"Yusuf",             ayahs:111, juzz:12, page:235 },
  { number:13,  name:"الرعد",         english:"Ar-Rad",            ayahs:43,  juzz:13, page:249 },
  { number:14,  name:"إبراهيم",       english:"Ibrahim",           ayahs:52,  juzz:13, page:255 },
  { number:15,  name:"الحجر",         english:"Al-Hijr",           ayahs:99,  juzz:14, page:262 },
  { number:16,  name:"النحل",         english:"An-Nahl",           ayahs:128, juzz:14, page:267 },
  { number:17,  name:"الإسراء",       english:"Al-Isra",           ayahs:111, juzz:15, page:282 },
  { number:18,  name:"الكهف",         english:"Al-Kahf",           ayahs:110, juzz:15, page:293 },
  { number:19,  name:"مريم",          english:"Maryam",            ayahs:98,  juzz:16, page:305 },
  { number:20,  name:"طه",            english:"Ta-Ha",             ayahs:135, juzz:16, page:312 },
  { number:21,  name:"الأنبياء",      english:"Al-Anbiya",         ayahs:112, juzz:17, page:322 },
  { number:22,  name:"الحج",          english:"Al-Hajj",           ayahs:78,  juzz:17, page:332 },
  { number:23,  name:"المؤمنون",      english:"Al-Muminun",        ayahs:118, juzz:18, page:342 },
  { number:24,  name:"النور",         english:"An-Nur",            ayahs:64,  juzz:18, page:350 },
  { number:25,  name:"الفرقان",       english:"Al-Furqan",         ayahs:77,  juzz:18, page:359 },
  { number:26,  name:"الشعراء",       english:"Ash-Shuara",        ayahs:227, juzz:19, page:367 },
  { number:27,  name:"النمل",         english:"An-Naml",           ayahs:93,  juzz:19, page:377 },
  { number:28,  name:"القصص",         english:"Al-Qasas",          ayahs:88,  juzz:20, page:385 },
  { number:29,  name:"العنكبوت",      english:"Al-Ankabut",        ayahs:69,  juzz:20, page:396 },
  { number:30,  name:"الروم",         english:"Ar-Rum",            ayahs:60,  juzz:21, page:404 },
  { number:31,  name:"لقمان",         english:"Luqman",            ayahs:34,  juzz:21, page:411 },
  { number:32,  name:"السجدة",        english:"As-Sajdah",         ayahs:30,  juzz:21, page:415 },
  { number:33,  name:"الأحزاب",       english:"Al-Ahzab",          ayahs:73,  juzz:21, page:418 },
  { number:34,  name:"سبأ",           english:"Saba",              ayahs:54,  juzz:22, page:428 },
  { number:35,  name:"فاطر",          english:"Fatir",             ayahs:45,  juzz:22, page:434 },
  { number:36,  name:"يس",            english:"Ya-Sin",            ayahs:83,  juzz:22, page:440 },
  { number:37,  name:"الصافات",       english:"As-Saffat",         ayahs:182, juzz:23, page:446 },
  { number:38,  name:"ص",             english:"Sad",               ayahs:88,  juzz:23, page:453 },
  { number:39,  name:"الزمر",         english:"Az-Zumar",          ayahs:75,  juzz:23, page:458 },
  { number:40,  name:"غافر",          english:"Ghafir",            ayahs:85,  juzz:24, page:467 },
  { number:41,  name:"فصلت",          english:"Fussilat",          ayahs:54,  juzz:24, page:477 },
  { number:42,  name:"الشورى",        english:"Ash-Shura",         ayahs:53,  juzz:25, page:483 },
  { number:43,  name:"الزخرف",        english:"Az-Zukhruf",        ayahs:89,  juzz:25, page:489 },
  { number:44,  name:"الدخان",        english:"Ad-Dukhan",         ayahs:59,  juzz:25, page:496 },
  { number:45,  name:"الجاثية",       english:"Al-Jathiyah",       ayahs:37,  juzz:25, page:499 },
  { number:46,  name:"الأحقاف",       english:"Al-Ahqaf",          ayahs:35,  juzz:26, page:502 },
  { number:47,  name:"محمد",          english:"Muhammad",          ayahs:38,  juzz:26, page:507 },
  { number:48,  name:"الفتح",         english:"Al-Fath",           ayahs:29,  juzz:26, page:511 },
  { number:49,  name:"الحجرات",       english:"Al-Hujurat",        ayahs:18,  juzz:26, page:515 },
  { number:50,  name:"ق",             english:"Qaf",               ayahs:45,  juzz:26, page:518 },
  { number:51,  name:"الذاريات",      english:"Adh-Dhariyat",      ayahs:60,  juzz:26, page:520 },
  { number:52,  name:"الطور",         english:"At-Tur",            ayahs:49,  juzz:27, page:523 },
  { number:53,  name:"النجم",         english:"An-Najm",           ayahs:62,  juzz:27, page:526 },
  { number:54,  name:"القمر",         english:"Al-Qamar",          ayahs:55,  juzz:27, page:528 },
  { number:55,  name:"الرحمن",        english:"Ar-Rahman",         ayahs:78,  juzz:27, page:531 },
  { number:56,  name:"الواقعة",       english:"Al-Waqiah",         ayahs:96,  juzz:27, page:534 },
  { number:57,  name:"الحديد",        english:"Al-Hadid",          ayahs:29,  juzz:27, page:537 },
  { number:58,  name:"المجادلة",      english:"Al-Mujadila",       ayahs:22,  juzz:28, page:542 },
  { number:59,  name:"الحشر",         english:"Al-Hashr",          ayahs:24,  juzz:28, page:545 },
  { number:60,  name:"الممتحنة",      english:"Al-Mumtahanah",     ayahs:13,  juzz:28, page:549 },
  { number:61,  name:"الصف",          english:"As-Saf",            ayahs:14,  juzz:28, page:551 },
  { number:62,  name:"الجمعة",        english:"Al-Jumuah",         ayahs:11,  juzz:28, page:553 },
  { number:63,  name:"المنافقون",     english:"Al-Munafiqun",      ayahs:11,  juzz:28, page:554 },
  { number:64,  name:"التغابن",       english:"At-Taghabun",       ayahs:18,  juzz:28, page:556 },
  { number:65,  name:"الطلاق",        english:"At-Talaq",          ayahs:12,  juzz:28, page:558 },
  { number:66,  name:"التحريم",       english:"At-Tahrim",         ayahs:12,  juzz:28, page:560 },
  { number:67,  name:"الملك",         english:"Al-Mulk",           ayahs:30,  juzz:29, page:562 },
  { number:68,  name:"القلم",         english:"Al-Qalam",          ayahs:52,  juzz:29, page:564 },
  { number:69,  name:"الحاقة",        english:"Al-Haqqah",         ayahs:52,  juzz:29, page:566 },
  { number:70,  name:"المعارج",       english:"Al-Maarij",         ayahs:44,  juzz:29, page:568 },
  { number:71,  name:"نوح",           english:"Nuh",               ayahs:28,  juzz:29, page:570 },
  { number:72,  name:"الجن",          english:"Al-Jinn",           ayahs:28,  juzz:29, page:572 },
  { number:73,  name:"المزمل",        english:"Al-Muzzammil",      ayahs:20,  juzz:29, page:574 },
  { number:74,  name:"المدثر",        english:"Al-Muddaththir",    ayahs:56,  juzz:29, page:575 },
  { number:75,  name:"القيامة",       english:"Al-Qiyamah",        ayahs:40,  juzz:29, page:577 },
  { number:76,  name:"الإنسان",       english:"Al-Insan",          ayahs:31,  juzz:29, page:578 },
  { number:77,  name:"المرسلات",      english:"Al-Mursalat",       ayahs:50,  juzz:29, page:580 },
  { number:78,  name:"النبأ",         english:"An-Naba",           ayahs:40,  juzz:30, page:582 },
  { number:79,  name:"النازعات",      english:"An-Naziat",         ayahs:46,  juzz:30, page:583 },
  { number:80,  name:"عبس",           english:"Abasa",             ayahs:42,  juzz:30, page:585 },
  { number:81,  name:"التكوير",       english:"At-Takwir",         ayahs:29,  juzz:30, page:586 },
  { number:82,  name:"الانفطار",      english:"Al-Infitar",        ayahs:19,  juzz:30, page:587 },
  { number:83,  name:"المطففين",      english:"Al-Mutaffifin",     ayahs:36,  juzz:30, page:587 },
  { number:84,  name:"الانشقاق",      english:"Al-Inshiqaq",       ayahs:25,  juzz:30, page:589 },
  { number:85,  name:"البروج",        english:"Al-Buruj",          ayahs:22,  juzz:30, page:590 },
  { number:86,  name:"الطارق",        english:"At-Tariq",          ayahs:17,  juzz:30, page:591 },
  { number:87,  name:"الأعلى",        english:"Al-Ala",            ayahs:19,  juzz:30, page:591 },
  { number:88,  name:"الغاشية",       english:"Al-Ghashiyah",      ayahs:26,  juzz:30, page:592 },
  { number:89,  name:"الفجر",         english:"Al-Fajr",           ayahs:30,  juzz:30, page:593 },
  { number:90,  name:"البلد",         english:"Al-Balad",          ayahs:20,  juzz:30, page:594 },
  { number:91,  name:"الشمس",         english:"Ash-Shams",         ayahs:15,  juzz:30, page:595 },
  { number:92,  name:"الليل",         english:"Al-Layl",           ayahs:21,  juzz:30, page:595 },
  { number:93,  name:"الضحى",         english:"Ad-Duha",           ayahs:11,  juzz:30, page:596 },
  { number:94,  name:"الشرح",         english:"Ash-Sharh",         ayahs:8,   juzz:30, page:596 },
  { number:95,  name:"التين",         english:"At-Tin",            ayahs:8,   juzz:30, page:597 },
  { number:96,  name:"العلق",         english:"Al-Alaq",           ayahs:19,  juzz:30, page:597 },
  { number:97,  name:"القدر",         english:"Al-Qadr",           ayahs:5,   juzz:30, page:598 },
  { number:98,  name:"البينة",        english:"Al-Bayyinah",       ayahs:8,   juzz:30, page:598 },
  { number:99,  name:"الزلزلة",       english:"Az-Zalzalah",       ayahs:8,   juzz:30, page:599 },
  { number:100, name:"العاديات",      english:"Al-Adiyat",         ayahs:11,  juzz:30, page:599 },
  { number:101, name:"القارعة",       english:"Al-Qariah",         ayahs:11,  juzz:30, page:600 },
  { number:102, name:"التكاثر",       english:"At-Takathur",       ayahs:8,   juzz:30, page:600 },
  { number:103, name:"العصر",         english:"Al-Asr",            ayahs:3,   juzz:30, page:601 },
  { number:104, name:"الهمزة",        english:"Al-Humazah",        ayahs:9,   juzz:30, page:601 },
  { number:105, name:"الفيل",         english:"Al-Fil",            ayahs:5,   juzz:30, page:601 },
  { number:106, name:"قريش",          english:"Quraysh",           ayahs:4,   juzz:30, page:602 },
  { number:107, name:"الماعون",       english:"Al-Maun",           ayahs:7,   juzz:30, page:602 },
  { number:108, name:"الكوثر",        english:"Al-Kawthar",        ayahs:3,   juzz:30, page:602 },
  { number:109, name:"الكافرون",      english:"Al-Kafirun",        ayahs:6,   juzz:30, page:603 },
  { number:110, name:"النصر",         english:"An-Nasr",           ayahs:3,   juzz:30, page:603 },
  { number:111, name:"المسد",         english:"Al-Masad",          ayahs:5,   juzz:30, page:603 },
  { number:112, name:"الإخلاص",       english:"Al-Ikhlas",         ayahs:4,   juzz:30, page:604 },
  { number:113, name:"الفلق",         english:"Al-Falaq",          ayahs:5,   juzz:30, page:604 },
  { number:114, name:"الناس",         english:"An-Nas",            ayahs:6,   juzz:30, page:604 },
];

const JUZZ_LIST = [
  { number:1,  name:"الم",                  english:"Alif Lam Mim",        startPage:1   },
  { number:2,  name:"سَيَقُولُ",            english:"Sayaqool",            startPage:22  },
  { number:3,  name:"تِلْكَ الرُّسُلُ",    english:"Tilkar-Rusul",        startPage:42  },
  { number:4,  name:"لَنْ تَنَالُوا",       english:"Lan Tanaloo",         startPage:62  },
  { number:5,  name:"وَالْمُحْصَنَاتُ",    english:"Wal-Muhsanat",        startPage:82  },
  { number:6,  name:"لَا يُحِبُّ اللَّه",  english:"La Yuhibbullah",      startPage:102 },
  { number:7,  name:"وَإِذَا سَمِعُوا",    english:"Wa Iza Samiu",        startPage:121 },
  { number:8,  name:"وَلَوْ أَنَّنَا",     english:"Wa Lau Annana",       startPage:142 },
  { number:9,  name:"قَالَ الْمَلَأُ",     english:"Qalal Malao",         startPage:162 },
  { number:10, name:"وَاعْلَمُوا",         english:"Waaʿlamu",            startPage:182 },
  { number:11, name:"يَعْتَذِرُونَ",       english:"Yaʿtazeroon",         startPage:201 },
  { number:12, name:"وَمَا مِنْ دَابَّة",  english:"Wa Ma Min Dabbah",    startPage:221 },
  { number:13, name:"وَمَا أُبَرِّئُ",     english:"Wa Ma Ubarrio",       startPage:241 },
  { number:14, name:"رُبَمَا",             english:"Rubama",              startPage:261 },
  { number:15, name:"سُبْحَانَ الَّذِي",  english:"Subhanalladhi",       startPage:282 },
  { number:16, name:"قَالَ أَلَمْ",        english:"Qal Alam",            startPage:302 },
  { number:17, name:"اقْتَرَبَ",          english:"Aqtaraba",            startPage:322 },
  { number:18, name:"قَدْ أَفْلَحَ",       english:"Qad Aflaha",          startPage:342 },
  { number:19, name:"وَقَالَ الَّذِينَ",   english:"Waqalal-Ladhina",     startPage:362 },
  { number:20, name:"أَمَّنْ خَلَقَ",      english:"Amman Khalaqa",       startPage:382 },
  { number:21, name:"اتْلُ مَا أُوحِيَ",  english:"Utlu Ma Oohiya",      startPage:402 },
  { number:22, name:"وَمَنْ يَقْنُتْ",    english:"Wa Man Yaqnut",       startPage:422 },
  { number:23, name:"وَمَا لِيَ",          english:"Wa Mali",             startPage:442 },
  { number:24, name:"فَمَنْ أَظْلَمُ",    english:"Faman Azlamu",        startPage:462 },
  { number:25, name:"إِلَيْهِ يُرَدُّ",   english:"Ilayhi Yuraddu",      startPage:482 },
  { number:26, name:"حم",                  english:"Ha Mim",              startPage:502 },
  { number:27, name:"قَالَ فَمَا خَطْبُكُم",english:"Qala Fama Khatbukum",startPage:522},
  { number:28, name:"قَدْ سَمِعَ اللَّه", english:"Qad Samiallah",       startPage:542 },
  { number:29, name:"تَبَارَكَ الَّذِي",  english:"Tabarakallazi",       startPage:562 },
  { number:30, name:"عَمَّ",              english:"Amma",                startPage:582 },
];

// ── Helper: page number سے surah info نکالیں ─────────────────
function getSurahForPage(pageNum) {
  // SURAS array میں page property ہے — وہ surah جس کا page <= pageNum
  let found = SURAS[0];
  for (let i = 0; i < SURAS.length; i++) {
    if (SURAS[i].page <= pageNum) {
      found = SURAS[i];
    } else {
      break;
    }
  }
  return found;
}

// ── Juzz for page ─────────────────────────────────────────────
const JUZZ_PAGES = [
  {juzz:1,page:1},{juzz:2,page:22},{juzz:3,page:42},{juzz:4,page:62},
  {juzz:5,page:82},{juzz:6,page:102},{juzz:7,page:122},{juzz:8,page:142},
  {juzz:9,page:162},{juzz:10,page:182},{juzz:11,page:202},{juzz:12,page:222},
  {juzz:13,page:242},{juzz:14,page:262},{juzz:15,page:282},{juzz:16,page:302},
  {juzz:17,page:322},{juzz:18,page:342},{juzz:19,page:362},{juzz:20,page:382},
  {juzz:21,page:402},{juzz:22,page:422},{juzz:23,page:442},{juzz:24,page:462},
  {juzz:25,page:482},{juzz:26,page:502},{juzz:27,page:522},{juzz:28,page:542},
  {juzz:29,page:562},{juzz:30,page:582},
];

function getJuzzForPage(pageNum) {
  let juzz = 1;
  for (let i = 0; i < JUZZ_PAGES.length; i++) {
    if (JUZZ_PAGES[i].page <= pageNum) juzz = JUZZ_PAGES[i].juzz;
    else break;
  }
  return juzz;
}

// ── Quran page images ─────────────────────────────────────
// تصاویر یہاں رکھیں: public/pages/page2.png, page3.png ...
// نیا صفحہ شامل کرنے کے لیے: 5: "/pages/page5.png"
const QURAN_PAGES = {
  2:  "/pages/page2.png",
  3:  "/pages/page3.png",
  4:  "/pages/page4.png",
  // 5:  "/pages/page5.png",
  // 6:  "/pages/page6.png",
  // 7:  "/pages/page7.png",
  // 8:  "/pages/page8.png",
  // 9:  "/pages/page9.png",
  // 10: "/pages/page10.png",
  // یہاں مزید صفحے شامل کرتے جائیں...
};

const RECITERS = [
  { id:0,  name:"Hafiz Abdul Moman",           style:"Tajweed",   available:true  },
  { id:1,  name:"Abdul Basit Abdul Samad",    style:"Mujawwad",  available:true  },
  { id:2,  name:"Mishary Rashid Alafasy",     style:"Murattal",  available:true  },
  { id:3,  name:"Mahmoud Khalil Al-Hussary",  style:"Murattal",  available:true  },
  { id:4,  name:"Mohamed Siddiq Al-Minshawi", style:"Mujawwad",  available:true  },
  { id:5,  name:"Saad Al-Ghamdi",             style:"Murattal",  available:true  },
  { id:6,  name:"Yasser Al-Dosari",           style:"Murattal",  available:true  },
  { id:7,  name:"Hani Ar-Rifai",              style:"Murattal",  available:true  },
  { id:8,  name:"Maher Al-Muaiqly",           style:"Murattal",  available:false },
  { id:9,  name:"Abdul Rahman Al-Sudais",     style:"Murattal",  available:false },
  { id:10, name:"Saud Al-Shuraim",            style:"Murattal",  available:false },
  { id:11, name:"Ali Abdur-Rahman Al-Hudhaify",style:"Murattal", available:false },
  { id:12, name:"Khalid Al-Qahtani",          style:"Murattal",  available:false },
  { id:13, name:"Nasser Al-Qatami",           style:"Murattal",  available:false },
  { id:14, name:"Ahmad Al-Ajmi",              style:"Murattal",  available:false },
  { id:15, name:"Ibrahim Al-Akhdar",          style:"Mujawwad",  available:false },
];

const TRANSLATIONS = [
  // ── Available ──────────────────────────────────────────
  { id:"en", label:"English",          native:"English",       flag:"🇬🇧", available:true  },
  { id:"ur", label:"Urdu",             native:"اردو",           flag:"🇵🇰", available:true  },
  { id:"hi", label:"Hindi",            native:"हिन्दी",         flag:"🇮🇳", available:true  },
  { id:"zh", label:"Chinese",          native:"中文",           flag:"🇨🇳", available:true  },
  { id:"fa", label:"Persian",          native:"فارسی",          flag:"🇮🇷", available:true  },
  { id:"de", label:"German",           native:"Deutsch",        flag:"🇩🇪", available:true  },
  { id:"fr", label:"French",           native:"Français",       flag:"🇫🇷", available:true  },
  { id:"it", label:"Italian",          native:"Italiano",       flag:"🇮🇹", available:true  },
  { id:"pt", label:"Portuguese",       native:"Português",      flag:"🇧🇷", available:true  },
  { id:"ko", label:"Korean",           native:"한국어",          flag:"🇰🇷", available:true  },
  { id:"ja", label:"Japanese",         native:"日本語",          flag:"🇯🇵", available:true  },
  { id:"es", label:"Spanish",          native:"Español",        flag:"🇲🇽", available:true  },
  // ── Coming Soon ────────────────────────────────────────
  { id:"ar", label:"Arabic",           native:"العربية",        flag:"🇸🇦", available:false },
  { id:"tr", label:"Turkish",          native:"Türkçe",         flag:"🇹🇷", available:false },
  { id:"ms", label:"Malay",            native:"Bahasa Melayu",  flag:"🇲🇾", available:false },
  { id:"id", label:"Indonesian",       native:"Bahasa Indonesia",flag:"🇮🇩", available:false },
  { id:"bn", label:"Bengali",          native:"বাংলা",           flag:"🇧🇩", available:false },
  { id:"ru", label:"Russian",          native:"Русский",        flag:"🇷🇺", available:false },
  { id:"sw", label:"Swahili",          native:"Kiswahili",      flag:"🇰🇪", available:false },
  { id:"ha", label:"Hausa",            native:"Hausa",          flag:"🇳🇬", available:false },
  { id:"so", label:"Somali",           native:"Soomaali",       flag:"🇸🇴", available:false },
  { id:"am", label:"Amharic",          native:"አማርኛ",           flag:"🇪🇹", available:false },
  { id:"nl", label:"Dutch",            native:"Nederlands",     flag:"🇳🇱", available:false },
  { id:"pl", label:"Polish",           native:"Polski",         flag:"🇵🇱", available:false },
  { id:"uk", label:"Ukrainian",        native:"Українська",     flag:"🇺🇦", available:false },
  { id:"ro", label:"Romanian",         native:"Română",         flag:"🇷🇴", available:false },
  { id:"cs", label:"Czech",            native:"Čeština",        flag:"🇨🇿", available:false },
  { id:"sv", label:"Swedish",          native:"Svenska",        flag:"🇸🇪", available:false },
  { id:"no", label:"Norwegian",        native:"Norsk",          flag:"🇳🇴", available:false },
  { id:"da", label:"Danish",           native:"Dansk",          flag:"🇩🇰", available:false },
  { id:"fi", label:"Finnish",          native:"Suomi",          flag:"🇫🇮", available:false },
  { id:"el", label:"Greek",            native:"Ελληνικά",       flag:"🇬🇷", available:false },
  { id:"he", label:"Hebrew",           native:"עברית",           flag:"🇮🇱", available:false },
  { id:"az", label:"Azerbaijani",      native:"Azərbaycan",     flag:"🇦🇿", available:false },
  { id:"kk", label:"Kazakh",           native:"Қазақша",        flag:"🇰🇿", available:false },
  { id:"uz", label:"Uzbek",            native:"Oʻzbekcha",      flag:"🇺🇿", available:false },
  { id:"tg", label:"Tajik",            native:"Тоҷикӣ",         flag:"🇹🇯", available:false },
  { id:"ky", label:"Kyrgyz",           native:"Кыргызча",       flag:"🇰🇬", available:false },
  { id:"ps", label:"Pashto",           native:"پښتو",           flag:"🇦🇫", available:false },
  { id:"sd", label:"Sindhi",           native:"سنڌي",            flag:"🇵🇰", available:false },
  { id:"ta", label:"Tamil",            native:"தமிழ்",           flag:"🇱🇰", available:false },
  { id:"te", label:"Telugu",           native:"తెలుగు",           flag:"🇮🇳", available:false },
  { id:"ml", label:"Malayalam",        native:"മലയാളം",          flag:"🇮🇳", available:false },
  { id:"gu", label:"Gujarati",         native:"ગુજરાતી",         flag:"🇮🇳", available:false },
  { id:"mr", label:"Marathi",          native:"मराठी",           flag:"🇮🇳", available:false },
  { id:"pa", label:"Punjabi",          native:"ਪੰਜਾਬੀ",          flag:"🇮🇳", available:false },
  { id:"vi", label:"Vietnamese",       native:"Tiếng Việt",     flag:"🇻🇳", available:false },
  { id:"th", label:"Thai",             native:"ภาษาไทย",         flag:"🇹🇭", available:false },
  { id:"km", label:"Khmer",            native:"ខ្មែរ",             flag:"🇰🇭", available:false },
  { id:"my", label:"Burmese",          native:"မြန်မာဘာသာ",      flag:"🇲🇲", available:false },
  { id:"si", label:"Sinhala",          native:"සිංහල",           flag:"🇱🇰", available:false },
  { id:"tl", label:"Filipino",         native:"Filipino",       flag:"🇵🇭", available:false },
  { id:"af", label:"Afrikaans",        native:"Afrikaans",      flag:"🇿🇦", available:false },
  { id:"yo", label:"Yoruba",           native:"Yorùbá",         flag:"🇳🇬", available:false },
  { id:"ig", label:"Igbo",             native:"Igbo",           flag:"🇳🇬", available:false },
];

const AYAHS = [
  { number:1, arabic:"بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    en:"In the name of Allah, the Entirely Merciful, the Especially Merciful.",
    ur:"اللہ کے نام سے شروع جو بڑا مہربان نہایت رحم والا ہے",
    hi:"अल्लाह के नाम से, जो बड़ा कृपालु, अत्यन्त दयावान है।",
    zh:"奉至仁至慈的真主之名。",
    fa:"به نام خداوند بخشنده مهربان", de:"Im Namen Allahs, des Allerbarmers.", fr:"Au nom d'Allah, le Tout Miséricordieux.",
    it:"Nel nome di Allah, il Compassionevole.", pt:"Em nome de Allah, o Clemente.",
    ko:"자비롭고 자애로우신 알라의 이름으로", ja:"慈悲深いアッラーの御名において", es:"En el nombre de Alá, el Compasivo." },
  { number:2, arabic:"الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    en:"All praise is due to Allah, Lord of the worlds.",
    ur:"تمام تعریفیں اللہ کے لیے ہیں جو تمام جہانوں کا پروردگار ہے",
    hi:"सारी प्रशंसा अल्लाह के लिए है जो सारे जगत का पालनहार है।",
    zh:"一切赞颂，全归真主，全世界的主。",
    fa:"ستایش خداوند را که پروردگار جهانیان است", de:"Lob sei Allah, dem Herrn der Welten.",
    fr:"Louange à Allah, Seigneur de l'univers.", it:"La lode appartiene ad Allah, Signore dei mondi.",
    pt:"O louvor pertence a Allah, Senhor dos mundos.", ko:"온 우주의 주 알라께 찬미를", ja:"賛美はアッラーに帰す", es:"Alabado sea Alá, Señor del universo." },
  { number:3, arabic:"الرَّحْمَٰنِ الرَّحِيمِ",
    en:"The Entirely Merciful, the Especially Merciful.",
    ur:"بڑا مہربان نہایت رحم والا",
    hi:"जो बड़ा कृपालु, अत्यन्त दयावान है।",
    zh:"至仁至慈的主。",
    fa:"بخشنده مهربان", de:"Dem Allerbarmer, dem Barmherzigen.", fr:"Le Tout Miséricordieux.",
    it:"Il Compassionevole, il Misericordioso.", pt:"O Clemente, o Misericordioso.",
    ko:"자비롭고 자애로우신", ja:"慈悲深く慈愛あまねき", es:"El Compasivo, el Misericordioso." },
  { number:4, arabic:"مَالِكِ يَوْمِ الدِّينِ",
    en:"Sovereign of the Day of Recompense.",
    ur:"روز جزا کا مالک",
    hi:"प्रतिफल के दिन का स्वामी।",
    zh:"报应日的主宰。",
    fa:"مالک روز جزا", de:"dem Herrscher am Tag des Gerichts.", fr:"Maître du Jour de la rétribution.",
    it:"Sovrano del Giorno del Giudizio.", pt:"Soberano do Dia do Juízo.",
    ko:"심판의 날의 주권자", ja:"審判の日の主宰者", es:"Soberano del Día del Juicio." },
  { number:5, arabic:"إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    en:"It is You we worship and You we ask for help.",
    ur:"ہم تیری ہی عبادت کرتے ہیں اور تجھ ہی سے مدد مانگتے ہیں",
    hi:"हम केवल तेरी ही इबादत करते हैं और केवल तुझ से ही मदद माँगते हैं।",
    zh:"我们只崇拜你，只求你佑助。",
    fa:"تنها تو را می‌پرستیم و تنها از تو یاری می‌جوییم",
    de:"Dir allein dienen wir, und Dich allein bitten wir um Hilfe.",
    fr:"C'est Toi seul que nous adorons et Toi seul dont nous implorons l'aide.",
    it:"Solo Te adoriamo e solo a Te chiediamo aiuto.", pt:"A Ti somente adoramos.",
    ko:"우리는 오직 당신만을 경배합니다", ja:"われらはあなたのみを崇拝します", es:"Solo a Ti adoramos y solo a Ti pedimos ayuda." },
  { number:6, arabic:"اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
    en:"Guide us to the straight path.",
    ur:"ہمیں سیدھی راہ دکھا",
    hi:"हमें सीधे रास्ते पर चला।",
    zh:"求你引导我们走上正路。",
    fa:"ما را به راه راست هدایت فرما", de:"Führe uns den geraden Weg.",
    fr:"Guide-nous dans le droit chemin.", it:"Guidaci sulla retta via.", pt:"Guia-nos pelo caminho correto.",
    ko:"우리를 바른 길로 인도하소서", ja:"われらを直道に導き給え", es:"Guíanos por el camino recto." },
  { number:7, arabic:"صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
    en:"The path of those upon whom You have bestowed favor, not of those who have earned anger or of those who are astray.",
    ur:"ان لوگوں کی راہ جن پر تو نے انعام فرمایا، نہ ان کی جن پر غضب ہوا اور نہ گمراہوں کی",
    hi:"उन लोगों का मार्ग जिन पर तूने अनुग्रह किया, न उनका जिन पर क्रोध हुआ और न पथभ्रष्टों का।",
    zh:"你所厚赐的人的路，不是受谴怒的人的路，也不是迷误者的路。",
    fa:"راه کسانی که به آنان نعمت دادی، نه گمراهان",
    de:"den Weg derer, denen Du Gunst erwiesen hast, nicht derer, die Zorn auf sich gezogen haben.",
    fr:"Le chemin de ceux que Tu as comblés de faveurs, non pas de ceux qui ont encouru Ta colère.",
    it:"La via di coloro che hai benedetto, non di coloro che hanno meritato l'ira.",
    pt:"O caminho dos que Tu agraciaste, não dos que incorreram em Tua ira.",
    ko:"당신께서 은혜를 베푸신 이들의 길로, 노여움을 받은 이들의 길이 아닌",
    ja:"あなたが恵みを与えた人々の道を、怒りを受けた人々の道でなく",
    es:"El camino de aquellos a quienes has bendecido, no de aquellos que han incurrido en Tu ira." },
];

const WA_NUMBER = "923556906940";
const WEBSITE   = "https://quranlearninginstitute.com/";

// ── Shared Panel Shell ───────────────────────────────────────────
function Panel({ title, onClose, children }) {
  return (
    <>
      <div onClick={onClose} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.65)",zIndex:299,backdropFilter:"blur(4px)" }}/>
      <div style={{
        position:"fixed",bottom:0,left:0,right:0,
        background:"linear-gradient(180deg,#0f1f2e,#0a1520)",
        border:"1px solid rgba(180,100,220,0.3)",
        borderRadius:"22px 22px 0 0",
        padding:"18px 18px 90px",
        zIndex:300,maxHeight:"76vh",overflowY:"auto",
        animation:"slideUp 0.28s cubic-bezier(.22,1,.36,1)",
      }}>
        <style>{"@keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}} @keyframes slideUpFade{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}"}</style>
        <div style={{ width:44,height:5,background:"rgba(160,80,210,0.4)",borderRadius:3,margin:"0 auto 14px" }}/>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
          <h3 style={{ color:"#c97ef5",margin:0,fontSize:17,fontWeight:700 }}>{title}</h3>
          <button onClick={onClose} style={{ background:"rgba(180,80,220,0.18)",border:"none",color:"#c97ef5",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:16 }}>✕</button>
        </div>
        {children}
      </div>
    </>
  );
}

// ── Quran Learning Institute Logo ────────────────────────────────
function QLILogo({ size = 170 }) {
  const s = size;
  return (
    <div style={{
      width:s,height:s,
      background:"linear-gradient(145deg,#0d5c2e,#074020)",
      borderRadius:Math.round(s*0.17),
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      boxShadow:"0 10px 40px rgba(0,120,50,0.5),0 0 80px rgba(245,166,35,0.18)",
      border:"2px solid rgba(245,166,35,0.5)",
      overflow:"hidden",
    }}>
      <svg width={s*0.78} height={s*0.58} viewBox="0 0 130 90" style={{ marginBottom:-2 }}>
        {/* Sun rays */}
        {Array.from({length:13},(_,i)=>{
          const angle=-90+(i-6)*11, rad=angle*Math.PI/180, cx=65,cy=52,r1=28,r2=43;
          return <line key={i} x1={cx+r1*Math.cos(rad)} y1={cy+r1*Math.sin(rad)} x2={cx+r2*Math.cos(rad)} y2={cy+r2*Math.sin(rad)} stroke="#f5a623" strokeWidth={i===6?"3.2":"1.8"} strokeLinecap="round"/>;
        })}
        {/* Orange sun */}
        <path d="M 40 52 A 25 25 0 0 1 90 52" fill="#f5a623"/>
        {/* Book left pages */}
        <path d="M 20 58 Q 40 33 65 41" fill="none" stroke="white" strokeWidth="2.6"/>
        <path d="M 25 58 Q 43 37 65 43" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.4"/>
        <path d="M 30 58 Q 46 40 65 45" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1"/>
        {/* Book right pages */}
        <path d="M 110 58 Q 90 33 65 41" fill="none" stroke="white" strokeWidth="2.6"/>
        <path d="M 105 58 Q 87 37 65 43" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.4"/>
        <path d="M 100 58 Q 84 40 65 45" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1"/>
        {/* Spine */}
        <line x1="65" y1="41" x2="65" y2="62" stroke="white" strokeWidth="3"/>
        {/* Rehal stand */}
        <path d="M 43 62 L 65 79 L 87 62" fill="none" stroke="white" strokeWidth="2.5" strokeLinejoin="round"/>
        <line x1="54" y1="71" x2="76" y2="71" stroke="white" strokeWidth="1.8"/>
        {/* قرآن text */}
        <text x="73" y="70" fill="white" fontSize="19" fontWeight="bold" fontFamily="'Arabic Typesetting','Amiri',serif">آن</text>
        <text x="63" y="53" fill="white" fontSize="15" fontWeight="bold" fontFamily="'Arabic Typesetting','Amiri',serif">قر</text>
      </svg>
      <div style={{ width:"80%",height:1.5,background:"linear-gradient(90deg,transparent,#f5a623,transparent)",margin:"3px 0 4px" }}/>
      <div style={{ color:"white",fontSize:s*0.062,fontWeight:800,letterSpacing:1.6,textAlign:"center" }}>LEARNING INSTITUTE</div>
      <div style={{ width:"80%",height:1.5,background:"linear-gradient(90deg,transparent,#f5a623,transparent)",marginTop:3 }}/>
    </div>
  );
}

// ── WhatsApp SVG icon ────────────────────────────────────────────
function WAIcon({ size=20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

// ── Bookmark SVG icon (ribbon style) ────────────────────────────
function BookmarkIcon({ size=22, filled=false, color="currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24"
      fill={filled ? color : "none"}
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

// ══════════════════════════════════════════════════════════════════
//  ADMIN PANEL — مکمل sidebar navigation کے ساتھ
// ══════════════════════════════════════════════════════════════════

const ADMIN_NAV = [
  { id:"dashboard",    icon:"📊", label:"Dashboard"        },
  { id:"liveusers",    icon:"🟢", label:"Live Users"       },
  { id:"analytics",    icon:"📈", label:"Analytics"        },
  { id:"pages",        icon:"📄", label:"Pages"            },
  { id:"audio",        icon:"🎙", label:"Audio / Reciters" },
  { id:"translation",  icon:"🌐", label:"Translation"      },
  { id:"bookmarks",    icon:"🔖", label:"Bookmarks"        },
  { id:"magnifier",    icon:"🔍", label:"Magnifier Glass"  },
  { id:"resume",       icon:"▶️", label:"Resume"           },
  { id:"qibla",        icon:"🧭", label:"Qibla Direction"  },
  { id:"monetization", icon:"💰", label:"Monetization"     },
  { id:"ads",          icon:"📢", label:"Ads"              },
  { id:"support",      icon:"🤝", label:"Support"          },
  { id:"moreapps",     icon:"📱", label:"More Apps"        },
  { id:"notifications",icon:"🔔", label:"Notifications"    },
  { id:"appcontrol",   icon:"🎛️", label:"App Control"     },
  { id:"appsettings",  icon:"⚙️", label:"App Settings"    },
  { id:"firebase",     icon:"🔥", label:"Firebase Guide"   },
];

function ASw({ on, toggle }) {
  return (
    <div onClick={toggle} style={{ width:44,height:24,borderRadius:12,background:on?"#10b981":"#475569",position:"relative",cursor:"pointer",flexShrink:0,transition:"background .2s" }}>
      <div style={{ position:"absolute",top:3,left:on?"23px":"3px",width:18,height:18,borderRadius:"50%",background:"white",transition:"left .2s" }}/>
    </div>
  );
}

function ACard({ children, style }) {
  return <div style={{ background:"#0d1420",border:"1px solid rgba(255,255,255,0.08)",borderRadius:14,padding:"16px",marginBottom:12,...style }}>{children}</div>;
}

function ATitle({ text }) {
  return <div style={{ color:"#94a3b8",fontSize:11,fontWeight:700,marginBottom:12,textTransform:"uppercase",letterSpacing:.7 }}>{text}</div>;
}

function ARow({ label, sub, on, toggle }) {
  return (
    <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ marginRight:12 }}>
        <div style={{ color:"#f1f5f9",fontSize:13,fontWeight:600 }}>{label}</div>
        {sub && <div style={{ color:"#475569",fontSize:11,marginTop:2 }}>{sub}</div>}
      </div>
      <ASw on={on} toggle={toggle}/>
    </div>
  );
}

function AField({ label, ph, id, defaultValue }) {
  return (
    <div style={{ marginBottom:10 }}>
      {label && <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>{label}</div>}
      <input id={id} placeholder={ph} defaultValue={defaultValue||""}
        style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
    </div>
  );
}

function AStat({ icon, val, label, color }) {
  return (
    <div style={{ background:color+"0d",border:"1px solid "+color+"2a",borderRadius:12,padding:"12px 14px",flex:1,minWidth:80 }}>
      <div style={{ fontSize:18,marginBottom:3 }}>{icon}</div>
      <div style={{ color,fontSize:20,fontWeight:800 }}>{val}</div>
      <div style={{ color:"#475569",fontSize:10,marginTop:2 }}>{label}</div>
    </div>
  );
}

// ── Screen components ─────────────────────────────────────────

function ADashboard({ onNav }) {
  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>📊 Dashboard</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:16 }}>ایپ کا مجموعی جائزہ</div>
      <div style={{ display:"flex",gap:8,marginBottom:14,flexWrap:"wrap" }}>
        <AStat icon="📄" val="549"  label="Total Pages"  color="#3b82f6"/>
        <AStat icon="🎙" val="15"   label="Reciters"     color="#8b5cf6"/>
        <AStat icon="🌐" val="20"   label="Languages"    color="#10b981"/>
        <AStat icon="💰" val="$161" label="Revenue"      color="#f59e0b"/>
      </div>
      <div style={{ display:"flex",gap:8,marginBottom:14,flexWrap:"wrap" }}>
        <AStat icon="🟢" val="8"    label="Live Users"   color="#10b981"/>
        <AStat icon="📖" val="8.4k" label="Page Views"   color="#3b82f6"/>
        <AStat icon="👥" val="1.2k" label="Total Users"  color="#8b5cf6"/>
        <AStat icon="⏱" val="12m"  label="Avg Session"  color="#f59e0b"/>
      </div>
      <ACard>
        <ATitle text="⚡ Quick Navigation"/>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
          {[
            {icon:"📢",label:"Notifications", id:"notifications", c:"#10b981"},
            {icon:"💰",label:"Monetization",  id:"monetization",  c:"#f59e0b"},
            {icon:"📢",label:"Ads Control",   id:"ads",           c:"#3b82f6"},
            {icon:"⚙️",label:"App Settings",  id:"appsettings",   c:"#8b5cf6"},
          ].map(a=>(
            <button key={a.id} onClick={()=>onNav(a.id)} style={{ background:a.c+"0f",border:"1px solid "+a.c+"2a",borderRadius:11,padding:"11px 12px",cursor:"pointer",display:"flex",alignItems:"center",gap:8 }}>
              <span style={{ fontSize:18 }}>{a.icon}</span>
              <span style={{ color:"#f1f5f9",fontSize:12,fontWeight:600 }}>{a.label}</span>
            </button>
          ))}
        </div>
      </ACard>
    </div>
  );
}

function AAnalytics() {
  const days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const dv=[420,380,510,445,620,890,743];
  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>📈 Analytics</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:16 }}>ایپ استعمال کی رپورٹ</div>
      <ACard>
        <ATitle text="📅 This Week — Daily Users"/>
        <div style={{ display:"flex",alignItems:"flex-end",gap:6,height:100 }}>
          {days.map((d,i)=>(
            <div key={d} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4 }}>
              <div style={{ color:"#475569",fontSize:9 }}>{dv[i]}</div>
              <div style={{ width:"100%",background:"linear-gradient(180deg,#3b82f6,#8b5cf6)",borderRadius:"4px 4px 0 0",height:Math.round((dv[i]/890)*90)+"px",minHeight:4 }}/>
              <div style={{ color:"#475569",fontSize:9 }}>{d}</div>
            </div>
          ))}
        </div>
      </ACard>
      <ACard>
        <ATitle text="📖 Most Read Surahs"/>
        {[["Al-Fatihah",2341,"#f59e0b"],["Al-Kahf",1876,"#3b82f6"],["Al-Baqarah",1654,"#10b981"],["Yasin",1432,"#8b5cf6"],["Ar-Rahman",1287,"#06b6d4"]].map(s=>(
          <div key={s[0]} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ flex:1 }}>
              <div style={{ color:"#f1f5f9",fontSize:12,marginBottom:3 }}>{s[0]}</div>
              <div style={{ display:"flex",gap:6,alignItems:"center" }}>
                <div style={{ flex:1,height:5,background:s[2]+"22",borderRadius:3,overflow:"hidden" }}>
                  <div style={{ width:Math.round((s[1]/2341)*100)+"%",height:"100%",background:s[2],borderRadius:3 }}/>
                </div>
                <span style={{ color:"#475569",fontSize:10 }}>{s[1]}</span>
              </div>
            </div>
          </div>
        ))}
      </ACard>
    </div>
  );
}

function APages() {
  const [tab, setTab] = useState("manage");
  const [pageNum, setPageNum] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [replaceNum, setReplaceNum] = useState("");
  const [replaceUrl, setReplaceUrl] = useState("");
  const [msg, setMsg] = useState(null);

  const pages = [
    {n:1, status:"added", url:"pages/page1.png"},
    {n:2, status:"added", url:"pages/page2.png"},
    {n:3, status:"added", url:"pages/page3.png"},
    {n:4, status:"pending"},{n:5, status:"pending"},{n:6, status:"pending"},
  ];

  const showMsg = (text, ok=true) => { setMsg({text,ok}); setTimeout(()=>setMsg(null),2500); };

  const tabStyle = active => ({
    flex:1, padding:"8px", border:"none",
    borderBottom: active?"2px solid #10b981":"2px solid transparent",
    background:"transparent", color:active?"#10b981":"#94a3b8",
    fontSize:12, fontWeight:active?700:400, cursor:"pointer",
  });

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>📄 Pages Manager</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:12 }}>Quran pages add, replace and manage</div>

      <div style={{ display:"flex",gap:8,marginBottom:14 }}>
        <AStat icon="📄" val="549" label="Total"   color="#3b82f6"/>
        <AStat icon="✅" val="3"   label="Added"   color="#10b981"/>
        <AStat icon="⏳" val="546" label="Pending" color="#f59e0b"/>
      </div>

      {/* Tabs */}
      <div style={{ display:"flex",background:"#0d1420",borderRadius:10,overflow:"hidden",border:"1px solid rgba(255,255,255,0.07)",marginBottom:14 }}>
        {[{id:"manage",l:"📋 Manage"},{id:"add",l:"➕ Add Page"},{id:"replace",l:"🔄 Replace"},{id:"guide",l:"💡 Guide"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(tab===t.id)}>{t.l}</button>
        ))}
      </div>

      {/* MANAGE TAB */}
      {tab==="manage" && (
        <ACard>
          <ATitle text="📋 Current Pages"/>
          {pages.map(p=>(
            <div key={p.n} style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"9px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                <div style={{ width:32,height:32,borderRadius:8,background:p.status==="added"?"rgba(16,185,129,0.15)":"rgba(245,158,11,0.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,color:p.status==="added"?"#10b981":"#f59e0b" }}>{p.n}</div>
                <div>
                  <div style={{ color:"#f1f5f9",fontSize:12,fontWeight:600 }}>Page {p.n}</div>
                  <div style={{ color:"#475569",fontSize:10 }}>{p.status==="added"?p.url:"Not uploaded yet"}</div>
                </div>
              </div>
              <span style={{ background:p.status==="added"?"rgba(16,185,129,0.15)":"rgba(245,158,11,0.1)",color:p.status==="added"?"#10b981":"#f59e0b",border:"1px solid "+(p.status==="added"?"rgba(16,185,129,0.3)":"rgba(245,158,11,0.3)"),borderRadius:20,padding:"2px 9px",fontSize:10,fontWeight:700 }}>
                {p.status==="added"?"✅ Added":"⏳ Pending"}
              </span>
            </div>
          ))}
          <div style={{ color:"#475569",fontSize:11,marginTop:10,textAlign:"center" }}>Showing first 6 of 549 pages</div>
        </ACard>
      )}

      {/* ADD TAB */}
      {tab==="add" && (
        <ACard>
          <ATitle text="➕ Add New Page"/>
          <div style={{ marginBottom:12 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Page Number (1-549)</div>
            <input type="number" value={pageNum} onChange={e=>setPageNum(e.target.value)} placeholder="e.g. 4" min="1" max="549"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Image URL or Firebase Storage Path</div>
            <input value={pageUrl} onChange={e=>setPageUrl(e.target.value)} placeholder="pages/page4.png OR https://firebasestorage..."
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{ if(!pageNum||!pageUrl){showMsg("❌ Page number and URL required",false);return;} showMsg(`✅ Page ${pageNum} added! In-app: update QURAN_PAGES[${pageNum}] in code`); setPageNum(""); setPageUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            ➕ Add Page
          </button>
          <div style={{ color:"#475569",fontSize:11,marginTop:10,lineHeight:1.6 }}>
            After adding: update <span style={{ color:"#10b981",fontFamily:"monospace" }}>QURAN_PAGES</span> object in quran-app-v2.jsx with the new page URL.
          </div>
        </ACard>
      )}

      {/* REPLACE TAB */}
      {tab==="replace" && (
        <ACard>
          <ATitle text="🔄 Replace Existing Page"/>
          <div style={{ marginBottom:12 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Page Number to Replace</div>
            <input type="number" value={replaceNum} onChange={e=>setReplaceNum(e.target.value)} placeholder="e.g. 2" min="1" max="549"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>New Image URL</div>
            <input value={replaceUrl} onChange={e=>setReplaceUrl(e.target.value)} placeholder="New image path or URL"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{ if(!replaceNum||!replaceUrl){showMsg("❌ Both fields required",false);return;} showMsg(`✅ Page ${replaceNum} replaced! Update QURAN_PAGES[${replaceNum}] in code`); setReplaceNum(""); setReplaceUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#f59e0b,#d97706)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            🔄 Replace Page
          </button>
        </ACard>
      )}

      {/* GUIDE TAB */}
      {tab==="guide" && (
        <ACard>
          <ATitle text="💡 How to Add Pages"/>
          {[
            {n:1, t:"Name your files",        d:"page1.png, page2.png ... page549.png"},
            {n:2, t:"Upload to public/pages/", d:"Put files in your project public/pages/ folder"},
            {n:3, t:"Or use Firebase Storage", d:"Upload to Firebase Storage under pages/ folder"},
            {n:4, t:"Update QURAN_PAGES",      d:"In quran-app-v2.jsx find QURAN_PAGES object and add the URL"},
            {n:5, t:"Image size",             d:"1080 x 1920 px recommended for mobile"},
            {n:6, t:"Format",                 d:"WebP (smaller) or PNG (better quality)"},
          ].map(s=>(
            <div key={s.n} style={{ display:"flex",gap:10,padding:"9px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ width:22,height:22,borderRadius:6,background:"rgba(16,185,129,0.15)",display:"flex",alignItems:"center",justifyContent:"center",color:"#10b981",fontSize:11,fontWeight:800,flexShrink:0 }}>{s.n}</div>
              <div>
                <div style={{ color:"#f1f5f9",fontSize:12,fontWeight:600 }}>{s.t}</div>
                <div style={{ color:"#475569",fontSize:11,marginTop:2 }}>{s.d}</div>
              </div>
            </div>
          ))}
        </ACard>
      )}
    </div>
  );
}

function AAudio() {
  const [tab, setTab] = useState("manage");
  const [newName, setNewName] = useState("");
  const [newStyle, setNewStyle] = useState("Murattal");
  const [newUrl, setNewUrl] = useState("");
  const [repId, setRepId] = useState("");
  const [repUrl, setRepUrl] = useState("");
  const [msg, setMsg] = useState(null);
  const [list,setList] = useState([
    {id:0,name:"Hafiz Abdul Moman",       style:"Tajweed",  on:true,  url:""},
    {id:1,name:"Abdul Basit Abdus Samad", style:"Mujawwad", on:true,  url:""},
    {id:2,name:"Mishary Al-Afasy",        style:"Murattal", on:true,  url:""},
    {id:3,name:"Mahmoud Al-Hussary",      style:"Murattal", on:true,  url:""},
    {id:4,name:"Mohamed Al-Minshawi",     style:"Mujawwad", on:true,  url:""},
    {id:5,name:"Saad Al-Ghamdi",         style:"Murattal", on:true,  url:""},
    {id:6,name:"Yasser Al-Dosari",       style:"Murattal", on:true,  url:""},
    {id:7,name:"Hani Ar-Rifai",          style:"Murattal", on:true,  url:""},
    {id:8,name:"Maher Al-Muaiqly",       style:"Murattal", on:false, url:""},
    {id:9,name:"Abdul Rahman Al-Sudais", style:"Murattal", on:false, url:""},
    {id:10,name:"Saud Al-Shuraim",       style:"Murattal", on:false, url:""},
    {id:11,name:"Ali Al-Huthaify",       style:"Murattal", on:false, url:""},
  ]);
  const [saved,setSaved]=useState(false);
  const avail=list.filter(r=>r.on).length;
  const showMsg=(text,ok=true)=>{setMsg({text,ok});setTimeout(()=>setMsg(null),2500);};

  const tabStyle = active => ({
    flex:1, padding:"8px", border:"none",
    borderBottom: active?"2px solid #8b5cf6":"2px solid transparent",
    background:"transparent", color:active?"#8b5cf6":"#94a3b8",
    fontSize:11, fontWeight:active?700:400, cursor:"pointer",
  });

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🎙 Audio / Reciters</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:12 }}>Reciter audio — ayah by ayah, RTL</div>
      <div style={{ display:"flex",gap:8,marginBottom:14 }}>
        <AStat icon="✅" val={avail}           label="Available"   color="#10b981"/>
        <AStat icon="🕐" val={list.length-avail} label="Coming Soon" color="#f59e0b"/>
        <AStat icon="🎙" val={list.length}      label="Total"       color="#8b5cf6"/>
      </div>

      <div style={{ display:"flex",background:"#0d1420",borderRadius:10,overflow:"hidden",border:"1px solid rgba(255,255,255,0.07)",marginBottom:14 }}>
        {[{id:"manage",l:"📋 Manage"},{id:"add",l:"➕ Add"},{id:"replace",l:"🔄 Replace"},{id:"guide",l:"💡 Guide"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(tab===t.id)}>{t.l}</button>
        ))}
      </div>

      {tab==="manage" && (
        <div>
          <div style={{ display:"flex",flexDirection:"column",gap:7,marginBottom:14 }}>
            {list.map(r=>(
              <div key={r.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 13px",background:"#0d1420",border:"1px solid "+(r.on?"rgba(139,92,246,0.4)":"rgba(255,255,255,0.07)"),borderRadius:11 }}>
                <div style={{ width:32,height:32,borderRadius:9,background:r.on?"rgba(139,92,246,0.15)":"rgba(255,255,255,0.04)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:15 }}>🎙</div>
                <div style={{ flex:1,minWidth:0 }}>
                  <div style={{ color:"#f1f5f9",fontSize:12,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>{r.name}</div>
                  <div style={{ color:"#475569",fontSize:10 }}>{r.style}{r.url?" • Audio Added":""}</div>
                </div>
                <span style={{ background:r.on?"rgba(139,92,246,0.15)":"rgba(255,255,255,0.04)",color:r.on?"#8b5cf6":"#475569",border:"1px solid "+(r.on?"rgba(139,92,246,0.3)":"rgba(255,255,255,0.08)"),borderRadius:20,padding:"2px 8px",fontSize:10,fontWeight:700,flexShrink:0 }}>{r.on?"Live":"Soon"}</span>
                <ASw on={r.on} toggle={()=>setList(p=>p.map(x=>x.id===r.id?{...x,on:!x.on}:x))}/>
              </div>
            ))}
          </div>
          {saved?<div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Saved!</div>
                :<button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500);}} style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#8b5cf6,#6d28d9)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>💾 Save Changes</button>}
        </div>
      )}

      {tab==="add" && (
        <ACard>
          <ATitle text="➕ Add New Reciter"/>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Reciter Name</div>
            <input value={newName} onChange={e=>setNewName(e.target.value)} placeholder="e.g. Abdullah Al-Matrood"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Style</div>
            <select value={newStyle} onChange={e=>setNewStyle(e.target.value)}
              style={{ width:"100%",padding:"9px 12px",background:"#0d1420",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}>
              {["Murattal","Mujawwad","Tajweed","Tarteel"].map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Audio Base URL (Firebase Storage)</div>
            <input value={newUrl} onChange={e=>setNewUrl(e.target.value)} placeholder="https://firebasestorage.../reciters/name/"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{if(!newName){showMsg("❌ Name required",false);return;} setList(p=>[...p,{id:p.length,name:newName,style:newStyle,on:false,url:newUrl}]); showMsg("✅ Reciter added as Coming Soon"); setNewName(""); setNewUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#8b5cf6,#6d28d9)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            ➕ Add Reciter
          </button>
          <div style={{ color:"#475569",fontSize:11,marginTop:10,lineHeight:1.6 }}>
            Audio format: <span style={{ color:"#8b5cf6",fontFamily:"monospace" }}>001.mp3, 002.mp3 ...</span> (one file per ayah)
          </div>
        </ACard>
      )}

      {tab==="replace" && (
        <ACard>
          <ATitle text="🔄 Replace Audio Files"/>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Select Reciter</div>
            <select value={repId} onChange={e=>setRepId(e.target.value)}
              style={{ width:"100%",padding:"9px 12px",background:"#0d1420",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}>
              <option value="">-- Select Reciter --</option>
              {list.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>New Audio Base URL</div>
            <input value={repUrl} onChange={e=>setRepUrl(e.target.value)} placeholder="New Firebase Storage URL"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{ if(!repId||!repUrl){showMsg("❌ Both fields required",false);return;} setList(p=>p.map(x=>x.id===Number(repId)?{...x,url:repUrl,on:true}:x)); showMsg("✅ Audio URL updated and set to Live!"); setRepId(""); setRepUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#f59e0b,#d97706)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            🔄 Replace Audio
          </button>
        </ACard>
      )}

      {tab==="guide" && (
        <ACard>
          <ATitle text="💡 Audio Structure Guide"/>
          <div style={{ background:"rgba(0,0,0,0.3)",borderRadius:8,padding:"12px",fontFamily:"monospace",fontSize:11,color:"#8b5cf6",lineHeight:1.9,marginBottom:12 }}>
            <div>{"📁 Firebase Storage/"}</div>
            <div>{"  📁 audio/"}</div>
            <div>{"    📁 hafiz-abdul-moman/"}</div>
            <div style={{ color:"#10b981" }}>{"      🎵 001001.mp3 (Surah 1, Ayah 1)"}</div>
            <div style={{ color:"#10b981" }}>{"      🎵 001002.mp3 (Surah 1, Ayah 2)"}</div>
            <div style={{ color:"#475569" }}>{"      🎵 002001.mp3 (Surah 2, Ayah 1)"}</div>
            <div style={{ color:"#475569" }}>{"      🎵 ... (6236 files total)"}</div>
          </div>
          <div style={{ color:"#475569",fontSize:11,lineHeight:1.7 }}>
            File naming: <span style={{ color:"#8b5cf6" }}>SSSAAA.mp3</span> where SSS=surah number (3 digits) and AAA=ayah number (3 digits)
          </div>
        </ACard>
      )}
    </div>
  );
}

function ATranslation() {
  const [tab, setTab] = useState("manage");
  const [newLang, setNewLang] = useState("");
  const [newNative, setNewNative] = useState("");
  const [newFlag, setNewFlag] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [repLang, setRepLang] = useState("");
  const [repUrl, setRepUrl] = useState("");
  const [msg, setMsg] = useState(null);
  const [list, setList] = useState([
    {id:"en",label:"English",   native:"English",   flag:"🇬🇧",on:true,  url:""},
    {id:"ur",label:"Urdu",      native:"اردو",       flag:"🇵🇰",on:true,  url:""},
    {id:"hi",label:"Hindi",     native:"हिन्दी",    flag:"🇮🇳",on:true,  url:""},
    {id:"zh",label:"Chinese",   native:"中文",        flag:"🇨🇳",on:true,  url:""},
    {id:"fa",label:"Persian",   native:"فارسی",      flag:"🇮🇷",on:true,  url:""},
    {id:"de",label:"German",    native:"Deutsch",   flag:"🇩🇪",on:true,  url:""},
    {id:"fr",label:"French",    native:"Français",  flag:"🇫🇷",on:true,  url:""},
    {id:"ar",label:"Arabic",    native:"العربية",   flag:"🇸🇦",on:false, url:""},
    {id:"tr",label:"Turkish",   native:"Türkçe",    flag:"🇹🇷",on:false, url:""},
    {id:"ms",label:"Malay",     native:"Melayu",    flag:"🇲🇾",on:false, url:""},
    {id:"bn",label:"Bengali",   native:"বাংলা",      flag:"🇧🇩",on:false, url:""},
    {id:"ru",label:"Russian",   native:"Русский",   flag:"🇷🇺",on:false, url:""},
  ]);
  const [saved, setSaved] = useState(false);
  const avail = list.filter(l=>l.on).length;
  const showMsg = (text,ok=true) => { setMsg({text,ok}); setTimeout(()=>setMsg(null),2500); };

  const tabStyle = active => ({
    flex:1, padding:"8px", border:"none",
    borderBottom: active?"2px solid #10b981":"2px solid transparent",
    background:"transparent", color:active?"#10b981":"#94a3b8",
    fontSize:11, fontWeight:active?700:400, cursor:"pointer",
  });

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🌐 Translation</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:12 }}>Ayah by ayah translation — RTL right to left</div>

      <div style={{ display:"flex",gap:8,marginBottom:14 }}>
        <AStat icon="✅" val={avail}            label="Available"   color="#10b981"/>
        <AStat icon="🕐" val={list.length-avail} label="Coming Soon" color="#f59e0b"/>
        <AStat icon="🌍" val={list.length}       label="Total"       color="#3b82f6"/>
      </div>

      {/* Info box — ayah by ayah RTL */}
      <div style={{ background:"rgba(59,130,246,0.08)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:10,padding:"10px 14px",marginBottom:14 }}>
        <div style={{ color:"#3b82f6",fontWeight:700,fontSize:12,marginBottom:4 }}>📖 Translation System</div>
        <div style={{ color:"#475569",fontSize:11,lineHeight:1.7 }}>
          Translation is <strong style={{ color:"#f1f5f9" }}>ayah by ayah</strong>, not page by page.<br/>
          Navigation: <strong style={{ color:"#f1f5f9" }}>Right → Left</strong> (next ayah).<br/>
          Format: <span style={{ color:"#3b82f6",fontFamily:"monospace" }}>surah_ayah.json</span> per language.
        </div>
      </div>

      <div style={{ display:"flex",background:"#0d1420",borderRadius:10,overflow:"hidden",border:"1px solid rgba(255,255,255,0.07)",marginBottom:14 }}>
        {[{id:"manage",l:"📋 Manage"},{id:"add",l:"➕ Add"},{id:"replace",l:"🔄 Replace"},{id:"guide",l:"💡 Guide"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(tab===t.id)}>{t.l}</button>
        ))}
      </div>

      {/* MANAGE */}
      {tab==="manage" && (
        <div>
          <div style={{ display:"flex",flexDirection:"column",gap:6,marginBottom:14 }}>
            {list.map(l=>(
              <div key={l.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 13px",background:"#0d1420",border:"1px solid "+(l.on?"rgba(16,185,129,0.35)":"rgba(255,255,255,0.07)"),borderRadius:10 }}>
                <span style={{ fontSize:20 }}>{l.flag}</span>
                <div style={{ flex:1 }}>
                  <div style={{ color:"#f1f5f9",fontSize:13,fontWeight:600 }}>{l.label}</div>
                  <div style={{ color:"#475569",fontSize:10 }}>{l.native}{l.url?" • Translation Added":""}</div>
                </div>
                <span style={{ background:l.on?"rgba(16,185,129,0.15)":"rgba(255,255,255,0.04)",color:l.on?"#10b981":"#475569",border:"1px solid "+(l.on?"rgba(16,185,129,0.3)":"rgba(255,255,255,0.08)"),borderRadius:20,padding:"2px 8px",fontSize:10,fontWeight:700 }}>{l.on?"Live":"Soon"}</span>
                <ASw on={l.on} toggle={()=>setList(p=>p.map(x=>x.id===l.id?{...x,on:!x.on}:x))}/>
              </div>
            ))}
          </div>
          {saved?<div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Saved!</div>
                :<button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500);}} style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>💾 Save Changes</button>}
        </div>
      )}

      {/* ADD */}
      {tab==="add" && (
        <ACard>
          <ATitle text="➕ Add New Language"/>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10 }}>
            <div>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Language Name</div>
              <input value={newLang} onChange={e=>setNewLang(e.target.value)} placeholder="e.g. Turkish"
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 10px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:12,outline:"none" }}/>
            </div>
            <div>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Native Name</div>
              <input value={newNative} onChange={e=>setNewNative(e.target.value)} placeholder="e.g. Türkçe"
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 10px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:12,outline:"none" }}/>
            </div>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10 }}>
            <div>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Flag Emoji</div>
              <input value={newFlag} onChange={e=>setNewFlag(e.target.value)} placeholder="🇹🇷"
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 10px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:18,outline:"none",textAlign:"center" }}/>
            </div>
            <div>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Lang Code</div>
              <input placeholder="e.g. tr"
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 10px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:12,outline:"none" }}/>
            </div>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Translation JSON Base URL</div>
            <input value={newUrl} onChange={e=>setNewUrl(e.target.value)} placeholder="https://firebasestorage.../translations/tr/"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:12,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{ if(!newLang||!newFlag){showMsg("❌ Name and flag required",false);return;} setList(p=>[...p,{id:newLang.toLowerCase(),label:newLang,native:newNative,flag:newFlag,on:false,url:newUrl}]); showMsg("✅ Language added as Coming Soon"); setNewLang(""); setNewNative(""); setNewFlag(""); setNewUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            ➕ Add Language
          </button>
        </ACard>
      )}

      {/* REPLACE */}
      {tab==="replace" && (
        <ACard>
          <ATitle text="🔄 Replace Translation Data"/>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Select Language</div>
            <select value={repLang} onChange={e=>setRepLang(e.target.value)}
              style={{ width:"100%",padding:"9px 12px",background:"#0d1420",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}>
              <option value="">-- Select Language --</option>
              {list.map(l=><option key={l.id} value={l.id}>{l.flag} {l.label}</option>)}
            </select>
          </div>
          <div style={{ marginBottom:14 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>New Translation URL</div>
            <input value={repUrl} onChange={e=>setRepUrl(e.target.value)} placeholder="New Firebase Storage URL"
              style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          {msg && <div style={{ background:msg.ok?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",border:"1px solid "+(msg.ok?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),borderRadius:8,padding:"10px",color:msg.ok?"#10b981":"#ef4444",fontSize:12,marginBottom:10 }}>{msg.text}</div>}
          <button onClick={()=>{ if(!repLang||!repUrl){showMsg("❌ Both fields required",false);return;} setList(p=>p.map(x=>x.id===repLang?{...x,url:repUrl,on:true}:x)); showMsg("✅ Translation URL updated and set to Live!"); setRepLang(""); setRepUrl(""); }}
            style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#f59e0b,#d97706)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            🔄 Replace Translation
          </button>
        </ACard>
      )}

      {/* GUIDE */}
      {tab==="guide" && (
        <ACard>
          <ATitle text="💡 Translation Structure"/>
          <div style={{ background:"rgba(0,0,0,0.3)",borderRadius:8,padding:"12px",fontFamily:"monospace",fontSize:11,color:"#10b981",lineHeight:1.9,marginBottom:12 }}>
            <div>{"📁 Firebase Storage/"}</div>
            <div>{"  📁 translations/"}</div>
            <div>{"    📁 en/ (English)"}</div>
            <div style={{ color:"#3b82f6" }}>{"      📄 1.json  (Al-Fatihah)"}</div>
            <div style={{ color:"#3b82f6" }}>{"      📄 2.json  (Al-Baqarah)"}</div>
            <div style={{ color:"#475569" }}>{"      📄 ... 114.json"}</div>
            <div>{"    📁 ur/ (Urdu)"}</div>
            <div style={{ color:"#475569" }}>{"      📄 1.json ... 114.json"}</div>
          </div>
          <div style={{ color:"#f1f5f9",fontSize:12,fontWeight:700,marginBottom:6 }}>JSON Format (per surah):</div>
          <div style={{ background:"rgba(0,0,0,0.3)",borderRadius:8,padding:"12px",fontFamily:"monospace",fontSize:11,color:"#f59e0b",lineHeight:1.7 }}>
            {"{\n  \"1\": \"In the name of Allah...\",\n  \"2\": \"Praise be to Allah...\",\n  \"3\": \"The Most Gracious...\"\n}"}
          </div>
          <div style={{ color:"#475569",fontSize:11,marginTop:10,lineHeight:1.7 }}>
            RTL navigation: Swipe <strong style={{ color:"#f1f5f9" }}>right → left</strong> for next ayah.<br/>
            Each ayah highlighted in pink on page image.
          </div>
        </ACard>
      )}
    </div>
  );
}
function AFeatureScreen({ icon, title, sub, rows }) {
  const initState = {};
  rows.forEach(r=>{ initState[r.key]=r.def; });
  const [vals,setVals]=useState(initState);
  const [saved,setSaved]=useState(false);
  return(
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>{icon} {title}</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:16 }}>{sub}</div>
      <ACard>
        {rows.map(r=>(
          <ARow key={r.key} label={r.label} sub={r.sub} on={vals[r.key]} toggle={()=>setVals(p=>({...p,[r.key]:!p[r.key]}))}/>
        ))}
      </ACard>
      {saved?<div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Saved!</div>
            :<button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500);}} style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>💾 Save Changes</button>}
    </div>
  );
}

function AMonetization() {
  const [saved,setSaved]=useState(false);
  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>💰 Monetization</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:16 }}>Revenue and subscription manage</div>
      <div style={{ display:"flex",gap:8,marginBottom:14,flexWrap:"wrap" }}>
        <AStat icon="💵" val="$161" label="This Month"  color="#f59e0b"/>
        <AStat icon="👥" val="5"    label="Supporters"  color="#10b981"/>
        <AStat icon="❌" val="1"    label="Cancelled"   color="#ef4444"/>
      </div>
      <ACard>
        <ATitle text="💰 Pricing"/>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12 }}>
          {[{label:"Monthly $1",id:"p-m1"},{label:"Monthly $5",id:"p-m5"},{label:"Yearly $10",id:"p-y1"},{label:"Yearly $48",id:"p-y2"}].map(f=>(
            <div key={f.id}>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:4 }}>{f.label}</div>
              <input id={f.id} placeholder={f.label} style={{ width:"100%",boxSizing:"border-box",padding:"8px 10px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:12,outline:"none" }}/>
            </div>
          ))}
        </div>
      </ACard>
      <ACard>
        <ATitle text="📋 Recent Supporters"/>
        {[{name:"Ahmad K.",amt:"$10",cycle:"Monthly",date:"Jul 15"},{name:"Fatima A.",amt:"$48",cycle:"Yearly",date:"Jul 10"},{name:"Sarah M.",amt:"$100",cycle:"Monthly",date:"Jun 30"}].map(s=>(
          <div key={s.name} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
            <div>
              <div style={{ color:"#f1f5f9",fontSize:13,fontWeight:600 }}>{s.name}</div>
              <div style={{ color:"#475569",fontSize:11 }}>{s.cycle} • {s.date}</div>
            </div>
            <span style={{ color:"#f59e0b",fontWeight:700,fontSize:13 }}>{s.amt}</span>
          </div>
        ))}
      </ACard>
      {saved?<div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Saved!</div>
            :<button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500);}} style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>💾 Save Settings</button>}
    </div>
  );
}

function ANotifications() {
  const [title,    setTitle]    = useState("");
  const [body,     setBody]     = useState("");
  const [type,     setType]     = useState("all");
  const [notifType,setNotifType]= useState("general");
  const [selLangs, setSelLangs] = useState([]);
  const [selCountries,setSelCountries] = useState([]);
  const [sent,     setSent]     = useState(false);
  const [tab,      setTab]      = useState("compose"); // compose | target | history

  const langs = [
    {id:"ur",label:"Urdu",    flag:"🇵🇰"}, {id:"en",label:"English", flag:"🇬🇧"},
    {id:"hi",label:"Hindi",   flag:"🇮🇳"}, {id:"ar",label:"Arabic",  flag:"🇸🇦"},
    {id:"fa",label:"Persian", flag:"🇮🇷"}, {id:"zh",label:"Chinese", flag:"🇨🇳"},
    {id:"de",label:"German",  flag:"🇩🇪"}, {id:"fr",label:"French",  flag:"🇫🇷"},
    {id:"tr",label:"Turkish", flag:"🇹🇷"}, {id:"ms",label:"Malay",   flag:"🇲🇾"},
    {id:"id",label:"Indonesian",flag:"🇮🇩"},{id:"bn",label:"Bengali", flag:"🇧🇩"},
    {id:"ru",label:"Russian", flag:"🇷🇺"}, {id:"sw",label:"Swahili", flag:"🇰🇪"},
  ];

  const countries = [
    {id:"PK",label:"Pakistan",     flag:"🇵🇰"}, {id:"IN",label:"India",        flag:"🇮🇳"},
    {id:"SA",label:"Saudi Arabia",  flag:"🇸🇦"}, {id:"BD",label:"Bangladesh",   flag:"🇧🇩"},
    {id:"GB",label:"UK",            flag:"🇬🇧"}, {id:"US",label:"USA",          flag:"🇺🇸"},
    {id:"MY",label:"Malaysia",      flag:"🇲🇾"}, {id:"ID",label:"Indonesia",    flag:"🇮🇩"},
    {id:"TR",label:"Turkey",        flag:"🇹🇷"}, {id:"EG",label:"Egypt",        flag:"🇪🇬"},
    {id:"NG",label:"Nigeria",       flag:"🇳🇬"}, {id:"IR",label:"Iran",         flag:"🇮🇷"},
    {id:"AE",label:"UAE",           flag:"🇦🇪"}, {id:"DE",label:"Germany",      flag:"🇩🇪"},
    {id:"FR",label:"France",        flag:"🇫🇷"}, {id:"CA",label:"Canada",       flag:"🇨🇦"},
  ];

  const notifTypes = [
    {id:"general", label:"📢 General",   c:"#3b82f6"},
    {id:"reminder",label:"🕐 Reminder",  c:"#10b981"},
    {id:"new",     label:"✨ Feature",   c:"#8b5cf6"},
    {id:"update",  label:"🔄 Update",    c:"#f59e0b"},
    {id:"urgent",  label:"🚨 Urgent",    c:"#ef4444"},
  ];

  const toggleLang = id => setSelLangs(p => p.includes(id) ? p.filter(x=>x!==id) : [...p,id]);
  const toggleCountry = id => setSelCountries(p => p.includes(id) ? p.filter(x=>x!==id) : [...p,id]);

  const getAudienceLabel = () => {
    if (type === "all") return "All Users";
    if (type === "lang") return selLangs.length ? selLangs.length+" Languages" : "Select Languages";
    if (type === "country") return selCountries.length ? selCountries.length+" Countries" : "Select Countries";
    return "";
  };

  const send = async () => {
    if (!title || !body) return;
    const notifData = {
      title, body,
      type: notifType,
      target: type,
      targetLangs: selLangs,
      targetCountries: selCountries,
      sentAt: new Date().toISOString(),
    };
    // Save to Firebase
    await fbAdd("notifications", notifData);
    setSent(true);
    setTitle(""); setBody(""); setSelLangs([]); setSelCountries([]);
    setTimeout(()=>setSent(false), 3000);
  };

  const tabStyle = active => ({
    flex:1, padding:"8px", background:active?"rgba(16,185,129,0.15)":"transparent",
    border:"none", borderBottom:active?"2px solid #10b981":"2px solid transparent",
    color:active?"#10b981":"#94a3b8", fontSize:12, fontWeight:active?700:400,
    cursor:"pointer", transition:"all .2s",
  });

  const chipStyle = (active, color) => ({
    display:"inline-flex", alignItems:"center", gap:4,
    padding:"5px 10px", borderRadius:20, cursor:"pointer",
    background: active ? (color||"#10b981")+"22" : "rgba(255,255,255,0.04)",
    border: "1px solid " + (active ? (color||"#10b981")+"66" : "rgba(255,255,255,0.08)"),
    color: active ? (color||"#10b981") : "#94a3b8",
    fontSize:11, fontWeight:active?600:400, margin:"3px",
  });

  const history = [
    {t:"New Reciter Added!",   b:"Hafiz Abdul Moman now available",  d:"Jul 15", n:1247, target:"All",        type:"new"},
    {t:"Quran Reminder",       b:"Time for your daily Quran reading", d:"Jul 10", n:1180, target:"All",        type:"reminder"},
    {t:"اردو ترجمہ آ گیا",     b:"اب قرآن کا اردو ترجمہ دستیاب ہے",   d:"Jul 5",  n:423,  target:"🇵🇰 Pakistan", type:"new"},
    {t:"App Update v1.1",      b:"New features and bug fixes",        d:"Jun 28", n:1050, target:"All",        type:"update"},
  ];

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🔔 Notifications</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:14 }}>users کو push notifications بھیجیں — ہر زبان و ملک کے لیے الگ</div>

      {/* Tabs */}
      <div style={{ display:"flex",marginBottom:14,background:"#0d1420",borderRadius:10,overflow:"hidden",border:"1px solid rgba(255,255,255,0.08)" }}>
        {[{id:"compose",label:"✍️ Compose"},{id:"target",label:"🎯 Target"},{id:"history",label:"📋 History"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(tab===t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ── COMPOSE TAB ── */}
      {tab==="compose" && (
        <div>
          <ACard>
            <ATitle text="📝 Notification Type"/>
            <div style={{ display:"flex",flexWrap:"wrap",gap:0,marginBottom:14 }}>
              {notifTypes.map(t=>(
                <button key={t.id} onClick={()=>setNotifType(t.id)} style={chipStyle(notifType===t.id,t.c)}>{t.label}</button>
              ))}
            </div>

            <div style={{ marginBottom:10 }}>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Title</div>
              <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثلاً: نئی آڈیو آ گئی 🎙"
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
            </div>
            <div style={{ marginBottom:14 }}>
              <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Message</div>
              <textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="یوزرز کو کیا بتانا ہے..." rows={3}
                style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none",resize:"vertical",fontFamily:"inherit" }}/>
            </div>

            {/* Audience Summary */}
            <div style={{ background:"rgba(16,185,129,0.06)",border:"1px solid rgba(16,185,129,0.2)",borderRadius:8,padding:"10px 12px",marginBottom:12,display:"flex",alignItems:"center",justifyContent:"space-between" }}>
              <div style={{ color:"#94a3b8",fontSize:11 }}>Audience:</div>
              <div style={{ color:"#10b981",fontSize:12,fontWeight:600 }}>{getAudienceLabel()}</div>
              <button onClick={()=>setTab("target")} style={{ background:"none",border:"1px solid rgba(16,185,129,0.3)",borderRadius:6,padding:"3px 8px",color:"#10b981",fontSize:10,cursor:"pointer" }}>Change</button>
            </div>

            {sent
              ? <div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"12px",color:"#10b981",fontWeight:700,textAlign:"center" }}>✅ Notification بھیج دی گئی!</div>
              : <button onClick={send} style={{ width:"100%",padding:"11px",borderRadius:10,background:!title||!body?"#475569":"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
                  {"📤 Send to " + getAudienceLabel()}
                </button>
            }
          </ACard>
        </div>
      )}

      {/* ── TARGET TAB ── */}
      {tab==="target" && (
        <div>
          <ACard>
            <ATitle text="🎯 Who to Send?"/>
            <div style={{ display:"flex",gap:8,marginBottom:16 }}>
              {[{id:"all",label:"🌍 All Users"},{id:"lang",label:"🌐 By Language"},{id:"country",label:"🗺️ By Country"}].map(t=>(
                <button key={t.id} onClick={()=>setType(t.id)} style={{ flex:1,padding:"9px 6px",borderRadius:9,border:"1px solid "+(type===t.id?"#10b981":"rgba(255,255,255,0.08)"),background:type===t.id?"rgba(16,185,129,0.12)":"transparent",color:type===t.id?"#10b981":"#94a3b8",fontSize:11,fontWeight:type===t.id?700:400,cursor:"pointer" }}>
                  {t.label}
                </button>
              ))}
            </div>

            {type==="lang" && (
              <div>
                <div style={{ color:"#94a3b8",fontSize:11,marginBottom:8 }}>
                  {"زبان منتخب کریں (" + selLangs.length + " selected)"}
                </div>
                <div style={{ display:"flex",flexWrap:"wrap" }}>
                  {langs.map(l=>(
                    <button key={l.id} onClick={()=>toggleLang(l.id)} style={chipStyle(selLangs.includes(l.id))}>
                      <span>{l.flag}</span> {l.label}
                    </button>
                  ))}
                </div>
                {selLangs.length>0 && (
                  <div style={{ marginTop:10,padding:"8px 10px",background:"rgba(16,185,129,0.08)",borderRadius:8,color:"#10b981",fontSize:11 }}>
                    {"✓ " + selLangs.map(id=>langs.find(l=>l.id===id)?.flag||id).join(" ") + " — " + selLangs.length + " language(s) selected"}
                  </div>
                )}
              </div>
            )}

            {type==="country" && (
              <div>
                <div style={{ color:"#94a3b8",fontSize:11,marginBottom:8 }}>
                  {"ملک منتخب کریں (" + selCountries.length + " selected)"}
                </div>
                <div style={{ display:"flex",flexWrap:"wrap" }}>
                  {countries.map(c=>(
                    <button key={c.id} onClick={()=>toggleCountry(c.id)} style={chipStyle(selCountries.includes(c.id))}>
                      <span>{c.flag}</span> {c.label}
                    </button>
                  ))}
                </div>
                {selCountries.length>0 && (
                  <div style={{ marginTop:10,padding:"8px 10px",background:"rgba(16,185,129,0.08)",borderRadius:8,color:"#10b981",fontSize:11 }}>
                    {"✓ " + selCountries.map(id=>countries.find(c=>c.id===id)?.flag||id).join(" ") + " — " + selCountries.length + " country/countries selected"}
                  </div>
                )}
              </div>
            )}

            {type==="all" && (
              <div style={{ padding:"12px",background:"rgba(16,185,129,0.08)",borderRadius:8,color:"#10b981",fontSize:12,textAlign:"center" }}>
                🌍 تمام users کو notification جائے گی
              </div>
            )}

            <button onClick={()=>setTab("compose")} style={{ width:"100%",marginTop:14,padding:"10px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
              ✓ Confirm &amp; Go to Compose
            </button>
          </ACard>
        </div>
      )}

      {/* ── HISTORY TAB ── */}
      {tab==="history" && (
        <ACard>
          <ATitle text="📋 Sent Notifications"/>
          {history.map((h,i)=>(
            <div key={i} style={{ padding:"12px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4 }}>
                <div style={{ color:"#f1f5f9",fontSize:13,fontWeight:600 }}>{h.t}</div>
                <div style={{ color:"#475569",fontSize:10,marginLeft:8,flexShrink:0 }}>{h.d}</div>
              </div>
              <div style={{ color:"#94a3b8",fontSize:12,marginBottom:6 }}>{h.b}</div>
              <div style={{ display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
                <span style={{ background:notifTypes.find(t=>t.id===h.type)?.c+"22",color:notifTypes.find(t=>t.id===h.type)?.c||"#94a3b8",border:"1px solid "+(notifTypes.find(t=>t.id===h.type)?.c||"#94a3b8")+"44",borderRadius:20,padding:"2px 8px",fontSize:10,fontWeight:600 }}>
                  {notifTypes.find(t=>t.id===h.type)?.label||h.type}
                </span>
                <span style={{ color:"#475569",fontSize:10 }}>🎯 {h.target}</span>
                <span style={{ color:"#475569",fontSize:10 }}>{"📤 "+h.n.toLocaleString()+" users"}</span>
              </div>
            </div>
          ))}
        </ACard>
      )}
    </div>
  );
}

function AAppSettings() {
  const [saved,   setSaved]   = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [loaded,  setLoaded]  = useState(false);
  const [fbStatus,setFbStatus]= useState("connecting");

  const [ver,  setVer]  = useState("1.0.0");
  const [pages,setPages]= useState("549");
  const [wa,   setWa]   = useState("923556906940");
  const [site, setSite] = useState("https://quranlearninginstitute.com");
  const [email,setEmail]= useState("info@quranlearninginstitute.com");
  const [ann,  setAnn]  = useState("");

  useEffect(()=>{
    initFB().then(async ok=>{
      setFbStatus(ok ? "connected" : "offline");
      if (ok) {
        const data = await fbGet("app/settings");
        if (data) {
          if (data.version) setVer(data.version);
          if (data.totalPages) setPages(String(data.totalPages));
          if (data.waNumber) setWa(data.waNumber);
          if (data.website) setSite(data.website);
          if (data.email) setEmail(data.email);
          if (data.announcement) setAnn(data.announcement);
        }
        setLoaded(true);
      } else setLoaded(true);
    });
  },[]);

  const save = async () => {
    setSaving(true);
    const data = { version:ver, totalPages:Number(pages), waNumber:wa, website:site, email, announcement:ann };
    const ok = await fbSet("app/settings", data);
    setSaving(false);
    if (ok) { setSaved(true); setTimeout(()=>setSaved(false),2500); }
    else alert("Firebase connect نہیں — local میں save ہوا");
  };

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>⚙️ App Settings</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:12 }}>تمام app settings — Firebase سے sync</div>

      {/* Firebase Status */}
      <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:14,padding:"8px 12px",background:"rgba(0,0,0,0.2)",borderRadius:9,border:"1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ width:8,height:8,borderRadius:"50%",background:fbStatus==="connected"?"#10b981":fbStatus==="offline"?"#ef4444":"#f59e0b",flexShrink:0 }}/>
        <div style={{ color:"#94a3b8",fontSize:11 }}>
          {fbStatus==="connected"?"✅ Firebase Connected — line-quran-app":fbStatus==="offline"?"❌ Firebase Offline (preview mode)":"🔄 Firebase connecting..."}
        </div>
      </div>

      <ACard>
        <ATitle text="📱 App Info"/>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10 }}>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Version</div>
            <input value={ver} onChange={e=>setVer(e.target.value)} placeholder="1.0.0" style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>Total Pages</div>
            <input value={pages} onChange={e=>setPages(e.target.value)} type="number" placeholder="549" style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
        </div>
        {[{label:"WhatsApp",val:wa,set:setWa,ph:"923556906940"},{label:"Website",val:site,set:setSite,ph:"https://quranlearninginstitute.com"},{label:"Email",val:email,set:setEmail,ph:"info@quranlearninginstitute.com"},{label:"Announcement",val:ann,set:setAnn,ph:"نئی features آ رہی ہیں..."}].map(f=>(
          <div key={f.label} style={{ marginBottom:10 }}>
            <div style={{ color:"#94a3b8",fontSize:11,marginBottom:5 }}>{f.label}</div>
            <input value={f.val} onChange={e=>f.set(e.target.value)} placeholder={f.ph} style={{ width:"100%",boxSizing:"border-box",padding:"9px 12px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
          </div>
        ))}
      </ACard>

      <ACard style={{ background:"rgba(16,185,129,0.05)",border:"1px solid rgba(16,185,129,0.2)" }}>
        <ATitle text="🔥 Firebase Project"/>
        {[["Project ID","line-quran-app"],["Auth Domain","line-quran-app.firebaseapp.com"],["Storage","line-quran-app.firebasestorage.app"]].map(f=>(
          <div key={f[0]} style={{ display:"flex",justifyContent:"space-between",padding:"7px 0",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
            <span style={{ color:"#94a3b8",fontSize:12 }}>{f[0]}</span>
            <span style={{ color:"#10b981",fontSize:12,fontFamily:"monospace" }}>{f[1]}</span>
          </div>
        ))}
      </ACard>

      {saved
        ? <div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Firebase میں save ہو گیا!</div>
        : <button onClick={save} disabled={saving} style={{ width:"100%",padding:"11px",borderRadius:10,background:saving?"#475569":"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>
            {saving ? "⏳ Saving..." : "💾 Save to Firebase"}
          </button>
      }
    </div>
  );
}

function ALiveUsers() {
  const [users,    setUsers]    = useState([]);
  const [fbStatus, setFbStatus] = useState("connecting");
  const [liveCount,setLiveCount]= useState(0);

  useEffect(()=>{
    initFB().then(ok=>{
      setFbStatus(ok ? "connected" : "offline");
      if (ok) {
        // Real-time listener on online users
        const onlineRef = fbRtdb.ref(fbRtdb.db, "online");
        fbRtdb.onValue(onlineRef, snap=>{
          const data = snap.val() || {};
          const list = Object.entries(data).map(([id,v])=>({
            id, page:v.page||1, lang:v.lang||"?",
            device:v.device||"Android", ago:"live",
            flag:"🌍", city:"—", surah:"—",
          }));
          setUsers(list);
          setLiveCount(list.length);
        });
      } else {
        // Demo data for preview
        setFbStatus("offline");
        setUsers([
          {id:1,flag:"🇵🇰",city:"Karachi",  page:45,  surah:"Al-Baqarah",lang:"UR",device:"Android",ago:"2m"},
          {id:2,flag:"🇸🇦",city:"Riyadh",   page:112, surah:"Al-Ikhlas", lang:"AR",device:"iOS",    ago:"1m"},
          {id:3,flag:"🇮🇳",city:"Mumbai",   page:23,  surah:"Al-Baqarah",lang:"HI",device:"Android",ago:"now"},
          {id:4,flag:"🇬🇧",city:"London",   page:201, surah:"Al-Araf",   lang:"EN",device:"iOS",    ago:"now"},
        ]);
        setLiveCount(4);
      }
    });
  },[]);

  const android = users.filter(u=>u.device==="Android").length;
  const ios = users.filter(u=>u.device==="iOS").length;

  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🟢 Live Users</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:12 }}>ابھی ایپ پر موجود users — Firebase Realtime</div>

      {/* Firebase Status */}
      <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:14,padding:"8px 12px",background:"rgba(0,0,0,0.2)",borderRadius:9,border:"1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ width:8,height:8,borderRadius:"50%",background:fbStatus==="connected"?"#10b981":"#f59e0b",animation:fbStatus==="connected"?"pulse 2s infinite":undefined }}/>
        <div style={{ color:"#94a3b8",fontSize:11 }}>
          {fbStatus==="connected"?"🔴 LIVE — Firebase Realtime Database":"⚠️ Preview Mode — Demo Data (Firebase offline)"}
        </div>
      </div>

      <div style={{ display:"flex",gap:8,marginBottom:14 }}>
        <div style={{ flex:1,background:"rgba(16,185,129,0.08)",border:"1px solid rgba(16,185,129,0.25)",borderRadius:12,padding:"12px",textAlign:"center" }}>
          <div style={{ color:"#10b981",fontSize:28,fontWeight:800 }}>{liveCount}</div>
          <div style={{ color:"#475569",fontSize:11,marginTop:3 }}>Live Now</div>
        </div>
        <div style={{ flex:1,background:"rgba(59,130,246,0.08)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:12,padding:"12px",textAlign:"center" }}>
          <div style={{ color:"#3b82f6",fontSize:28,fontWeight:800 }}>{android}</div>
          <div style={{ color:"#475569",fontSize:11,marginTop:3 }}>Android</div>
        </div>
        <div style={{ flex:1,background:"rgba(148,163,184,0.08)",border:"1px solid rgba(148,163,184,0.2)",borderRadius:12,padding:"12px",textAlign:"center" }}>
          <div style={{ color:"#94a3b8",fontSize:28,fontWeight:800 }}>{ios}</div>
          <div style={{ color:"#475569",fontSize:11,marginTop:3 }}>iOS</div>
        </div>
      </div>

      {users.length === 0
        ? <ACard><div style={{ textAlign:"center",color:"#475569",padding:"20px 0" }}>کوئی user online نہیں</div></ACard>
        : <ACard style={{ padding:0,overflow:"hidden" }}>
            <div style={{ padding:"12px 14px",borderBottom:"1px solid rgba(255,255,255,0.08)",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
              <div style={{ color:"#f1f5f9",fontWeight:700,fontSize:13 }}>Active Readers</div>
              <span style={{ background:"rgba(16,185,129,0.15)",color:"#10b981",border:"1px solid rgba(16,185,129,0.3)",borderRadius:20,padding:"2px 9px",fontSize:10,fontWeight:700 }}>● LIVE</span>
            </div>
            <div style={{ overflowX:"auto" }}>
              <table style={{ width:"100%",borderCollapse:"collapse",fontSize:12 }}>
                <thead>
                  <tr style={{ background:"rgba(255,255,255,0.03)" }}>
                    {["","City","Page","Surah","Lang","Device","Since"].map(h=>(
                      <th key={h} style={{ padding:"8px 10px",textAlign:"left",color:"#475569",fontSize:10,fontWeight:700 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u,i)=>(
                    <tr key={u.id||i} style={{ borderTop:"1px solid rgba(255,255,255,0.06)" }}>
                      <td style={{ padding:"9px 10px",fontSize:18 }}>{u.flag||"🌍"}</td>
                      <td style={{ padding:"9px 10px",color:"#f1f5f9" }}>{u.city||"—"}</td>
                      <td style={{ padding:"9px 10px" }}><span style={{ background:"rgba(139,92,246,0.15)",color:"#8b5cf6",borderRadius:6,padding:"2px 6px",fontSize:10 }}>{"P."+u.page}</span></td>
                      <td style={{ padding:"9px 10px",color:"#94a3b8",fontSize:11 }}>{u.surah||"—"}</td>
                      <td style={{ padding:"9px 10px",color:"#94a3b8" }}>{u.lang}</td>
                      <td style={{ padding:"9px 10px" }}><span style={{ background:u.device==="Android"?"rgba(59,130,246,0.15)":"rgba(148,163,184,0.1)",color:u.device==="Android"?"#3b82f6":"#94a3b8",borderRadius:6,padding:"2px 6px",fontSize:10 }}>{u.device}</span></td>
                      <td style={{ padding:"9px 10px",color:"#475569",fontSize:11 }}>{u.ago}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ACard>
      }
    </div>
  );
}

function AAppControl() {
  const [appLive,  setAppLive]  = useState(true);
  const [adsOn,    setAdsOn]    = useState(true);
  const [newAds,   setNewAds]   = useState(false);
  const [maint,    setMaint]    = useState(false);
  const [force,    setForce]    = useState(false);
  const [saved,    setSaved]    = useState(false);
  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🎛️ App Control</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:14 }}>ایپ کو real-time control کریں</div>
      <ACard style={{ border:"1px solid "+(appLive?"rgba(16,185,129,0.4)":"rgba(239,68,68,0.4)"),background:appLive?"rgba(16,185,129,0.05)":"rgba(239,68,68,0.05)",marginBottom:12 }}>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10 }}>
          <div style={{ color:"#f1f5f9",fontSize:15,fontWeight:800 }}>App Status</div>
          <span style={{ background:(appLive?"#10b981":"#ef4444")+"22",color:appLive?"#10b981":"#ef4444",border:"1px solid "+(appLive?"#10b981":"#ef4444")+"44",borderRadius:20,padding:"3px 10px",fontSize:10,fontWeight:700 }}>{appLive?"🟢 LIVE":"🔴 OFFLINE"}</span>
        </div>
        <ARow label="App Live" sub="بند کریں تو maintenance page آئے" on={appLive} toggle={()=>setAppLive(v=>!v)}/>
      </ACard>
      <ACard>
        <ATitle text="💸 Ads Control"/>
        <ARow label="Ads Enabled"    sub="تمام users کو ads"       on={adsOn}  toggle={()=>setAdsOn(v=>!v)}/>
        <ARow label="New Users Only" sub="صرف نئے users کو ads"    on={newAds} toggle={()=>setNewAds(v=>!v)}/>
      </ACard>
      <ACard>
        <ATitle text="🔧 Maintenance"/>
        <ARow label="Maintenance Mode" sub="update کے وقت on کریں"        on={maint} toggle={()=>setMaint(v=>!v)}/>
        <ARow label="Force Update"     sub="پرانے version کو block کریں"   on={force} toggle={()=>setForce(v=>!v)}/>
      </ACard>
      <ACard>
        <ATitle text="⚡ Danger Zone"/>
        {["🗑️ Clear All Cache","📤 Force Push to All Users","🔄 Reset All Settings"].map(t=>(
          <button key={t} onClick={()=>alert("Firebase connect ہونے کے بعد کام کرے گا")} style={{ width:"100%",background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.2)",borderRadius:9,padding:"10px 12px",cursor:"pointer",display:"flex",alignItems:"center",gap:8,color:"#ef4444",fontWeight:600,fontSize:12,marginBottom:8 }}>{t}</button>
        ))}
      </ACard>
      {saved?<div style={{ background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.4)",borderRadius:10,padding:"11px",color:"#10b981",fontWeight:700 }}>✅ Applied!</div>
            :<button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500);}} style={{ width:"100%",padding:"11px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>✅ Apply Changes</button>}
    </div>
  );
}

function AFirebaseGuide() {
  const steps = [
    {n:1,t:"Firebase Project بنائیں",  d:"console.firebase.google.com پر جائیں — New Project — quran-app نام دیں",         code:""},
    {n:2,t:"Firestore enable کریں",    d:"Build → Firestore Database → Create → Start in test mode",                        code:""},
    {n:3,t:"Realtime Database",        d:"Build → Realtime Database → Create → test mode (live users کے لیے)",              code:""},
    {n:4,t:"Web App register کریں",   d:"Project Settings → Your apps → Web → Register → Config copy کریں",                code:"const firebaseConfig = { apiKey: 'AIza...', projectId: 'quran-app', databaseURL: 'https://...firebaseio.com' };"},
    {n:5,t:"Config paste کریں",       d:"Admin panel کے FIREBASE_CONFIG میں آپ کا config paste کریں",                       code:""},
    {n:6,t:"Quran App میں SDK",        d:"npm install firebase — پھر app، firestore اور database modules import کریں",               code:"// Firebase modules import karo apni app mein"},
    {n:7,t:"Live tracking",            d:"Quran App میں ہر page change پر Firebase میں user position update کریں",           code:"const userRef = ref(rtdb, 'online/'+userId); set(userRef, {page:currentPage}); onDisconnect(userRef).remove();"},
    {n:8,t:"FCM Notifications",        d:"Firebase Cloud Messaging setup کریں تاکہ push notifications کام کریں",            code:""},
    {n:9,t:"Android/iOS",              d:"google-services.json (Android) اور GoogleService-Info.plist (iOS) download کریں", code:""},
  ];
  return (
    <div>
      <div style={{ color:"#f1f5f9",fontSize:17,fontWeight:800,marginBottom:4 }}>🔥 Firebase Guide</div>
      <div style={{ color:"#475569",fontSize:12,marginBottom:14 }}>مرحلہ وار مکمل setup</div>
      <ACard style={{ background:"rgba(16,185,129,0.06)",border:"1px solid rgba(16,185,129,0.2)",marginBottom:12 }}>
        <div style={{ color:"#10b981",fontWeight:700,marginBottom:4 }}>💡 Free Tier کافی ہے!</div>
        <div style={{ color:"#475569",fontSize:12,lineHeight:1.7 }}>Spark Plan: 50,000 reads/day • 20,000 writes/day • 5GB Storage — سب مفت</div>
      </ACard>
      {steps.map(s=>(
        <ACard key={s.n}>
          <div style={{ display:"flex",gap:12,alignItems:"flex-start" }}>
            <div style={{ width:30,height:30,borderRadius:9,background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.3)",display:"flex",alignItems:"center",justifyContent:"center",color:"#10b981",fontWeight:800,fontSize:14,flexShrink:0 }}>{s.n}</div>
            <div style={{ flex:1 }}>
              <div style={{ color:"#f1f5f9",fontWeight:700,marginBottom:4,fontSize:13 }}>{s.t}</div>
              <div style={{ color:"#94a3b8",fontSize:12,lineHeight:1.6,marginBottom:s.code?8:0 }}>{s.d}</div>
              {s.code && <div style={{ background:"rgba(0,0,0,0.5)",borderRadius:8,padding:"9px 12px",fontFamily:"monospace",fontSize:11,color:"#10b981",overflowX:"auto",lineHeight:1.6 }}>{s.code}</div>}
            </div>
          </div>
        </ACard>
      ))}
    </div>
  );
}

// ── Main Admin Panel Component ────────────────────────────────

function AdminPanel({ onClose }) {
  const [screen, setScreen] = useState("dashboard");
  const [sideOpen, setSideOpen] = useState(false);

  const renderScreen = () => {
    switch(screen) {
      case "dashboard":    return <ADashboard onNav={id=>{setScreen(id);setSideOpen(false);}}/>;
      case "analytics":    return <AAnalytics/>;
      case "pages":        return <APages/>;
      case "audio":        return <AAudio/>;
      case "translation":  return <ATranslation/>;
      case "bookmarks":    return <AFeatureScreen icon="🔖" title="Bookmarks" sub="bookmarks feature manage کریں"
        rows={[{key:"bmOn",label:"Bookmarks Enable",sub:"users کو bookmarks کی اجازت",def:true},{key:"bmSync",label:"Cloud Sync",sub:"Firebase پر bookmarks save کریں",def:false},{key:"bmMax",label:"Max 50 Bookmarks",sub:"ہر user کے لیے limit",def:true}]}/>;
      case "magnifier":    return <AFeatureScreen icon="🔍" title="Magnifier Glass" sub="magnifier lens feature"
        rows={[{key:"magOn",label:"Magnifier Enable",sub:"reading screen پر magnifier",def:true},{key:"magSize",label:"Large Size (90px)",sub:"چھوٹا/بڑا toggle",def:true},{key:"magZoom",label:"High Zoom",sub:"زیادہ zoom effect",def:false}]}/>;
      case "resume":       return <AFeatureScreen icon="▶️" title="Resume Feature" sub="آخری پڑھا ہوا صفحہ یاد رکھنا"
        rows={[{key:"resOn",label:"Resume Enable",sub:"آخری page یاد رکھیں",def:true},{key:"resAuto",label:"Auto Resume",sub:"ایپ کھلتے ہی آخری page پر جائیں",def:false},{key:"resSync",label:"Cloud Sync",sub:"Firebase پر save کریں",def:false}]}/>;
      case "qibla":        return <AFeatureScreen icon="🧭" title="Qibla Direction" sub="قبلہ سمت feature"
        rows={[{key:"qibOn",label:"Qibla Enable",sub:"قبلہ direction feature on/off",def:true},{key:"qibGPS",label:"Use GPS",sub:"accurate location کے لیے",def:true},{key:"qibCompass",label:"Compass Mode",sub:"device compass استعمال کریں",def:false}]}/>;
      case "monetization": return <AMonetization/>;
      case "ads":          return <AFeatureScreen icon="📢" title="Ads Control" sub="ads manage کریں"
        rows={[{key:"adsOn",label:"Ads Enabled",sub:"تمام users کو ads",def:true},{key:"adsNew",label:"New Users Only",sub:"صرف نئے users کو",def:false},{key:"adsBanner",label:"Banner Ads",sub:"top/bottom banner",def:true},{key:"adsInter",label:"Interstitial Ads",sub:"full screen ads",def:false},{key:"adsFree",label:"Supporters Ad-Free",sub:"supporters کو ads نہ دکھائیں",def:true}]}/>;
      case "support":      return <AFeatureScreen icon="🤝" title="Support" sub="support feature settings"
        rows={[{key:"supOn",label:"Support Button",sub:"home screen پر support button",def:true},{key:"supWA",label:"WhatsApp Support",sub:"WhatsApp سے رابطہ",def:true},{key:"supEmail",label:"Email Support",sub:"email سے رابطہ",def:false},{key:"supChat",label:"In-App Chat",sub:"ایپ میں chat feature",def:false}]}/>;
      case "moreapps":     return <AFeatureScreen icon="📱" title="More Apps" sub="مزید apps promote کریں"
        rows={[{key:"maOn",label:"More Apps Button",sub:"drawer میں More Apps button",def:true},{key:"maCross",label:"Cross Promotion",sub:"دوسری apps کا اشتہار",def:false}]}/>;
      case "notifications":return <ANotifications/>;
      case "appcontrol":   return <AAppControl/>;
      case "appsettings":  return <AAppSettings/>;
      case "liveusers":    return <ALiveUsers/>;
      case "firebase":     return <AFirebaseGuide/>;
      default:             return <ADashboard onNav={id=>{setScreen(id);setSideOpen(false);}}/>;
    }
  };

  const cur = ADMIN_NAV.find(n=>n.id===screen);

  return (
    <div style={{ position:"fixed",inset:0,background:"#060b14",zIndex:5000,display:"flex",fontFamily:"'Inter','Segoe UI',sans-serif" }}>

      {/* Sidebar backdrop (mobile) */}
      {sideOpen && <div onClick={()=>setSideOpen(false)} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:1 }}/>}

      {/* ── Sidebar ── */}
      <div style={{ position:"fixed",top:0,bottom:0,left:sideOpen?0:-210,width:210,background:"#080d18",borderRight:"1px solid rgba(255,255,255,0.08)",zIndex:2,display:"flex",flexDirection:"column",transition:"left .25s" }}>
        {/* Logo */}
        <div style={{ padding:"14px 14px 10px",borderBottom:"1px solid rgba(255,255,255,0.08)",display:"flex",alignItems:"center",justifyContent:"space-between" }}>
          <div style={{ display:"flex",alignItems:"center",gap:8 }}>
            <div style={{ width:30,height:30,borderRadius:9,background:"linear-gradient(135deg,#0a4a22,#0d6e33)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:15 }}>🕌</div>
            <div>
              <div style={{ color:"#f1f5f9",fontSize:12,fontWeight:800 }}>Quran Admin</div>
              <div style={{ color:"#475569",fontSize:9 }}>QLI v1.0</div>
            </div>
          </div>
          <button onClick={()=>setSideOpen(false)} style={{ background:"none",border:"none",color:"#475569",cursor:"pointer",fontSize:18,lineHeight:1 }}>✕</button>
        </div>

        {/* Nav */}
        <nav style={{ flex:1,overflowY:"auto",padding:"5px 0" }}>
          {ADMIN_NAV.map(item=>(
            <div key={item.id} onClick={()=>{setScreen(item.id);setSideOpen(false);}} style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 14px",cursor:"pointer",background:screen===item.id?"rgba(16,185,129,0.1)":"transparent",borderRight:screen===item.id?"2px solid #10b981":"2px solid transparent" }}>
              <span style={{ fontSize:15 }}>{item.icon}</span>
              <span style={{ color:screen===item.id?"#10b981":"#94a3b8",fontSize:12,fontWeight:screen===item.id?700:400 }}>{item.label}</span>
            </div>
          ))}
        </nav>

        {/* Logout */}
        <div style={{ padding:"10px",borderTop:"1px solid rgba(255,255,255,0.08)" }}>
          <button onClick={onClose} style={{ width:"100%",padding:"8px",borderRadius:8,background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.22)",color:"#ef4444",fontSize:11,fontWeight:600,cursor:"pointer" }}>🚪 Close Panel</button>
        </div>
      </div>

      {/* ── Main Content ── */}
      <div style={{ flex:1,display:"flex",flexDirection:"column",minHeight:"100vh" }}>
        {/* Top bar */}
        <div style={{ background:"#080d18",borderBottom:"1px solid rgba(255,255,255,0.08)",padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:1 }}>
          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
            {/* Hamburger */}
            <button onClick={()=>setSideOpen(true)} style={{ background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:8,width:36,height:36,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,cursor:"pointer" }}>
              <div style={{ width:16,height:2,background:"#94a3b8",borderRadius:2 }}/>
              <div style={{ width:16,height:2,background:"#94a3b8",borderRadius:2 }}/>
              <div style={{ width:16,height:2,background:"#94a3b8",borderRadius:2 }}/>
            </button>
            <div style={{ color:"#94a3b8",fontSize:13 }}>{cur?cur.icon+" "+cur.label:""}</div>
          </div>
          <div style={{ display:"flex",alignItems:"center",gap:6 }}>
            <span style={{ background:"rgba(16,185,129,0.15)",color:"#10b981",border:"1px solid rgba(16,185,129,0.3)",borderRadius:20,padding:"3px 9px",fontSize:10,fontWeight:600 }}>🟢 Admin</span>
            <button onClick={onClose} style={{ background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.25)",color:"#ef4444",borderRadius:8,padding:"5px 10px",fontSize:11,fontWeight:600,cursor:"pointer" }}>✕</button>
          </div>
        </div>

        {/* Page Content */}
        <div style={{ flex:1,padding:"16px",maxWidth:640,width:"100%",margin:"0 auto",boxSizing:"border-box",overflowY:"auto" }}>
          {renderScreen()}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
export default function QuranApp() {
  const [showSplash, setShowSplash]   = useState(true);
  const [splashFade, setSplashFade]   = useState(false);
  const [screen, setScreen]           = useState("home");
  const [activeSura, setActiveSura]   = useState(SURAS[0]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showMenu, setShowMenu]       = useState(false);
  const [showTrans, setShowTrans]     = useState(false);
  const [showAudio, setShowAudio]     = useState(false);
  const [showBM, setShowBM]           = useState(false);
  const [showMore, setShowMore]       = useState(false);
  const [transSearch, setTransSearch] = useState("");
  const [audioSearch, setAudioSearch] = useState("");
  const [transView, setTransView]     = useState("half"); // "half" | "full"
  const [showDonate, setShowDonate]   = useState(false);
  const [donateAmt, setDonateAmt]     = useState(1);
  const [payDone, setPayDone]         = useState(false);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [isPaidSupporter, setIsPaidSupporter] = useState(false);
  const [showSideMenu, setShowSideMenu] = useState(false);
  const [darkTheme, setDarkTheme]       = useState(false); // false=white, true=black
  const [showSettings, setShowSettings] = useState(false);
  const [showQibla,    setShowQibla]    = useState(false);
  const [qiblaData,    setQiblaData]    = useState(null);
  const [qiblaLoading, setQiblaLoading] = useState(false);
  const [compassAngle, setCompassAngle] = useState(0);
  const [menuTab, setMenuTab]         = useState("sura");
  const [selectedLang, setLang]       = useState(null);
  const [selectedReciter, setReciter] = useState(RECITERS[0]);
  const [isPlaying, setIsPlaying]     = useState(false);
  const [bookmarks, setBookmarks]     = useState([]);
  const [highlighted, setHighlighted] = useState(null);
  const [lensPos, setLensPos]         = useState({ x:82, y:32 });
  const [lensActive, setLensActive]   = useState(false);
  const [dragging, setDragging]       = useState(false);
  const [footerVisible, setFooterVisible] = useState(true);

  // ── Secret Admin Access ────────────────────────────────────
  const [logoTapCount, setLogoTapCount]   = useState(0);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminEmail, setAdminEmail]       = useState("");
  const [adminPass,  setAdminPass]        = useState("");
  const [adminErr,   setAdminErr]         = useState("");
  const [adminShowPw, setAdminShowPw]     = useState(false);
  const logoTapTimer = useRef(null);

  // Admin credentials (یہاں اپنا email/password رکھیں)
  const ADMIN_EMAIL = "admin@quranlearninginstitute.com";
  const ADMIN_PASS  = "qli@Admin2024";

  const handleLogoTap = () => {
    const newCount = logoTapCount + 1;
    setLogoTapCount(newCount);
    if (logoTapTimer.current) clearTimeout(logoTapTimer.current);
    if (newCount >= 10) {
      setLogoTapCount(0);
      setShowAdminLogin(true);
      setAdminEmail(""); setAdminPass(""); setAdminErr("");
    } else {
      logoTapTimer.current = setTimeout(() => setLogoTapCount(0), 2500);
    }
  };

  const tryAdminLogin = () => {
    if (adminEmail === ADMIN_EMAIL && adminPass === ADMIN_PASS) {
      setShowAdminLogin(false);
      setShowAdminPanel(true);
    } else {
      setAdminErr("غلط Email یا Password");
      setTimeout(() => setAdminErr(""), 2500);
    }
  };

  const containerRef = useRef(null);
  const dragRef      = useRef(null);
  const footerTimerRef = useRef(null);

  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  const purple     = "#9b4dca";
  const purpleDim  = "rgba(155,77,202,0.22)";
  const purpleFade = "rgba(155,77,202,0.6)";
  const pinkHL     = "#e91e8c";
  const isRTL      = ["ur","fa"].includes(selectedLang);

  const [bookmarkToast, setBookmarkToast] = useState(null);
  const [bookmarkToastVisible, setBookmarkToastVisible] = useState(false);

  const isPageBookmarked = () => {
    const surahInfo = getSurahForPage(currentPage);
    const pageKey = `page:${currentPage}:${surahInfo.number}`;
    return bookmarks.includes(pageKey);
  };
  const toggleBM = n => {
    const k = `${activeSura.number}:${n}`;
    setBookmarks(p => p.includes(k) ? p.filter(b=>b!==k) : [...p,k]);
  };
  const closeAll = () => { setShowMenu(false);setShowTrans(false);setShowAudio(false);setShowBM(false);setShowMore(false); };

  // ── Splash Screen ─────────────────────────────────────────
  useEffect(() => {
    initFB().then(ok => {
      if (ok) updatePresence(currentPage, selectedLang);
    });
    // Splash: show 2.5s then fade out
    const t1 = setTimeout(() => setSplashFade(true), 1700);
    const t2 = setTimeout(() => setShowSplash(false), 2200);
    return () => { clearTimeout(t1); clearTimeout(t2); removePresence(); };
  }, []);

  useEffect(() => {
    if (fbReady) updatePresence(currentPage, selectedLang);
    // Save last read page for Resume
    localStorage.setItem("qli_last_page", String(currentPage));
  }, [currentPage, selectedLang]);

  // ── Mobile back button handler ─────────────────────────────────
  useEffect(() => {
    window.history.pushState({ quranApp: true }, "");

    const handleBack = (e) => {
      // 1. Close any open panel first
      if (showMenu || showTrans || showAudio || showBM || showMore || showDonate) {
        closeAll();
        setShowDonate(false);
        window.history.pushState({ quranApp: true }, "");
        return;
      }
      // 2. Close translation overlay
      if (selectedLang) {
        setLang(null);
        setTransView("half");
        showFooterTemporarily();
        window.history.pushState({ quranApp: true }, "");
        return;
      }
      // 3. Close audio player
      if (isPlaying) {
        setIsPlaying(false);
        showFooterTemporarily();
        window.history.pushState({ quranApp: true }, "");
        return;
      }
      // 4. Go back to home from reading screen
      if (screen === "reading") {
        setScreen("home");
        window.history.pushState({ quranApp: true }, "");
        return;
      }
      // 5. Home screen — let browser exit the app
    };

    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, [screen, showMenu, showTrans, showAudio, showBM, showMore, showDonate, selectedLang, isPlaying]);

  // ── Footer auto-hide: visible 2s after any tap, then hides ──────
  const showFooterTemporarily = (duration=3000) => {
    setFooterVisible(true);
    if (footerTimerRef.current) clearTimeout(footerTimerRef.current);
    footerTimerRef.current = setTimeout(() => {
      setFooterVisible(false);
    }, duration);
  };

  // Track swipe vs tap — only tap shows footer, not swipe

  useEffect(() => {
    if (screen !== "reading") return;
    showFooterTemporarily(3000);

    const handleTouchStart = (e) => {
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e) => {
      if (touchStartX.current === null) return;
      const dx = Math.abs(e.changedTouches[0].clientX - touchStartX.current);
      const dy = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
      const isSwipe = dx > 40 || dy > 40;
      touchStartX.current = null;
      touchStartY.current = null;
      // Only show footer on tap (not swipe)
      if (!isSwipe) {
        if (showMenu || showTrans || showAudio || showBM || showMore || showDonate) return;
        showFooterTemporarily(3000);
      }
    };

    const handleClick = (e) => {
      if (showMenu || showTrans || showAudio || showBM || showMore || showDonate) return;
      showFooterTemporarily(3000);
    };

    window.addEventListener("touchstart", handleTouchStart, { passive:true });
    window.addEventListener("touchend",   handleTouchEnd,   { passive:true });
    window.addEventListener("click",      handleClick);

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend",   handleTouchEnd);
      window.removeEventListener("click",      handleClick);
      if (footerTimerRef.current) clearTimeout(footerTimerRef.current);
    };
  }, [screen, showMenu, showTrans, showAudio, showBM, showMore, showDonate]);

  // Lens drag
  const onPD = e => { setDragging(true); dragRef.current={cx:e.clientX,cy:e.clientY,ox:lensPos.x,oy:lensPos.y}; e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); };
  const onPM = e => {
    if(!dragging||!dragRef.current||!containerRef.current) return;
    const r=containerRef.current.getBoundingClientRect();
    setLensPos({ x:Math.max(7,Math.min(93,dragRef.current.ox+((e.clientX-dragRef.current.cx)/r.width)*100)), y:Math.max(7,Math.min(93,dragRef.current.oy+((e.clientY-dragRef.current.cy)/r.height)*100)) });
  };
  const onPU = e => {
    if(dragRef.current&&(Math.abs(e.clientX-dragRef.current.cx)+Math.abs(e.clientY-dragRef.current.cy))<8){
      const surahInfo = getSurahForPage(currentPage);
      const juzz = getJuzzForPage(currentPage);
      const pageKey = `page:${currentPage}:${surahInfo.number}`;
      const alreadySaved = bookmarks.includes(pageKey);
      if(!alreadySaved){
        setBookmarks(p=>[...p, pageKey]);
        setLensActive(true);
        setBookmarkToast({ msg:"Page Saved", sub:`Page ${currentPage} • ${surahInfo.english} • Juzz ${juzz}`, type:"save" });
        setBookmarkToastVisible(true);
      } else {
        setBookmarks(p=>p.filter(b=>b!==pageKey));
        setLensActive(false);
        setBookmarkToast({ msg:"Bookmark Removed", sub:`Page ${currentPage}`, type:"remove" });
        setBookmarkToastVisible(true);
      }
      // Hide toast text after 2s — magnifier color stays
      setTimeout(()=>setBookmarkToastVisible(false), 2000);
      setTimeout(()=>setBookmarkToast(null), 2300);
    }
    setDragging(false); dragRef.current=null;
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
    if (Math.abs(dx) > 50 && dy < 80) {
      // RTL: swipe RIGHT → next page (آگے), swipe LEFT → previous page (پیچھے)
      if (dx > 0 && currentPage < 549) setCurrentPage(p => p + 1);
      if (dx < 0 && currentPage > 1)   setCurrentPage(p => p - 1);
    }
    touchStartX.current = null;
  };

  // ══════════════════════════════════════════════════════════════
  //  HOME SCREEN
  // ══════════════════════════════════════════════════════════════
  // ══════════════════════════════════════════════════════════════
  //  SINGLE RETURN — home/reading toggled by state, donate modal shared
  // ══════════════════════════════════════════════════════════════
  return (
    <div style={{ width:"100%", maxWidth:"100vw", overflow:"hidden", position:"relative" }}>

      {/* ══════════════════════════════════════
          SPLASH SCREEN
      ══════════════════════════════════════ */}
      {showSplash && (
        <div style={{
          position:"fixed", inset:0, zIndex:9999,
          background:"#ffffff",
          display:"flex", flexDirection:"column",
          alignItems:"center", justifyContent:"space-between",
          opacity: splashFade ? 0 : 1,
          transition:"opacity 0.5s ease",
          fontFamily:"'Georgia','Times New Roman',serif",
          padding:"0 30px 56px",
        }}>

          {/* Center — Real Logo */}
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
            <div style={{ animation:"splashPulse 2s ease-in-out infinite" }}>
              <img
                src="data:image/jpeg;base64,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AEAABQQAAAAFAAAAAAAAAABAAAAUAAAAAAAAAAAAAAAEBQAAAAQAAAAAFBAAAAAUAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQQFAAABAAUAAAEABQAQAAFAAAAAAAAAAAAABAUAAAAAAEBQAAQAAAAAFABAUAAEBQQAAAAFABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQQAAAAAAAAAAAAAFBAUEAABQQAAAAAAAAAAAAAAAAAAAFABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUEAAAAABQAQAAAAAAAAAFBAAAAUAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAQFAAAAABAAAAAAUAAEAAAAAAAAAAABQAAAQAAFAABAAAAUAAAAAAAAEBQAAAAAAAAAQAAFBAUAAEAAAAAAABQAAQAAAAFBAUEABQAAQAAAAFBAUEAAAAAABQAQFBAUEABQQAFABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUEAABQAAAQAAFBAAAAAAAAAAAAUEAAAAAAAAABQAAQFABAAAAAAAAAAAAUAEBQAAQAAAAFA//xAAC/9oADAMBAAIAAwAAACEMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMIIIIIIIIMIIIMMMMMIIMIMMMMMMMIMIMMMMIMMMMMMMMMMMMMMMMMMMMMMMMMMMMMIIIMIMMMIIIMMMMIMMMMMIIIIIIIMIIMIIIIIIMMIIMMMMMMMMMMIIMMMMMMMIIMMMIMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMIMMMMMMMMMMMMMMMMMMMMMMMMMMMMMIIIIMMIMIIIIIIMMIIIIIIMMMIIIMIIIIIIMMMMMMMMMMMMMMMMMMMMMMMIMMIMMIIIIMIIMIIIIIIMIIIMIMMMMMIIIIIIMMMMMMMMMMMMMMMMMMMMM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MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMIMMMIIIIMMMIMMMMMMMMMMMMIMMMMMMMMMMIIIMIIMMMMMMMMMMMMIIMIIIMMMMMIL/xAAC/9oADAMBAAIAAwAAABD33333333333333333333X3333333333333333333333333333333333333333333bLDDDDDT3zzD3333/AO8/+/8AfffdffPfPfedcPffffffff8A33333333333333333233ygT3z333zzz3333z23/33zDTzzzD2xz3wwBwxz33Tx3333333333zT3333333zj330z3333333333333333333333333333333z33333333333333333333333333233DDDDHHTnDDDDDDHHyjDDTz3HXDDD3DDDBDD33333X33333333333333333DX3z33DADT3hT3DDAzzD3zzz/z333HXQBTzDD333X3333333333333333333z333z33zn3333330z133333333333333313333333330333333333333333232133333333333HDznX3X3z333333/AN9999999999191999xx99999199999999999919x9991999904w998U9w8w9999/wD/AH33333333333333333333333333333X33333TzT333z1Wn33333D1z33333333/AN99995e99999999998w99999999999999999999899999849d9899989999999998V99942999/999999989999999999999999981999919988999999999999999999v999+/99979999999999999999999999999909999999899999999999999899998+99+f9993999989999999999999999999999999999999984w888d999998+99/t+9c51z1S9994Kd9999999999999999w8899Qw199999ww99999991999999s/98/j2e41p80489pc999999999999999999999999999999999999999999999998zt5N/v8A3zLfvXKXvfffffffffffffffffffffffffffffffffffffffffffffffbWtEbHP9rle7BIH/AH333333333i9wnD3lnf33333333333333333333333qv3y/3320TmZzKILL/wC1az9zZqw9u29995+flOP6f99999999999999999999990htxRq39Rhl+sKCCCC++651hRvA4++u1999998W0F99999999999999999991995Bu9l6i9dDPyps++iS2+2pN7DPNL5z9Pz9999999991999999999999995999994wXUrVzfDvbfHTmT+u++BF3RLbjfZJT1ce9999Oeu99999999999999999988MMcIBed4ANpVLjfTDj4t+5gTfDbjrn/wDcQLcxfvffXvL/AG133332xTxz31332wz333330bbmFCrj5xkP1P0HA2YfXmd+u/z4+oNXvXv331by933333332kxeC9/X33333333x7u6wHM+X/PzzdWVWGkmX33VzYUa8IZZJ3L331bz/X3333333fzvTyj333333333337VuW4Ja9+TkzuOtTmOWnzhMR/PMpYbAX3331bz/wB9999999X0Wo5l999999999999uQLw0ByyxyuvlV8czd7w+yjTxgWf399999928/8AfffffffffffffffffffffffffffS7GzbQwksEYQdPFdbbwww2/h/ZfffffffVvL/AH3333333fi799LX33333333333333zRTvUoMNDX/wAMqa5DDE17fmc/kZ99999e8/8Aff8A/P337zzzzzxv3333333333333321zhx08ABNxKe2IIIMg6c732jyrT33317zv33Tyv327znl/wD8929999999999999999saE4nBCU3uJCGZWb88999q1t9099928rd988/9588/9dt88V999999999999999999c49rPVM6Oxmc6f8AffffffePLNffdvL3eVPOfa/PFvfffPJ/ffffffffffffffffdPkyn5jfffTuwffeavffffT/ADzH337ytX1Tz/2vzzv32vzxf33333X3333333330NqZ5zFf7fAyboT32Dxrz332/wC879928vd5c8+xvW8/7xp88Xx1915w0991999998yQRP8APGh13RnfHPfV/PHOPPff/LVPXvK/fXPPPPPPPPPPPPH8MPffffffXfffffbBzKv/ADzywalTzxT2vzy733333zzzz1byv31Tzzzzzzzzzzzz/wB99999999999999tNf+889/wDffXf/ADz2zzzX33333zzxX0JEH337yu1tNKLILZ7Z33333333333333333f8A8898999999ZX9788a999t9089199999r886999999999999999599999999968888Ec99999999999e88689zg88i9994Km988U999999999995999999999999n+88yP9999999999999I888Pe+88/2999e8888+9999999999999999999999998187kd999999999999999T188888wF9999288+58999999999999999999999999q82/8AfffffffffffffffffbeuOuDvPffffaVjnPfffffffffffffffffffffffffaZ/fffffffffffffffffffffffffffffffffffffffefffffffffffffffbOCoTcvK2/gRxhjjjjigAigDCADjDjirijhjjvjjijDjzyxgt9/N8dsChNffffffffffffffbTTDDTDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDTXfffffffffffffffffe8ffdO//e9Od9PdfvPdfcPvfddPfdttP+Pe8fdP+O/Ps8vMNN8M+fc8/fffffffff7ffRsHusX74FH3DyvQ/Xlua6p3/fwqm6vX+NCaJrQvE6PflvDGV7bhffffffffffbPfW9/flnLa2vvLTve/R4uc+DtvV4qr5vTevfXtbRve16L9tPW/fbvPfffffffff8Az32t/wBii1/Nn988L9L97mt7q0099A6cQ9yC+9e9tq9rVtuW09H98/t999999999/u+9Xy2VAo7JOecm49X9j89v6Wf9f4eb8/GhW9+9pS9/944eU9791v29999999998Me9vM/OMX9kM+YfO9O9fP8A/b7/AH22vW+73z1z1/3sX03707/30735y733333333333333333333333333333333333333nXn3333333333333333333333333333333//ALCTWnN09GcsMNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNMc6F+2tuvHP+y9998888999U999998MMMc4gQ0sc9999M80884w0888c8AQ898ssc8999999c99999QA9999999999999999999//wD/AP333333333333333333333333333333333333331z2xzjT33DTzT33zz333CDzDDDDTzzgBDDWAAQADDD2gDDX333nXzz3zhT3D3nHX1DD3333333333333333333/333333333333333333333T333333333333333333333333333333333333333333z33333333333333z3y331z33333333333333333330Qz3333333X333333333H3//AN9999999999999w9999994w999999999989999088MM99999999999999999999999999999999999999999999999999999999999999d99999999999999999999//wDffffffffffffffffffffffffffffffffffffffffffbDCBPPOUMMPssvfff8A/wD+y0999999999d9/2C2w9/tQwU99994QE8cwU80984wwAA++4w19909w8+/wDfff8Af/8A62899999w98998+C3519989899999998890949989/Qw99999999999999999999999999999999999999999999999999999999999999c99xww889d989999999999x149999999999o8898899xdd9999999409w0899995AA/8QASREAAgADBAYGBwQHBgcBAQAAAQIAAwQFEBExEiEyQXGSExUgUVRhFiIwQFWB4QZCUpEUM0VQocHRI0RygoOxQ2BiZHOQk7LC/9oACAECAQE/AP8A0rTm0JUxu5SYU6Sqe8A/vuU+mmJzBIPEauxXHCiqT3SX/wBopTpU0g98tT/DsO4XRG9mwH73D9FaDSzsz00l/wASaj/DsWkcKCq/8ZigONDS/wDiT/bsSn6aunEbEldAf4m1n8v3vbKstPLqE25EwN8sjEqas2UkxdllBHzvtY4WdUf4R/vFlnGz6b/AL6uoFNTTZp+6NXmYsqUZdFLLbcwl2PeW7IIIxB/dpAIIMJOMmeJE06m/VOd//SfMdifKWdJmS2ydSPziwZ56ObSvtSmOA8rqWeJyTDvSa6H/ACmLaOFmz/8AL/8AoRY5xs2n4H/cxU1HRPToNqZMA+Q1m62JhqKqlolObAvAAAAGQ7DTjUTmkyj6iH+1f/8Akeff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"
                alt="QLI Logo"
                style={{ width:180, height:180, objectFit:"cover", borderRadius:"50%", border:"3px solid rgba(10,92,46,0.15)", boxShadow:"0 8px 32px rgba(10,92,46,0.2)" }}
                onError={e=>{ e.target.style.display="none"; e.target.nextElementSibling.style.display="flex"; }}
              />
              <div style={{ display:"none", width:180, height:180, alignItems:"center", justifyContent:"center", fontSize:70 }}>🕌</div>
            </div>

            {/* Loading dots */}
            <div style={{ display:"flex", gap:8, marginTop:20 }}>
              {[0,1,2].map(i=>(
                <div key={i} style={{
                  width:8, height:8, borderRadius:"50%",
                  background:"#0a5c2e",
                  animation:`splashDot 1.2s ease-in-out ${i*0.22}s infinite`,
                }}/>
              ))}
            </div>
          </div>

          {/* Bottom — App Name */}
          <div style={{ textAlign:"center" }}>
            <div style={{ width:60, height:2, background:"linear-gradient(90deg,transparent,#0a5c2e,transparent)", margin:"0 auto 14px", borderRadius:2 }}/>
            <div style={{ color:"#1a6035", fontSize:15, fontWeight:500, letterSpacing:0.8, marginBottom:4 }}>
              16 Lines Tajweedi Quran
            </div>
            <div style={{ color:"#6aaa80", fontSize:11, fontWeight:400, marginBottom:5 }}>
              By
            </div>
            <div style={{ color:"#0a4a22", fontSize:18, fontWeight:800, letterSpacing:0.5 }}>
              Quran Learning Institute
            </div>
          </div>

          <style>{"@keyframes splashPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}} @keyframes splashDot{0%,100%{opacity:0.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-5px)}}"}</style>
        </div>
      )}
      {/* ── HOME SCREEN ── */}
      {screen === "home" && (
        <div style={{
          height:"100vh", overflow:"hidden",
          background: darkTheme
            ? "linear-gradient(180deg,#0a0a0a 0%,#1a1a1a 100%)"
            : "linear-gradient(180deg,#e8dfc8 0%,#d0b98a 100%)",
          display:"flex", flexDirection:"column", alignItems:"center",
          fontFamily:"'Georgia','Times New Roman',serif",
          padding:"0 0 8px",
        }}>
          <div style={{ position:"absolute",inset:0,backgroundImage:"repeating-linear-gradient(0deg,rgba(0,0,0,0.013) 0px,rgba(0,0,0,0.013) 1px,transparent 1px,transparent 38px)",pointerEvents:"none" }}/>

          {/* ── Top-left hamburger menu button ── */}
          <div style={{
            position:"absolute", top:14, left:14, zIndex:10,
          }}>
            <button
              onClick={()=>setShowSideMenu(true)}
              style={{
                width:42, height:42, borderRadius:12,
                background: darkTheme ? "rgba(40,40,40,0.95)" : "rgba(255,255,255,0.85)",
                border: darkTheme ? "1.5px solid rgba(255,255,255,0.1)" : "1.5px solid rgba(150,110,25,0.25)",
                boxShadow:"0 2px 8px rgba(0,0,0,0.12)",
                cursor:"pointer", display:"flex", flexDirection:"column",
                alignItems:"center", justifyContent:"center", gap:5,
                padding:0,
              }}
            >
              {[0,1,2].map(i=>(
                <div key={i} style={{
                  width:18, height:2.5, borderRadius:2,
                  background: darkTheme ? "#aaa" : "#5a3a00",
                  transition:"all 0.2s",
                }}/>
              ))}
            </button>
          </div>

          <div style={{ marginTop:16,marginBottom:4,zIndex:1 }} onClick={handleLogoTap}>
            <QLILogo size={120}/>
          </div>
          <div style={{ textAlign:"center",marginBottom:10,zIndex:1,padding:"0 16px" }}>
            <div style={{ color: darkTheme ? "#e0c97a" : "#3a1e00",fontSize:13,fontWeight:800,letterSpacing:0.4 }}>16 Lines Tajweedi Quran</div>
            <div style={{ color: darkTheme ? "#aaa" : "#7a5a1a",fontSize:9.5,marginTop:2 }}>by Quran Learning Institute</div>
          </div>
          <div style={{ display:"flex",flexDirection:"column",gap:7,width:"88%",maxWidth:340,zIndex:1 }}>
            {[
              { icon:"📖", label:"OPEN QURAN",  action:()=>{setScreen("reading");setCurrentPage(1);} },
              { icon:"▶️", label:"RESUME",      action:()=>{ const last=parseInt(localStorage.getItem("qli_last_page")||"1"); setCurrentPage(last); setScreen("reading"); } },
              { iconEl:<BookmarkIcon size={17} filled={bookmarks.length>0} color="#2a1500"/>, label:"BOOKMARKS", action:()=>{setScreen("reading");setShowBM(true);} },
              { icon:"🚫💝", label:"STOP ADS / SUPPORT", action:()=>{ setPayDone(false);setDonateAmt(1);setBillingCycle("monthly");setShowDonate(true); } },
            ].map(btn=>(
              <button key={btn.label} onClick={btn.action} style={{
                background: darkTheme ? "rgba(40,40,40,0.95)" : "rgba(255,255,255,0.87)",
                border: darkTheme ? "1.5px solid rgba(255,255,255,0.1)" : "1.5px solid rgba(150,110,25,0.22)",
                borderRadius:50, padding:"11px 20px",
                display:"flex",alignItems:"center",justifyContent:"center",gap:8,
                cursor:"pointer",transition:"all 0.2s",
                boxShadow:"0 2px 8px rgba(0,0,0,0.09)",
                fontSize:13,fontWeight:700,
                color: darkTheme ? "#e0c97a" : "#2a1500",
                letterSpacing:0.6,
              }}
                onMouseOver={e=>{e.currentTarget.style.background= darkTheme ? "rgba(60,60,60,0.95)" : "white";e.currentTarget.style.boxShadow="0 4px 14px rgba(0,0,0,0.15)";}}
                onMouseOut={e=>{e.currentTarget.style.background= darkTheme ? "rgba(40,40,40,0.95)" : "rgba(255,255,255,0.87)";e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,0.09)";}}
              >
                {btn.iconEl ? btn.iconEl : <span style={{fontSize:17}}>{btn.icon}</span>}
                {btn.label}
              </button>
            ))}
          </div>

          {/* ── Online Class Banner ── */}
          <div style={{
            margin:"8px 14px 0",
            width:"calc(88% - 28px)", maxWidth:314,
            zIndex:1, flex:1, minHeight:0,
            borderRadius:18,
            overflow:"hidden",
            boxShadow:"0 8px 28px rgba(0,0,0,0.18)",
            border:"1.5px solid rgba(13,92,46,0.25)",
            display:"flex", flexDirection:"column",
          }}>
            {/* Header — green gradient with institute name */}
            <div style={{
              background:"linear-gradient(135deg,#0a4a22,#0d6e33,#0a5a28)",
              padding:"12px 16px",
              position:"relative", overflow:"hidden",
            }}>
              <div style={{ position:"absolute",top:-15,right:-15,width:70,height:70,borderRadius:"50%",background:"rgba(255,255,255,0.06)",pointerEvents:"none" }}/>
              <div style={{ position:"absolute",bottom:-20,left:-10,width:60,height:60,borderRadius:"50%",background:"rgba(255,215,0,0.06)",pointerEvents:"none" }}/>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ fontSize:26 }}>🕌</div>
                <div>
                  <div style={{ color:"#ffd700", fontSize:15, fontWeight:900, letterSpacing:0.5, textShadow:"0 1px 4px rgba(0,0,0,0.3)" }}>
                    Quran Learning Institute
                  </div>
                  <div style={{ color:"rgba(255,220,180,0.8)", fontSize:9.5, marginTop:2 }}>
                    Online Quran Academy for Everyone
                  </div>
                </div>
              </div>
            </div>

            {/* Body */}
            <div style={{
              flex:1, display:"flex", flexDirection:"column", justifyContent:"space-between",
              background: darkTheme ? "linear-gradient(160deg,#0d1f12,#0a1810)" : "linear-gradient(160deg,#f5fff8,#edfff2)",
              padding:"8px 12px 10px",
              overflowY:"auto",
            }}>
              {/* Main text */}
              <div style={{ marginBottom:6 }}>
                <div style={{ color: darkTheme ? "#7ddc9a" : "#1a4a00", fontSize:11, fontWeight:800, marginBottom:3 }}>
                  Join Our Online Quran Academy
                </div>
                <div style={{ color: darkTheme ? "#aacca8" : "#2a5a10", fontSize:9.5, lineHeight:1.5 }}>
                  Learn Quran from home — qualified teachers, one-on-one classes, flexible timings, worldwide.
                </div>
              </div>

              {/* Feature pills */}
              <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginBottom:7 }}>
                {[
                  { icon:"📖", text:"Recitation" },
                  { icon:"🎵", text:"Tajweed"    },
                  { icon:"🕌", text:"Hifz"       },
                  { icon:"📚", text:"Islamic Studies" },
                  { icon:"🌍", text:"Worldwide"  },
                ].map(f=>(
                  <div key={f.text} style={{
                    display:"flex", alignItems:"center", gap:3,
                    background: darkTheme ? "rgba(37,211,102,0.08)" : "rgba(13,92,46,0.08)",
                    border: darkTheme ? "1px solid rgba(37,211,102,0.2)" : "1px solid rgba(13,92,46,0.18)",
                    borderRadius:20, padding:"2px 7px",
                    fontSize:8.5, color: darkTheme ? "#7ddc9a" : "#0d5c2e", fontWeight:600,
                  }}>
                    <span>{f.icon}</span> {f.text}
                  </div>
                ))}
              </div>

              {/* Buttons */}
              <div style={{ display:"flex", gap:6 }}>
                <a href={WEBSITE} target="_blank" rel="noopener noreferrer" style={{
                  flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:5,
                  background:"linear-gradient(135deg,#0d5c2e,#0a7a40)",
                  color:"white", borderRadius:10, padding:"8px 6px",
                  textDecoration:"none", fontWeight:700, fontSize:10.5,
                  boxShadow:"0 3px 10px rgba(13,92,46,0.35)",
                }}>
                  <span style={{ fontSize:13 }}>🌐</span>
                  <div>
                    <div style={{ fontSize:10, fontWeight:800 }}>Website</div>
                    <div style={{ fontSize:7.5, opacity:0.8 }}>quranlearninginstitute.com</div>
                  </div>
                </a>
                <a href={"https://wa.me/"+WA_NUMBER} target="_blank" rel="noopener noreferrer" style={{
                  flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:5,
                  background:"linear-gradient(135deg,#25d366,#128c7e)",
                  color:"white", borderRadius:10, padding:"8px 6px",
                  textDecoration:"none", fontWeight:700, fontSize:10.5,
                  boxShadow:"0 3px 10px rgba(37,211,102,0.35)",
                }}>
                  <WAIcon size={14}/>
                  <div>
                    <div style={{ fontSize:10, fontWeight:800 }}>WhatsApp</div>
                    <div style={{ fontSize:7.5, opacity:0.85 }}>+92 355 6906940</div>
                  </div>
                </a>
              </div>
            </div>
          </div>

          {/* ── Side Drawer ── */}
          {showSideMenu && (
            <>
              {/* Backdrop */}
              <div onClick={()=>setShowSideMenu(false)} style={{
                position:"fixed", inset:0,
                background:"rgba(0,0,0,0.5)",
                zIndex:200, backdropFilter:"blur(3px)",
              }}/>
              {/* Drawer panel */}
              <div style={{
                position:"fixed", top:0, left:0, bottom:0,
                width:280,
                background: darkTheme ? "linear-gradient(180deg,#0f0f0f,#1a1a1a)" : "linear-gradient(180deg,#fff8f0,#fdf0e0)",
                zIndex:201,
                boxShadow:"4px 0 24px rgba(0,0,0,0.25)",
                display:"flex", flexDirection:"column",
                animation:"slideInLeft 0.28s cubic-bezier(.22,1,.36,1)",
              }}>
                <style>{"@keyframes slideInLeft{from{transform:translateX(-100%)}to{transform:translateX(0)}}"}</style>

                {/* Drawer header */}
                <div style={{
                  background:"linear-gradient(135deg,#0d5c2e,#0a7a40)",
                  padding:"36px 20px 20px",
                }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div>
                      <div style={{ color:"#ffd700", fontSize:16, fontWeight:800 }}>16 Lines Tajweedi</div>
                      <div style={{ color:"rgba(255,255,255,0.7)", fontSize:10.5, marginTop:2 }}>Quran Learning Institute</div>
                    </div>
                    <button onClick={()=>setShowSideMenu(false)} style={{
                      background:"rgba(255,255,255,0.15)", border:"none",
                      color:"white", width:32, height:32,
                      borderRadius:"50%", cursor:"pointer", fontSize:16,
                    }}>✕</button>
                  </div>
                </div>

                {/* Menu Items */}
                <div style={{ flex:1, overflowY:"auto", padding:"8px 0" }}>
                  {[
                    { icon:"⚙️",  label:"Settings",          sub:"Font size, theme, display",
                      action:()=>{ setShowSideMenu(false); setShowSettings(true); } },
                    { icon:"🎓",  label:"Join Online Class",  sub:"Learn with expert instructors",
                      action:()=>window.open(`https://wa.me/${WA_NUMBER}`,"_blank") },
                    { icon:"🌐",  label:"Visit Website",      sub:"quranlearninginstitute.com",
                      action:()=>window.open(WEBSITE,"_blank") },
                    { icon:"🚫💝",label:"Stop Ads & Support", sub:"Remove ads & support this project",
                      action:()=>{ setShowSideMenu(false); setPayDone(false); setDonateAmt(1); setBillingCycle("monthly"); setShowDonate(true); } },
                    { icon:"📱",  label:"More Apps",          sub:"Explore our other apps" },
                    { icon:"🔒",  label:"Privacy Policy",     sub:"How we handle your data",
                      action:()=>{ window.open(`${WEBSITE}privacy-policy`,"_blank"); } },
                  ].map(item=>(
                    <div
                      key={item.label}
                      onClick={item.action || (()=>setShowSideMenu(false))}
                      style={{
                        display:"flex", alignItems:"center", gap:14,
                        padding:"13px 16px",
                        borderBottom: darkTheme ? "1px solid rgba(255,255,255,0.05)" : "1px solid rgba(139,60,0,0.07)",
                        cursor:"pointer",
                        transition:"background 0.2s",
                      }}
                      onMouseOver={e=>e.currentTarget.style.background= darkTheme ? "rgba(255,255,255,0.05)" : "rgba(13,92,46,0.06)"}
                      onMouseOut={e=>e.currentTarget.style.background="transparent"}
                    >
                      <span style={{ fontSize:24, minWidth:30, textAlign:"center" }}>{item.icon}</span>
                      <div>
                        <div style={{ color: darkTheme ? "#e0c97a" : "#3a1e00", fontSize:14, fontWeight:600 }}>{item.label}</div>
                        <div style={{ color: darkTheme ? "#888" : "#7a5020", fontSize:10.5, marginTop:1 }}>{item.sub}</div>
                      </div>
                    </div>
                  ))}

                  {/* Notification & Qibla — 2 responsive buttons */}
                  <div style={{ display:"flex", gap:10, padding:"10px 16px 4px" }}>
                    {/* Notification */}
                    <button onClick={()=>{ if("Notification" in window){ Notification.requestPermission().then(p=>{ if(p==="granted") new Notification("Quran Reminder","{ body:'Time to read Quran 📖' }"); }); } setShowSideMenu(false); }} style={{
                      flex:1, padding:"12px 8px",
                      borderRadius:14, border:"1.5px solid rgba(13,92,46,0.2)",
                      background:"linear-gradient(135deg,rgba(13,92,46,0.08),rgba(10,122,64,0.05))",
                      cursor:"pointer", transition:"all 0.2s",
                      display:"flex", flexDirection:"column", alignItems:"center", gap:6,
                    }}
                      onMouseOver={e=>e.currentTarget.style.background="rgba(13,92,46,0.15)"}
                      onMouseOut={e=>e.currentTarget.style.background="linear-gradient(135deg,rgba(13,92,46,0.08),rgba(10,122,64,0.05))"}
                    >
                      <span style={{ fontSize:28 }}>🔔</span>
                      <div style={{ color: darkTheme ? "#7ddc9a" : "#3a1e00", fontSize:12, fontWeight:700 }}>Notifications</div>
                      <div style={{ color: darkTheme ? "#888" : "#7a5020", fontSize:9.5, textAlign:"center", lineHeight:1.4 }}>Daily Quran reminders</div>
                    </button>

                    {/* Qibla Direction */}
                    <button onClick={()=>{
                      setShowSideMenu(false);
                      setShowQibla(true);
                      setQiblaLoading(true);
                      setQiblaData(null);
                      if(!navigator.geolocation){ setQiblaLoading(false); setQiblaData({error:"Location not supported on this device."}); return; }
                      navigator.geolocation.getCurrentPosition(pos=>{
                        const lat=pos.coords.latitude, lng=pos.coords.longitude;
                        const mLat=21.3891, mLng=39.8579;
                        const dLng=(mLng-lng)*Math.PI/180;
                        const lat1=lat*Math.PI/180, lat2=mLat*Math.PI/180;
                        const y=Math.sin(dLng)*Math.cos(lat2);
                        const x=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLng);
                        const bearing=Math.round(((Math.atan2(y,x)*180/Math.PI)+360)%360);
                        const dist=Math.round(6371*Math.acos(Math.min(1,Math.sin(lat1)*Math.sin(lat2)+Math.cos(lat1)*Math.cos(lat2)*Math.cos(dLng))));
                        setQiblaData({ lat:lat.toFixed(4), lng:lng.toFixed(4), bearing, dist });
                        setCompassAngle(bearing);
                        setQiblaLoading(false);
                      }, err=>{ setQiblaLoading(false); setQiblaData({error:"Could not get location. Please allow location access."}); });
                    }} style={{
                      flex:1, padding:"12px 8px",
                      borderRadius:14, border:"1.5px solid rgba(13,92,46,0.2)",
                      background:"linear-gradient(135deg,rgba(13,92,46,0.08),rgba(10,122,64,0.05))",
                      cursor:"pointer", transition:"all 0.2s",
                      display:"flex", flexDirection:"column", alignItems:"center", gap:6,
                    }}
                      onMouseOver={e=>e.currentTarget.style.background="rgba(13,92,46,0.15)"}
                      onMouseOut={e=>e.currentTarget.style.background="linear-gradient(135deg,rgba(13,92,46,0.08),rgba(10,122,64,0.05))"}
                    >
                      <span style={{ fontSize:28 }}>🧭</span>
                      <div style={{ color: darkTheme ? "#7ddc9a" : "#3a1e00", fontSize:12, fontWeight:700 }}>Qibla Direction</div>
                      <div style={{ color: darkTheme ? "#888" : "#7a5020", fontSize:9.5, textAlign:"center", lineHeight:1.4 }}>Find direction of Makkah</div>
                    </button>
                  </div>

                  {/* Black / White Theme Toggle — responsive */}
                  <div style={{
                    margin:"10px 16px 4px",
                    padding:"12px",
                    border:"1.5px solid rgba(139,60,0,0.15)",
                    borderRadius:14,
                    background: darkTheme ? "#1a1a1a" : "#f5f5f5",
                    transition:"all 0.3s",
                  }}>
                    <div style={{ color: darkTheme ? "#eee" : "#3a1e00", fontSize:12, fontWeight:700, marginBottom:8, display:"flex", alignItems:"center", gap:6 }}>
                      🎨 App Theme
                    </div>
                    <div style={{ display:"flex", gap:8 }}>
                      {/* White */}
                      <button onClick={()=>setDarkTheme(false)} style={{
                        flex:1, padding:"8px 6px",
                        borderRadius:10,
                        border: !darkTheme ? "2px solid #0a7a40" : "2px solid rgba(0,0,0,0.1)",
                        background:"#ffffff",
                        cursor:"pointer", transition:"all 0.2s",
                        display:"flex", alignItems:"center", justifyContent:"center", gap:6,
                        boxShadow: !darkTheme ? "0 2px 10px rgba(10,122,64,0.25)" : "none",
                      }}>
                        <span style={{ fontSize:16 }}>☀️</span>
                        <div style={{ textAlign:"left" }}>
                          <div style={{ fontSize:11, fontWeight:700, color:"#3a1e00" }}>White</div>
                          {!darkTheme && <div style={{ fontSize:8.5, color:"#0a7a40", fontWeight:600 }}>✓ Active</div>}
                        </div>
                      </button>
                      {/* Black */}
                      <button onClick={()=>setDarkTheme(true)} style={{
                        flex:1, padding:"8px 6px",
                        borderRadius:10,
                        border: darkTheme ? "2px solid #25d366" : "2px solid rgba(255,255,255,0.1)",
                        background:"#1a1a1a",
                        cursor:"pointer", transition:"all 0.2s",
                        display:"flex", alignItems:"center", justifyContent:"center", gap:6,
                        boxShadow: darkTheme ? "0 2px 10px rgba(37,211,102,0.25)" : "none",
                      }}>
                        <span style={{ fontSize:16 }}>🌙</span>
                        <div style={{ textAlign:"left" }}>
                          <div style={{ fontSize:11, fontWeight:700, color:"#ffffff" }}>Black</div>
                          {darkTheme && <div style={{ fontSize:8.5, color:"#25d366", fontWeight:600 }}>✓ Active</div>}
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* WhatsApp button */}
                  <a
                    href={`https://wa.me/${WA_NUMBER}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display:"flex", alignItems:"center", gap:12,
                      margin:"12px 16px 4px",
                      background:"linear-gradient(135deg,#25d366,#128c7e)",
                      color:"white", borderRadius:12, padding:"13px 16px",
                      textDecoration:"none",
                      boxShadow:"0 4px 14px rgba(37,211,102,0.35)",
                    }}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    <div>
                      <div style={{ fontSize:14, fontWeight:800 }}>WhatsApp Us</div>
                      <div style={{ fontSize:10.5, opacity:0.85 }}>+92 355 6906940</div>
                    </div>
                  </a>
                </div>

                {/* Drawer footer */}
                <div style={{
                  padding:"12px 16px",
                  borderTop: darkTheme ? "1px solid rgba(255,255,255,0.07)" : "1px solid rgba(139,60,0,0.1)",
                  textAlign:"center",
                  color: darkTheme ? "#555" : "#7a5020", fontSize:10,
                }}>
                  16 Lines Tajweedi Quran v1.0
                </div>
              </div>
            </>
          )}

          {/* ── Settings Panel ── */}
          {showSettings && (
            <>
              <div onClick={()=>setShowSettings(false)} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.6)",zIndex:300,backdropFilter:"blur(3px)" }}/>
              <div style={{ position:"fixed",bottom:0,left:0,right:0,maxHeight:"70vh",borderRadius:"20px 20px 0 0",background:darkTheme?"linear-gradient(180deg,#0f0f0f,#1a1a1a)":"linear-gradient(180deg,#fff8f0,#fdf0e0)",zIndex:301,overflowY:"auto",boxShadow:"0 -8px 32px rgba(0,0,0,0.3)",padding:"0 0 24px" }}>
                <div style={{ background:"linear-gradient(135deg,#0a4a22,#0d6e33)",padding:"16px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",borderRadius:"20px 20px 0 0" }}>
                  <div style={{ color:"white",fontSize:16,fontWeight:800 }}>⚙️ Settings</div>
                  <button onClick={()=>setShowSettings(false)} style={{ background:"rgba(255,255,255,0.15)",border:"none",color:"white",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:16 }}>✕</button>
                </div>
                <div style={{ padding:"16px 20px",display:"flex",flexDirection:"column",gap:16 }}>
                  <div>
                    <div style={{ color:darkTheme?"#aaa":"#7a5020",fontSize:11,fontWeight:700,marginBottom:10,textTransform:"uppercase",letterSpacing:0.8 }}>🎨 App Theme</div>
                    <div style={{ display:"flex",gap:10 }}>
                      <button onClick={()=>setDarkTheme(false)} style={{ flex:1,padding:"14px 8px",borderRadius:14,border:!darkTheme?"2px solid #0a7a40":darkTheme?"2px solid rgba(255,255,255,0.1)":"2px solid rgba(0,0,0,0.1)",background:darkTheme?"#2a2a2a":"#ffffff",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:6,boxShadow:!darkTheme?"0 2px 12px rgba(10,122,64,0.3)":"none" }}>
                        <span style={{ fontSize:28 }}>☀️</span>
                        <div style={{ fontSize:13,fontWeight:700,color:darkTheme?"#ccc":"#2a1500" }}>White</div>
                        {!darkTheme&&<div style={{ fontSize:9.5,color:"#0a7a40",fontWeight:700 }}>✓ Active</div>}
                      </button>
                      <button onClick={()=>setDarkTheme(true)} style={{ flex:1,padding:"14px 8px",borderRadius:14,border:darkTheme?"2px solid #25d366":"2px solid rgba(0,0,0,0.1)",background:"#111111",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:6,boxShadow:darkTheme?"0 2px 12px rgba(37,211,102,0.3)":"none" }}>
                        <span style={{ fontSize:28 }}>🌙</span>
                        <div style={{ fontSize:13,fontWeight:700,color:"#ffffff" }}>Black</div>
                        {darkTheme&&<div style={{ fontSize:9.5,color:"#25d366",fontWeight:700 }}>✓ Active</div>}
                      </button>
                    </div>
                  </div>
                  <div style={{ borderTop:darkTheme?"1px solid rgba(255,255,255,0.07)":"1px solid rgba(139,60,0,0.1)" }}/>
                  <div style={{ textAlign:"center",padding:"8px 0" }}>
                    <div style={{ fontSize:24,marginBottom:6 }}>🔧</div>
                    <div style={{ color:darkTheme?"#888":"#7a5020",fontSize:12 }}>More settings coming soon</div>
                  </div>
                </div>
              </div>
            </>
          )}

        </div>
      )}

      {/* ── READING SCREEN ── */}
      {screen === "reading" && (
        <div
          ref={containerRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          style={{
            height:"100vh", overflow:"hidden",
            background:"#ffffff",
            display:"flex", flexDirection:"column",
            fontFamily:"'Georgia',serif", position:"relative",
          }}
        >
      {/* ── Page content — FULL SCREEN or SPLIT with translation ── */}
      <div style={{
        flex:1, minHeight:0,
        position:"relative",
        background:"#ffffff",
        overflow:"hidden",
        display:"flex",
        flexDirection:"column",
      }}>
        {/* Quran page image — full size always, translation overlays on top */}
        <div style={{
          flex:"1",
          position:"relative",
          overflow:"hidden",
          background:"#ffffff",
        }}>
          {QURAN_PAGES[currentPage] ? (
            <img
              src={QURAN_PAGES[currentPage]}
              alt={"Quran Page "+currentPage}
              style={{
                width:"100%", height:"100%",
                objectFit:"fill",
                display:"block",
                userSelect:"none",
                filter: darkTheme ? "invert(1) sepia(0.2) brightness(0.85)" : "none",
                transition:"filter 0.3s, transform 0.2s",
                transform: lensActive
                  ? `scale(2.5) translate(${(50-lensPos.x)*0.3}%, ${(50-lensPos.y)*0.3}%)`
                  : "scale(1)",
                transformOrigin:`${lensPos.x}% ${lensPos.y}%`,
              }}
              draggable={false}
            />
          ) : (
            <div style={{
              height:"100%",
              display:"flex", flexDirection:"column",
              alignItems:"center", justifyContent:"center",
              background:"#ffffff",
              padding:"30px 20px",
            }}>
              <div style={{ fontSize:48, marginBottom:16, opacity:0.4 }}>📖</div>
              <div style={{ color:"rgba(74,0,128,0.5)", fontSize:15, fontWeight:700, textAlign:"center", marginBottom:8 }}>
                Page {currentPage}
              </div>
              <div style={{ padding:"14px 18px", background:"rgba(155,77,202,0.08)", border:"1.5px dashed rgba(155,77,202,0.25)", borderRadius:14, textAlign:"center", color:"rgba(155,77,202,0.6)", fontSize:12, lineHeight:1.7 }}>
                📄 Page image will be added soon<br/>
                <span style={{fontSize:10,opacity:0.7}}>← Swipe left or right to navigate pages →</span>
              </div>
            </div>
          )}

          {/* ── Floating back button ── */}
          <button onClick={()=>setScreen("home")} style={{ position:"absolute", top:10, left:10, background:"rgba(0,0,0,0.35)", border:"none", width:36, height:36, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", zIndex:20, backdropFilter:"blur(4px)", transition:"background 0.2s" }}
            onMouseOver={e=>e.currentTarget.style.background="rgba(0,0,0,0.55)"}
            onMouseOut={e=>e.currentTarget.style.background="rgba(0,0,0,0.35)"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
          </button>

          {/* ── Translation overlay panel ── */}
          {selectedLang && (
            <div style={{
              position:"absolute",
              left:0, right:0,
              // half = bottom 50%, full = entire area
              top: transView==="full" ? 0 : "50%",
              bottom:0,
              display:"flex", flexDirection:"column",
              background: darkTheme ? "rgba(15,20,40,0.97)" : "rgba(240,234,248,0.97)",
              borderTop:"2px solid rgba(155,77,202,0.4)",
              backdropFilter:"blur(8px)",
              zIndex:15,
              transition:"top 0.3s ease",
            }}>
              {/* Translation header bar */}
              <div style={{
                display:"flex", alignItems:"center", justifyContent:"space-between",
                padding:"6px 12px",
                background: darkTheme ? "rgba(18,16,58,0.98)" : "#e8dff5",
                borderBottom:"1px solid rgba(155,77,202,0.2)",
                flexShrink:0,
              }}>
                {/* Language name — top */}
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <span style={{ fontSize:20 }}>{TRANSLATIONS.find(t=>t.id===selectedLang)?.flag}</span>
                  <div>
                    <div style={{ color:"#c97ef5", fontSize:13, fontWeight:800 }}>
                      {TRANSLATIONS.find(t=>t.id===selectedLang)?.label}
                    </div>
                    <div style={{ color:"rgba(155,77,202,0.55)", fontSize:10 }}>
                      {TRANSLATIONS.find(t=>t.id===selectedLang)?.native}
                    </div>
                  </div>
                </div>
                {/* Controls */}
                <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                  {/* Half / Full toggle */}
                  <button onClick={()=>setTransView(transView==="half"?"full":"half")} style={{ background:"rgba(155,77,202,0.15)", border:"1px solid rgba(155,77,202,0.3)", borderRadius:8, padding:"4px 10px", cursor:"pointer", color:"#c97ef5", fontSize:10, fontWeight:700, display:"flex", alignItems:"center", gap:4 }}>
                    {transView==="half" ? (
                      <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg> Full</>
                    ) : (
                      <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/></svg> Half</>
                    )}
                  </button>
                  {/* Close */}
                  <button onClick={()=>{setLang(null);setTransView("half");showFooterTemporarily(3000);}} style={{ background:"rgba(220,50,50,0.1)", border:"1px solid rgba(220,50,50,0.25)", color:"rgba(255,100,100,0.8)", borderRadius:8, padding:"4px 8px", cursor:"pointer", fontSize:10, fontWeight:700 }}>✕</button>
                </div>
              </div>

              {/* Translation content */}
              <div style={{ flex:1, overflowY:"auto", padding:"14px", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
                <div style={{ padding:"16px 18px", background:"rgba(155,77,202,0.08)", border:"1.5px dashed rgba(155,77,202,0.25)", borderRadius:14, textAlign:"center", color:"rgba(155,77,202,0.6)", fontSize:12, lineHeight:1.8 }}>
                  <div style={{ fontSize:28, marginBottom:8 }}>🌍</div>
                  <div style={{ fontWeight:700, fontSize:13, color:"#9b4dca", marginBottom:6 }}>
                    {TRANSLATIONS.find(t=>t.id===selectedLang)?.label} Translation
                  </div>
                  <span style={{ background:"rgba(255,180,0,0.12)", border:"1px solid rgba(255,180,0,0.3)", color:"rgba(255,200,0,0.9)", borderRadius:6, padding:"3px 10px", fontSize:10, fontWeight:700 }}>
                    🕐 Coming Soon
                  </span>
                  <div style={{ marginTop:10, fontSize:10.5, color:"rgba(155,77,202,0.5)" }}>
                    Translation for {TRANSLATIONS.find(t=>t.id===selectedLang)?.label} will appear here.<br/>We are working on it.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Audio Mini Player (shows when reciter selected) ── */}
      {isPlaying && (
        <div style={{
          background:"linear-gradient(135deg,#0f1f2e,#0a1520)",
          borderTop:"1px solid rgba(155,77,202,0.25)",
          padding:"8px 16px",
          display:"flex", alignItems:"center", gap:10,
          flexShrink:0, zIndex:99,
        }}>
          {/* Reciter info */}
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ color:"#c97ef5", fontSize:11.5, fontWeight:700, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
              🎙 {selectedReciter.name}
            </div>
            <div style={{ color:"rgba(155,77,202,0.5)", fontSize:9.5, marginTop:1 }}>
              Page {currentPage} • {selectedReciter.style}
            </div>
          </div>
          {/* Controls */}
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            {/* RTL: ◀ = اگلا صفحہ (next) */}
            <button onClick={()=>setCurrentPage(p=>Math.min(549,p+1))} style={{ background:"rgba(155,77,202,0.12)", border:"none", borderRadius:"50%", width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#c97ef5" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5" stroke="currentColor" strokeWidth="2" fill="none"/></svg>
            </button>
            <button onClick={()=>setIsPlaying(p=>!p)} style={{ background:"linear-gradient(135deg,#9b4dca,#6b21a8)", border:"none", borderRadius:"50%", width:40, height:40, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"white", boxShadow:"0 3px 12px rgba(155,77,202,0.4)" }}>
              {isPlaying
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              }
            </button>
            {/* RTL: ▶ = پچھلا صفحہ (prev) */}
            <button onClick={()=>setCurrentPage(p=>Math.max(1,p-1))} style={{ background:"rgba(155,77,202,0.12)", border:"none", borderRadius:"50%", width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#c97ef5" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" fill="none"/></svg>
            </button>
            {/* ✕ Close audio player → footer comes back */}
            <button onClick={()=>{ setIsPlaying(false); showFooterTemporarily(3000); }} style={{ background:"rgba(220,50,50,0.12)", border:"1px solid rgba(220,50,50,0.3)", borderRadius:"50%", width:30, height:30, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"rgba(255,100,100,0.8)", marginLeft:4 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
      )}

      {/* ── Translation Ayah Nav bar — icon only, RTL ── */}
      {selectedLang && (
        <div style={{
          background:"linear-gradient(135deg,#0f1f2e,#0a1520)",
          borderTop:"1px solid rgba(155,77,202,0.2)",
          padding:"7px 20px",
          display:"flex", alignItems:"center", justifyContent:"center",
          gap:24, flexShrink:0, zIndex:99,
        }}>
          {/* ◀ Next ayah (RTL) */}
          <button onClick={()=>setCurrentPage(p=>Math.min(549,p+1))}
            style={{ background:"rgba(155,77,202,0.15)", border:"1px solid rgba(155,77,202,0.3)", borderRadius:"50%", width:38, height:38, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#c97ef5" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>

          {/* Page counter */}
          <div style={{ color:"rgba(155,77,202,0.7)", fontSize:12, fontWeight:700, minWidth:60, textAlign:"center" }}>
            {currentPage} / 549
          </div>

          {/* ▶ Prev ayah (RTL) */}
          <button onClick={()=>setCurrentPage(p=>Math.max(1,p-1))}
            style={{ background:"rgba(155,77,202,0.15)", border:"1px solid rgba(155,77,202,0.3)", borderRadius:"50%", width:38, height:38, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#c97ef5" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>
      )}

      {/* ── Bottom Nav (auto-hides 2s after last tap) ── */}
      <div style={{
        position:"absolute", left:0, right:0, bottom:0,
        background:"rgba(255,255,255,0.97)",
        borderTop:"1px solid rgba(0,120,60,0.2)",
        backdropFilter:"blur(20px)",
        display:"flex",justifyContent:"space-around",alignItems:"center",
        padding:"8px 4px 16px", zIndex:100,
        transform: ((footerVisible && !isPlaying && !selectedLang) || (!isPlaying && !selectedLang && (showMenu || showTrans || showAudio || showBM || showMore || showDonate)))
          ? "translateY(0)" : "translateY(100%)",
        opacity: ((footerVisible && !isPlaying && !selectedLang) || (!isPlaying && !selectedLang && (showMenu || showTrans || showAudio || showBM || showMore || showDonate))) ? 1 : 0,
        transition: "transform 0.35s ease, opacity 0.35s ease",
        pointerEvents: ((footerVisible && !isPlaying && !selectedLang) || (!isPlaying && !selectedLang && (showMenu || showTrans || showAudio || showBM || showMore || showDonate))) ? "auto" : "none",
        boxShadow:"0 -2px 16px rgba(0,0,0,0.1)",
      }}>
        {[
          { icon:<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>, label:"Go To",      action:()=>{closeAll();setShowMenu(!showMenu);} },
          { icon:<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>, label:"Translation", action:()=>{closeAll();setShowTrans(!showTrans);} },
          { icon:<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>, label:"Audio",       action:()=>{closeAll();setShowAudio(!showAudio);} },
          { icon:<BookmarkIcon size={21} filled={bookmarks.length>0} color={bookmarks.length>0?"#e91e8c":"#0a7a40"}/>, label: bookmarks.length>0 ? `Saved (${bookmarks.length})` : "Bookmarks", action:()=>{closeAll();setShowBM(!showBM);} },
          { icon:<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>, label:"More",        action:()=>{closeAll();setShowMore(!showMore);} },
        ].map(btn=>(
          <button key={btn.label} onClick={btn.action} style={{
            background:"none", border:"none", cursor:"pointer",
            display:"flex", flexDirection:"column", alignItems:"center", gap:4,
            padding:"5px 12px", borderRadius:12,
            transition:"all 0.2s",
            color:"#0a7a40",
          }}
            onMouseOver={e=>{
              e.currentTarget.style.color="#0d5c2e";
              e.currentTarget.style.background="rgba(13,92,46,0.1)";
            }}
            onMouseOut={e=>{
              e.currentTarget.style.color="#0a7a40";
              e.currentTarget.style.background="none";
            }}
          >
            {btn.icon}
            <span style={{ fontSize:8.5, letterSpacing:0.3, fontWeight:600 }}>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* ── Floating Magnifier Glass ── */}
      {/* ── Magnifier Lens + Zoom Effect ── */}
      <div onPointerDown={onPD} onPointerMove={onPM} onPointerUp={onPU}
        style={{
          position:"absolute",
          left:`${lensPos.x}%`, top:`${lensPos.y}%`,
          transform:"translate(-50%,-50%)",
          width:70, height:70, borderRadius:"50%",
          cursor:dragging?"grabbing":"grab",
          zIndex:55, touchAction:"none",
          transition:dragging?"none":"background 0.25s, border-color 0.25s, box-shadow 0.25s",
          backdropFilter: isPageBookmarked()
            ? "brightness(1.4) saturate(1.5) contrast(1.15)"
            : "brightness(1.15) saturate(1.1)",
          background: isPageBookmarked()
            ? "rgba(233,30,140,0.1)"
            : "rgba(255,255,255,0.03)",
          border: isPageBookmarked()
            ? "2px solid rgba(233,30,140,0.9)"
            : "2px solid rgba(255,255,255,0.5)",
          boxShadow: isPageBookmarked()
            ? "0 0 0 3px rgba(233,30,140,0.2), 0 4px 18px rgba(233,30,140,0.5)"
            : "0 0 0 2px rgba(255,255,255,0.15), 0 4px 16px rgba(0,0,0,0.5)",
          overflow:"hidden",
        }}
      >
        {/* Fully transparent — no inner elements */}
      </div>

      {/* Bookmark text label — below magnifier, not on top */}
      {isPageBookmarked() && (
        <div style={{
          position:"absolute",
          left:`${lensPos.x}%`,
          top:`${Math.min(92, lensPos.y + 8)}%`,
          transform:"translate(-50%, 0)",
          background:"rgba(233,30,140,0.88)",
          color:"white", fontSize:10, fontWeight:700,
          padding:"3px 10px", borderRadius:20,
          pointerEvents:"none", zIndex:56,
          whiteSpace:"nowrap",
          boxShadow:"0 2px 8px rgba(233,30,140,0.4)",
        }}>
          Bookmarked
        </div>
      )}

      {/* Bookmark Toast — 2s then fades, magnifier stays pink */}
      {bookmarkToast && (
        <div style={{
          position:"absolute", bottom:90, left:"50%",
          transform:"translateX(-50%)",
          background: bookmarkToast.type==="save"
            ? "linear-gradient(135deg,rgba(233,30,140,0.95),rgba(180,20,110,0.95))"
            : "rgba(50,50,50,0.92)",
          color:"white", borderRadius:16,
          padding:"12px 22px", zIndex:200,
          textAlign:"center", pointerEvents:"none",
          boxShadow:"0 6px 24px rgba(0,0,0,0.4)",
          opacity: bookmarkToastVisible ? 1 : 0,
          transition:"opacity 0.4s ease",
        }}>
          <div style={{ fontSize:15, fontWeight:800 }}>
            {bookmarkToast.type==="save" ? "✅ Page Saved" : "🔖 Removed"}
          </div>
          <div style={{ fontSize:11, opacity:0.85, marginTop:3 }}>{bookmarkToast.sub}</div>
        </div>
      )}

      {/* ══ PANELS ══════════════════════════════════════════════ */}

      {/* GO TO Panel */}
      {showMenu && (
        <Panel title="Go To" onClose={()=>setShowMenu(false)}>
          <div style={{ display:"flex",gap:7,marginBottom:16 }}>
            {[{id:"sura",label:"Surah"},{id:"juzz",label:"Juzz"},{id:"manzil",label:"Manzil"},{id:"page",label:"Page"}].map(tab=>(
              <button key={tab.id} onClick={()=>setMenuTab(tab.id)} style={{
                flex:1,padding:"8px 2px",borderRadius:10,fontSize:12,
                background:menuTab===tab.id?"linear-gradient(135deg,#9b4dca,#6b21a8)":"rgba(255,255,255,0.05)",
                border:menuTab===tab.id?"none":"1px solid rgba(155,77,202,0.22)",
                color:menuTab===tab.id?"white":"#c97ef5",cursor:"pointer",fontWeight:menuTab===tab.id?700:400,
              }}>{tab.label}</button>
            ))}
          </div>
          {menuTab==="sura" && (
            <div style={{ maxHeight:330,overflowY:"auto" }}>
              {SURAS.map(s=>(
                <div key={s.number} onClick={()=>{setActiveSura(s);setCurrentPage(s.page);setShowMenu(false);}} style={{
                  display:"flex",alignItems:"center",gap:12,padding:"11px 8px",
                  borderBottom:"1px solid rgba(155,77,202,0.08)",cursor:"pointer",borderRadius:8,
                  background:activeSura.number===s.number?"rgba(155,77,202,0.12)":"transparent",
                }}>
                  <div style={{ width:30,height:30,borderRadius:"50%",background:"linear-gradient(135deg,#9b4dca,#6b21a8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"white",fontWeight:800,flexShrink:0 }}>{s.number}</div>
                  <div style={{ flex:1 }}><div style={{ color:"#c97ef5",fontSize:14,fontWeight:600 }}>{s.english}</div><div style={{ color:purpleFade,fontSize:10 }}>{s.ayahs} verses • Juzz {s.juzz} • Page {s.page}</div></div>
                  <div style={{ color:"#c97ef5",fontSize:17,direction:"rtl" }}>{s.name}</div>
                </div>
              ))}
            </div>
          )}
          {menuTab==="juzz" && (
            <div style={{ maxHeight:330,overflowY:"auto" }}>
              {[
                { j:1,  ar:"الم",                   name:"Alif Lam Meem"              },
                { j:2,  ar:"سَيَقُولُ",              name:"Sayaqool"                   },
                { j:3,  ar:"تِلْكَ الرُّسُلُ",       name:"Tilkar Rusul"               },
                { j:4,  ar:"لَنْ تَنَالُوا",          name:"Lan Tanaloo"                },
                { j:5,  ar:"وَالْمُحْصَنَاتُ",        name:"Wal Muhsanat"               },
                { j:6,  ar:"لَا يُحِبُّ اللَّهُ",     name:"La Yuhibbullah"             },
                { j:7,  ar:"وَإِذَا سَمِعُوا",        name:"Wa Iza Samiu"               },
                { j:8,  ar:"وَلَوْ أَنَّنَا",          name:"Wa Lau Annana"              },
                { j:9,  ar:"قَالَ الْمَلَأُ",          name:"Qalal Malao"                },
                { j:10, ar:"وَاعْلَمُوا",              name:"Wa'lamu"                    },
                { j:11, ar:"يَعْتَذِرُونَ",            name:"Ya'taziroon"                },
                { j:12, ar:"وَمَا مِنْ دَابَّةٍ",       name:"Wa Mamin Da'abba"          },
                { j:13, ar:"وَمَا أُبَرِّئُ",           name:"Wa Ma Ubari'u"             },
                { j:14, ar:"رُبَمَا",                  name:"Rubama"                     },
                { j:15, ar:"سُبْحَانَ الَّذِي",         name:"Subhanal Lazi"             },
                { j:16, ar:"قَالَ أَلَمْ",              name:"Qal Alam"                  },
                { j:17, ar:"اقْتَرَبَ لِلنَّاسِ",       name:"Iqtaraba Linnas"           },
                { j:18, ar:"قَدْ أَفْلَحَ",             name:"Qadd Aflaha"               },
                { j:19, ar:"وَقَالَ الَّذِينَ",          name:"Wa Qalallazina"            },
                { j:20, ar:"أَمَّنْ خَلَقَ",             name:"Amman Khalaqa"             },
                { j:21, ar:"اتْلُ مَا أُوحِيَ",          name:"Otlu Ma Oohi"             },
                { j:22, ar:"وَمَنْ يَقْنُتْ",            name:"Wa Manyaqnut"              },
                { j:23, ar:"وَمَا لِيَ",                name:"Wa Mali"                   },
                { j:24, ar:"فَمَنْ أَظْلَمُ",            name:"Faman Azlamu"              },
                { j:25, ar:"إِلَيْهِ يُرَدُّ",           name:"Ilahe Yuraddu"             },
                { j:26, ar:"حم",                      name:"Ha'Meem"                    },
                { j:27, ar:"قَالَ فَمَا خَطْبُكُمْ",     name:"Qala Fama Khatbukum"      },
                { j:28, ar:"قَدْ سَمِعَ اللَّهُ",        name:"Qadd Sami'allah"          },
                { j:29, ar:"تَبَارَكَ الَّذِي",           name:"Tabarakallazi"             },
                { j:30, ar:"عَمَّ",                    name:"Amma"                      },
              ].map(({j,ar,name})=>(
                <div key={j} onClick={()=>{setCurrentPage(Math.ceil(j*20.1-19));setShowMenu(false);}} style={{
                  padding:"10px 12px",
                  borderBottom:"1px solid rgba(155,77,202,0.08)",
                  cursor:"pointer",
                  display:"flex", alignItems:"center", justifyContent:"space-between",
                  borderRadius:8,
                  transition:"background 0.2s",
                }}
                  onMouseOver={e=>e.currentTarget.style.background="rgba(155,77,202,0.07)"}
                  onMouseOut={e=>e.currentTarget.style.background="transparent"}
                >
                  {/* Left: number + English name */}
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <div style={{
                        width:26, height:26, borderRadius:"50%",
                        background:"linear-gradient(135deg,#9b4dca,#6b21a8)",
                        display:"flex", alignItems:"center", justifyContent:"center",
                        fontSize:10, color:"white", fontWeight:800, flexShrink:0,
                      }}>{j}</div>
                      <span style={{ color:"#c97ef5", fontWeight:600, fontSize:13 }}>{name}</span>
                    </div>
                    <div style={{ color:purpleFade, fontSize:10, marginTop:2, paddingLeft:34 }}>
                      Page {Math.ceil(j*20.1-19)}–{Math.min(549,Math.ceil(j*20.1))}
                    </div>
                  </div>
                  {/* Right: Arabic name */}
                  <div style={{
                    direction:"rtl", color:"#c97ef5",
                    fontSize:17, fontFamily:"'Scheherazade New','Amiri',serif",
                    fontWeight:700,
                  }}>{ar}</div>
                </div>
              ))}
            </div>
          )}
          {menuTab==="manzil" && (
            <div style={{ maxHeight:330,overflowY:"auto" }}>
              <div style={{ color:purpleFade,fontSize:11,marginBottom:12,padding:"0 4px",lineHeight:1.6 }}>
                The Quran is divided into 7 Manzils for completing recitation in one week.
              </div>
              {[
                { num:1, suras:"Al-Fatihah (1) – An-Nisa (4)",      arabic:"الفاتحة – النساء",      pages:"1–76",   juzz:"1–3",  ayahs:613  },
                { num:2, suras:"Al-Maidah (5) – At-Tawbah (9)",     arabic:"المائدة – التوبة",      pages:"107–187",juzz:"6–10", ayahs:701  },
                { num:3, suras:"Yunus (10) – An-Nahl (16)",         arabic:"يونس – النحل",          pages:"208–269",juzz:"11–13",ayahs:621  },
                { num:4, suras:"Al-Israa (17) – Al-Furqan (25)",    arabic:"الإسراء – الفرقان",     pages:"282–359",juzz:"15–18",ayahs:690  },
                { num:5, suras:"Ash-Shuara (26) – Ya-Sin (36)",     arabic:"الشعراء – يس",          pages:"367–445",juzz:"19–22",ayahs:681  },
                { num:6, suras:"As-Saffat (37) – Al-Hujurat (49)", arabic:"الصافات – الحجرات",    pages:"446–518",juzz:"23–26",ayahs:739  },
                { num:7, suras:"Qaf (50) – An-Nas (114)",          arabic:"ق – الناس",             pages:"520–549",juzz:"26–30",ayahs:544  },
              ].map(m=>(
                <div key={m.num}
                  onClick={()=>{ setCurrentPage(parseInt(m.pages.split("–")[0])); setShowMenu(false); }}
                  style={{
                    padding:"13px 10px", marginBottom:4,
                    borderBottom:"1px solid rgba(155,77,202,0.08)",
                    cursor:"pointer", borderRadius:10,
                    background:"rgba(155,77,202,0.04)",
                    transition:"background 0.2s",
                  }}
                  onMouseOver={e=>e.currentTarget.style.background="rgba(155,77,202,0.12)"}
                  onMouseOut={e=>e.currentTarget.style.background="rgba(155,77,202,0.04)"}
                >
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:5 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <div style={{
                        width:32, height:32, borderRadius:"50%",
                        background:"linear-gradient(135deg,#9b4dca,#6b21a8)",
                        display:"flex", alignItems:"center", justifyContent:"center",
                        fontSize:13, color:"white", fontWeight:800, flexShrink:0,
                      }}>{m.num}</div>
                      <div>
                        <div style={{ color:"#c97ef5", fontSize:14, fontWeight:700 }}>Manzil {m.num}</div>
                        <div style={{ color:purpleFade, fontSize:10 }}>Juzz {m.juzz} • {m.ayahs} ayahs</div>
                      </div>
                    </div>
                    <div style={{ color:"#c97ef5", fontSize:13, direction:"rtl", textAlign:"right" }}>{m.arabic}</div>
                  </div>
                  <div style={{ color:purpleFade, fontSize:10.5, paddingLeft:42 }}>{m.suras}</div>
                  <div style={{ color:purpleFade, fontSize:10, paddingLeft:42, marginTop:2 }}>Pages {m.pages}</div>
                </div>
              ))}
            </div>
          )}
          {menuTab==="page" && (
            <div style={{ padding:"8px 0" }}>
              <div style={{ color:purpleFade,fontSize:12,marginBottom:10 }}>Total pages: 549</div>
              <div style={{ display:"flex",gap:10,alignItems:"center",marginBottom:14 }}>
                <div style={{ flex:1, position:"relative" }}>
                  <input
                    type="number" min={1} max={549}
                    value={currentPage}
                    onChange={e=>{
                      const v=Number(e.target.value);
                      if(e.target.value==="") return;
                      setCurrentPage(Math.max(1,Math.min(549,v)));
                    }}
                    onFocus={e=>e.target.select()}
                    style={{ width:"100%",boxSizing:"border-box",padding:"10px 36px 10px 14px",borderRadius:10,fontSize:15,background:"rgba(255,255,255,0.07)",border:"1px solid rgba(155,77,202,0.3)",color:"#c97ef5",outline:"none",textAlign:"center" }}
                    placeholder="Page number..."
                  />
                  <button
                    onClick={()=>setCurrentPage(1)}
                    style={{ position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"rgba(155,77,202,0.2)",border:"none",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#c97ef5",fontSize:12,fontWeight:700 }}
                  >✕</button>
                </div>
                <button onClick={()=>setShowMenu(false)} style={{ padding:"10px 18px",borderRadius:10,fontSize:13,background:"linear-gradient(135deg,#9b4dca,#6b21a8)",border:"none",color:"white",cursor:"pointer",fontWeight:700 }}>Go</button>
              </div>
              <input type="range" min={1} max={549} value={currentPage} onChange={e=>setCurrentPage(Number(e.target.value))} style={{ width:"100%",accentColor:"#9b4dca" }}/>
              <div style={{ textAlign:"center",color:"#c97ef5",fontSize:13,marginTop:8 }}>Page {currentPage} of 549</div>
            </div>
          )}
        </Panel>
      )}

      {/* TRANSLATION Panel */}
      {showTrans && (
        <Panel title="Translation" onClose={()=>{setShowTrans(false);setTransSearch("");}}>

          {/* COMING SOON Banner */}
          <div style={{ background:"linear-gradient(135deg,rgba(155,77,202,0.25),rgba(107,33,168,0.15))",border:"1px solid rgba(155,77,202,0.4)",borderRadius:14,padding:"14px 16px",marginBottom:14,textAlign:"center" }}>
            <div style={{ fontSize:28,marginBottom:6 }}>🕐</div>
            <div style={{ color:"#c97ef5",fontSize:18,fontWeight:800,marginBottom:4 }}>COMING SOON</div>
            <div style={{ color:"rgba(155,77,202,0.7)",fontSize:11,lineHeight:1.6 }}>Translations are being added.<br/>Select your language — it will be ready soon!</div>
          </div>

          {/* Currently selected */}
          {selectedLang && (
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 12px",background:"linear-gradient(135deg,rgba(155,77,202,0.2),rgba(107,33,168,0.1))",borderRadius:12,marginBottom:12,border:"1px solid rgba(155,77,202,0.3)" }}>
              <div>
                <div style={{ color:"rgba(155,77,202,0.6)",fontSize:9.5,marginBottom:2 }}>Currently Selected</div>
                <div style={{ color:"#c97ef5",fontSize:15,fontWeight:700 }}>
                  {TRANSLATIONS.find(t=>t.id===selectedLang)?.flag} {TRANSLATIONS.find(t=>t.id===selectedLang)?.label}
                  <span style={{ color:"rgba(155,77,202,0.6)",fontSize:11,fontWeight:400,marginLeft:6 }}>
                    ({TRANSLATIONS.find(t=>t.id===selectedLang)?.native})
                  </span>
                </div>
              </div>
              <button onClick={()=>{setLang(null);setShowTrans(false);setTransSearch("");}} style={{ background:"rgba(220,50,50,0.12)",border:"1px solid rgba(220,50,50,0.3)",color:"rgba(255,100,100,0.8)",borderRadius:8,padding:"5px 10px",cursor:"pointer",fontSize:11,fontWeight:600 }}>
                ✕ Remove
              </button>
            </div>
          )}

          {/* Search box */}
          <div style={{ position:"relative",marginBottom:12 }}>
            <div style={{ position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"rgba(155,77,202,0.5)",fontSize:14,pointerEvents:"none" }}>🔍</div>
            <input
              type="text"
              placeholder="Search language..."
              value={transSearch}
              onChange={e=>setTransSearch(e.target.value)}
              style={{
                width:"100%",padding:"9px 12px 9px 32px",
                borderRadius:10,fontSize:13,
                background:"rgba(255,255,255,0.06)",
                border:"1.5px solid rgba(155,77,202,0.25)",
                color:"#c97ef5",outline:"none",
                boxSizing:"border-box",
              }}
            />
            {transSearch && (
              <button onClick={()=>setTransSearch("")} style={{ position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"rgba(155,77,202,0.5)",cursor:"pointer",fontSize:14,padding:2 }}>✕</button>
            )}
          </div>

          {/* Available languages */}
          {(() => {
            const q = transSearch.toLowerCase();
            const avail = TRANSLATIONS.filter(t=>t.available && (t.label.toLowerCase().includes(q)||t.native.toLowerCase().includes(q)));
            const soon  = TRANSLATIONS.filter(t=>!t.available && (t.label.toLowerCase().includes(q)||t.native.toLowerCase().includes(q)));
            return (
              <>
                {avail.length > 0 && (
                  <>
                    <div style={{ color:"rgba(37,211,102,0.7)",fontSize:9.5,fontWeight:700,letterSpacing:0.8,marginBottom:6 }}>✅ AVAILABLE</div>
                    <div style={{ display:"flex",flexDirection:"column",gap:5,marginBottom:14 }}>
                      {avail.map(t=>{
                        const sel = selectedLang===t.id;
                        return (
                          <div key={t.id} onClick={()=>{setLang(t.id);setShowTrans(false);setTransSearch("");setIsPlaying(false);}} style={{
                            display:"flex",alignItems:"center",gap:12,padding:"11px 12px",
                            borderRadius:12,cursor:"pointer",
                            background: sel ? "linear-gradient(135deg,rgba(155,77,202,0.3),rgba(107,33,168,0.2))" : "rgba(255,255,255,0.04)",
                            border: sel ? "1.5px solid rgba(155,77,202,0.5)" : "1px solid rgba(255,255,255,0.07)",
                            transition:"all 0.2s",
                          }}
                            onMouseOver={e=>{ if(!sel) e.currentTarget.style.background="rgba(155,77,202,0.1)"; }}
                            onMouseOut={e=>{ if(!sel) e.currentTarget.style.background="rgba(255,255,255,0.04)"; }}
                          >
                            <span style={{ fontSize:22,lineHeight:1 }}>{t.flag}</span>
                            <div style={{ flex:1 }}>
                              <div style={{ color: sel?"#e0b8ff":"#c97ef5",fontSize:14,fontWeight: sel?700:500 }}>{t.label}</div>
                              <div style={{ color:"rgba(155,77,202,0.5)",fontSize:10.5 }}>{t.native}</div>
                            </div>
                            {sel && <div style={{ background:"linear-gradient(135deg,#9b4dca,#6b21a8)",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",color:"white",fontSize:12,fontWeight:800 }}>✓</div>}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                {soon.length > 0 && (
                  <>
                    <div style={{ color:"rgba(155,77,202,0.45)",fontSize:9.5,fontWeight:700,letterSpacing:0.8,marginBottom:6 }}>🕐 COMING SOON</div>
                    <div style={{ display:"flex",flexDirection:"column",gap:5 }}>
                      {soon.map(t=>(
                        <div key={t.id} style={{
                          display:"flex",alignItems:"center",gap:12,padding:"10px 12px",
                          borderRadius:12,opacity:0.6,
                          background:"rgba(255,255,255,0.02)",
                          border:"1px dashed rgba(155,77,202,0.18)",
                        }}>
                          <span style={{ fontSize:22,lineHeight:1,filter:"grayscale(0.4)" }}>{t.flag}</span>
                          <div style={{ flex:1 }}>
                            <div style={{ color:"rgba(155,77,202,0.7)",fontSize:13.5 }}>{t.label}</div>
                            <div style={{ color:"rgba(155,77,202,0.4)",fontSize:10 }}>{t.native}</div>
                          </div>
                          <span style={{ background:"rgba(255,180,0,0.12)",border:"1px solid rgba(255,180,0,0.3)",color:"rgba(255,180,0,0.8)",borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700 }}>SOON</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {avail.length===0 && soon.length===0 && (
                  <div style={{ textAlign:"center",color:"rgba(155,77,202,0.4)",padding:"20px 0",fontSize:13 }}>No results for "{transSearch}"</div>
                )}
              </>
            );
          })()}
        </Panel>
      )}

      {/* AUDIO Panel */}
      {showAudio && (
        <Panel title="Audio Reciter" onClose={()=>{setShowAudio(false);setAudioSearch("");}}>

          {/* COMING SOON Banner */}
          <div style={{ background:"linear-gradient(135deg,rgba(155,77,202,0.25),rgba(107,33,168,0.15))",border:"1px solid rgba(155,77,202,0.4)",borderRadius:14,padding:"14px 16px",marginBottom:14,textAlign:"center" }}>
            <div style={{ fontSize:28,marginBottom:6 }}>🎙</div>
            <div style={{ color:"#c97ef5",fontSize:18,fontWeight:800,marginBottom:4 }}>COMING SOON</div>
            <div style={{ color:"rgba(155,77,202,0.7)",fontSize:11,lineHeight:1.6 }}>Audio recitations are being recorded.<br/>Select your reciter — audio will be available soon!</div>
          </div>          {/* Currently selected */}
          <div style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 12px",background:"linear-gradient(135deg,rgba(155,77,202,0.2),rgba(107,33,168,0.1))",borderRadius:12,marginBottom:12,border:"1px solid rgba(155,77,202,0.3)" }}>
            <div style={{ width:40,height:40,borderRadius:"50%",background:"linear-gradient(135deg,#9b4dca,#6b21a8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>🎵</div>
            <div style={{ flex:1 }}>
              <div style={{ color:"rgba(155,77,202,0.6)",fontSize:9.5,marginBottom:1 }}>Now Playing</div>
              <div style={{ color:"#c97ef5",fontSize:14,fontWeight:700 }}>{selectedReciter.name}</div>
              <div style={{ color:"rgba(155,77,202,0.5)",fontSize:10 }}>{selectedReciter.style}</div>
            </div>
            <div style={{ background:"rgba(37,211,102,0.15)",border:"1px solid rgba(37,211,102,0.3)",borderRadius:6,padding:"3px 8px" }}>
              <span style={{ color:"#25d366",fontSize:9.5,fontWeight:700 }}>▶ Active</span>
            </div>
          </div>

          {/* Search */}
          <div style={{ position:"relative",marginBottom:12 }}>
            <div style={{ position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"rgba(155,77,202,0.5)",fontSize:14,pointerEvents:"none" }}>🔍</div>
            <input
              type="text"
              placeholder="Search reciter..."
              value={audioSearch}
              onChange={e=>setAudioSearch(e.target.value)}
              style={{
                width:"100%",padding:"9px 12px 9px 32px",
                borderRadius:10,fontSize:13,
                background:"rgba(255,255,255,0.06)",
                border:"1.5px solid rgba(155,77,202,0.25)",
                color:"#c97ef5",outline:"none",
                boxSizing:"border-box",
              }}
            />
            {audioSearch && (
              <button onClick={()=>setAudioSearch("")} style={{ position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"rgba(155,77,202,0.5)",cursor:"pointer",fontSize:14,padding:2 }}>✕</button>
            )}
          </div>

          {/* Available reciters */}
          {(() => {
            const q = audioSearch.toLowerCase();
            const avail = RECITERS.filter(r=>r.available && r.name.toLowerCase().includes(q));
            const soon  = RECITERS.filter(r=>!r.available && r.name.toLowerCase().includes(q));
            return (
              <>
                {avail.length > 0 && (
                  <>
                    <div style={{ color:"rgba(37,211,102,0.7)",fontSize:9.5,fontWeight:700,letterSpacing:0.8,marginBottom:6 }}>✅ AVAILABLE</div>
                    <div style={{ display:"flex",flexDirection:"column",gap:5,marginBottom:14 }}>
                      {avail.map(r=>{
                        const sel = selectedReciter.id===r.id;
                        return (
                          <div key={r.id} onClick={()=>{setReciter(r);setIsPlaying(true);setShowAudio(false);setAudioSearch("");setLang(null);setTransView("half");}} style={{
                            display:"flex",alignItems:"center",gap:12,padding:"11px 12px",
                            borderRadius:12,cursor:"pointer",
                            background: sel ? "linear-gradient(135deg,rgba(155,77,202,0.3),rgba(107,33,168,0.2))" : "rgba(255,255,255,0.04)",
                            border: sel ? "1.5px solid rgba(155,77,202,0.5)" : "1px solid rgba(255,255,255,0.07)",
                            transition:"all 0.2s",
                          }}
                            onMouseOver={e=>{ if(!sel) e.currentTarget.style.background="rgba(155,77,202,0.1)"; }}
                            onMouseOut={e=>{ if(!sel) e.currentTarget.style.background="rgba(255,255,255,0.04)"; }}
                          >
                            <div style={{ width:42,height:42,borderRadius:"50%",background: sel?"linear-gradient(135deg,#9b4dca,#6b21a8)":"rgba(155,77,202,0.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>
                              {sel?"🎵":"🎙"}
                            </div>
                            <div style={{ flex:1 }}>
                              <div style={{ color: sel?"#e0b8ff":"#c97ef5",fontSize:13.5,fontWeight: sel?700:500 }}>{r.name}</div>
                              <div style={{ color:"rgba(155,77,202,0.45)",fontSize:10,marginTop:1 }}>{r.style}</div>
                            </div>
                            <span style={{ background:"rgba(255,180,0,0.12)",border:"1px solid rgba(255,180,0,0.3)",color:"rgba(255,180,0,0.8)",borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700,marginRight:sel?4:0 }}>SOON</span>
                            {sel && <div style={{ background:"linear-gradient(135deg,#9b4dca,#6b21a8)",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",color:"white",fontSize:12,fontWeight:800 }}>✓</div>}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                {soon.length > 0 && (
                  <>
                    <div style={{ color:"rgba(155,77,202,0.45)",fontSize:9.5,fontWeight:700,letterSpacing:0.8,marginBottom:6 }}>🕐 COMING SOON</div>
                    <div style={{ display:"flex",flexDirection:"column",gap:5 }}>
                      {soon.map(r=>(
                        <div key={r.id} style={{
                          display:"flex",alignItems:"center",gap:12,padding:"10px 12px",
                          borderRadius:12,opacity:0.55,
                          background:"rgba(255,255,255,0.02)",
                          border:"1px dashed rgba(155,77,202,0.18)",
                        }}>
                          <div style={{ width:40,height:40,borderRadius:"50%",background:"rgba(155,77,202,0.06)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>🎙</div>
                          <div style={{ flex:1 }}>
                            <div style={{ color:"rgba(155,77,202,0.65)",fontSize:13 }}>{r.name}</div>
                            <div style={{ color:"rgba(155,77,202,0.35)",fontSize:10 }}>{r.style}</div>
                          </div>
                          <span style={{ background:"rgba(255,180,0,0.12)",border:"1px solid rgba(255,180,0,0.3)",color:"rgba(255,180,0,0.8)",borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700 }}>SOON</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {avail.length===0 && soon.length===0 && (
                  <div style={{ textAlign:"center",color:"rgba(155,77,202,0.4)",padding:"20px 0",fontSize:13 }}>No results for "{audioSearch}"</div>
                )}
              </>
            );
          })()}
        </Panel>
      )}

      {/* BOOKMARKS Panel */}
      {showBM && (
        <Panel title="Saved Pages" onClose={()=>setShowBM(false)}>
          {bookmarks.length===0 ? (
            <div style={{ textAlign:"center", padding:"36px 16px" }}>
              <div style={{ fontSize:48, marginBottom:16 }}>🔖</div>
              <div style={{ color:"#c97ef5", fontSize:15, fontWeight:700, marginBottom:8 }}>No Pages Saved</div>
              <div style={{ color:purpleFade, fontSize:12, lineHeight:1.7 }}>
                Drag the magnifier glass to any word on the page, then <strong>click</strong> it to save the page.
              </div>
            </div>
          ) : (
            <div>
              {/* Header count */}
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12, padding:"0 2px" }}>
                <div style={{ color:purpleFade, fontSize:11 }}>
                  {bookmarks.length} page{bookmarks.length>1?"s":""} saved
                </div>
                <button onClick={()=>setBookmarks([])}
                  style={{ background:"rgba(255,80,80,0.08)", border:"1px solid rgba(255,80,80,0.2)", borderRadius:8, padding:"3px 10px", color:"rgba(255,100,100,0.7)", fontSize:10, cursor:"pointer", fontWeight:600 }}>
                  Clear All
                </button>
              </div>

              {/* Saved pages list */}
              {bookmarks.map(bm=>{
                const isPage = bm.startsWith("page:");
                if(isPage){
                  const parts = bm.split(":");
                  const pg = Number(parts[1]);
                  const s = getSurahForPage(pg);
                  const juzz = getJuzzForPage(pg);
                  return (
                    <div key={bm}
                      onClick={()=>{ setCurrentPage(pg); setShowBM(false); }}
                      style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 10px", marginBottom:6, background:"rgba(233,30,140,0.06)", border:"1px solid rgba(233,30,140,0.18)", borderRadius:12, cursor:"pointer", transition:"background 0.2s" }}
                      onMouseOver={e=>e.currentTarget.style.background="rgba(233,30,140,0.12)"}
                      onMouseOut={e=>e.currentTarget.style.background="rgba(233,30,140,0.06)"}
                    >
                      {/* Pink page icon */}
                      <div style={{ width:44, height:44, borderRadius:10, background:"linear-gradient(135deg,rgba(233,30,140,0.2),rgba(233,30,140,0.1))", border:"1px solid rgba(233,30,140,0.3)", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                        <div style={{ color:"#e91e8c", fontSize:11, fontWeight:800 }}>P</div>
                        <div style={{ color:"#e91e8c", fontSize:14, fontWeight:900, lineHeight:1 }}>{pg}</div>
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ color:"#f1f5f9", fontSize:13, fontWeight:700 }}>Page {pg}</div>
                        <div style={{ color:"rgba(233,30,140,0.8)", fontSize:10, marginTop:2 }}>
                          {s.english} • {s.name}
                        </div>
                        <div style={{ color:"#475569", fontSize:10, marginTop:1 }}>
                          Juzz {juzz}
                        </div>
                      </div>
                      <div style={{ color:"rgba(233,30,140,0.5)", fontSize:18, flexShrink:0 }}>›</div>
                      <button
                        onClick={e=>{ e.stopPropagation(); setBookmarks(p=>p.filter(b=>b!==bm)); }}
                        style={{ background:"rgba(255,80,80,0.08)", border:"none", borderRadius:"50%", width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"rgba(255,100,100,0.6)", flexShrink:0, fontSize:14 }}>
                        🗑
                      </button>
                    </div>
                  );
                }
                // Ayah bookmarks
                const [sn,an]=bm.split(":").map(Number);
                const s=SURAS.find(x=>x.number===sn);
                return (
                  <div key={bm}
                    onClick={()=>{ if(s){setCurrentPage(s.page);} setShowBM(false); }}
                    style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 10px", marginBottom:6, background:"rgba(155,77,202,0.06)", border:"1px solid rgba(155,77,202,0.18)", borderRadius:12, cursor:"pointer" }}>
                    <div style={{ width:44, height:44, borderRadius:10, background:"rgba(155,77,202,0.15)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      <div style={{ color:"#c97ef5", fontSize:20 }}>🔖</div>
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ color:"#f1f5f9", fontSize:13, fontWeight:700 }}>{s?.english} — Verse {an}</div>
                      <div style={{ color:purpleFade, fontSize:10, marginTop:2 }}>{s?.name} • Juzz {s?.juzz}</div>
                    </div>
                    <button onClick={e=>{ e.stopPropagation(); setBookmarks(p=>p.filter(b=>b!==bm)); }}
                      style={{ background:"rgba(255,80,80,0.08)", border:"none", borderRadius:"50%", width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"rgba(255,100,100,0.6)", fontSize:14 }}>
                      🗑
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}

      {/* MORE Panel */}
      {showMore && (
        <Panel title="More" onClose={()=>setShowMore(false)}>
          {[
            { icon:"⚙️",            label:"Settings",               sub:"Font size, theme, display options",      action:()=>setShowMore(false),  wa:false },
            { icon:<WAIcon size={22}/>, label:"Join Online Class",   sub:"Learn Quran with expert instructors",    action:()=>window.open(`https://wa.me/${WA_NUMBER}`,"_blank"), wa:true },
            { icon:"🌐",            label:"Visit Website",           sub:"quranlearninginstitute.com",             action:()=>window.open(WEBSITE,"_blank"), wa:false },
          ].map(item=>(
            <div key={item.label} onClick={item.action} style={{
              display:"flex",alignItems:"center",gap:16,padding:"14px 10px",
              borderBottom:"1px solid rgba(155,77,202,0.08)",cursor:"pointer",borderRadius:10,
              background:item.wa?"linear-gradient(135deg,rgba(37,211,102,0.08),rgba(18,140,126,0.05))":"transparent",
              transition:"background 0.2s",
            }}
              onMouseOver={e=>e.currentTarget.style.background=item.wa?"rgba(37,211,102,0.15)":"rgba(155,77,202,0.08)"}
              onMouseOut={e=>e.currentTarget.style.background=item.wa?"linear-gradient(135deg,rgba(37,211,102,0.08),rgba(18,140,126,0.05))":"transparent"}
            >
              <span style={{ fontSize:item.wa?24:26,minWidth:28,display:"flex",alignItems:"center",justifyContent:"center" }}>{item.icon}</span>
              <div>
                <div style={{ color:item.wa?"#25d366":"#c97ef5",fontSize:15,fontWeight:600 }}>{item.label}</div>
                <div style={{ color:purpleFade,fontSize:11 }}>{item.sub}</div>
              </div>
            </div>
          ))}

          {/* Stop Ads & Support — combined, opens same donate flow */}
          <div onClick={()=>{ setShowMore(false); setPayDone(false); setDonateAmt(1); setBillingCycle("monthly"); setShowDonate(true); }} style={{
            display:"flex",alignItems:"center",gap:16,padding:"14px 10px",
            borderBottom:"1px solid rgba(155,77,202,0.08)",cursor:"pointer",borderRadius:10,
            background:"linear-gradient(135deg,rgba(155,77,202,0.1),rgba(107,33,168,0.06))",
            transition:"background 0.2s",
          }}
            onMouseOver={e=>e.currentTarget.style.background="rgba(155,77,202,0.18)"}
            onMouseOut={e=>e.currentTarget.style.background="linear-gradient(135deg,rgba(155,77,202,0.1),rgba(107,33,168,0.06))"}
          >
            <span style={{ fontSize:24, minWidth:28, textAlign:"center" }}>🚫💝</span>
            <div>
              <div style={{ color:"#c97ef5",fontSize:15,fontWeight:700 }}>Stop Ads / Support</div>
              <div style={{ color:purpleFade,fontSize:11 }}>Remove ads &amp; help keep this project running</div>
            </div>
          </div>
        </Panel>
      )}

    </div>
      )}

    {/* ── Shared Donate Modal (works from reading screen too) ── */}
    {showDonate && (
      <>
        <div onClick={()=>{setShowDonate(false);setPayDone(false);}} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:400,backdropFilter:"blur(5px)" }}/>
        <div style={{
          position:"fixed", left:"50%", top:"50%",
          transform:"translate(-50%,-50%)",
          width:"92%", maxWidth:340,
          background:"linear-gradient(160deg,#1a0a2e,#0e0618)",
          border:"1.5px solid rgba(155,77,202,0.45)",
          borderRadius:22,
          padding:"18px 16px 20px",
          zIndex:401,
          boxShadow:"0 20px 60px rgba(0,0,0,0.8)",
          animation:"slideUp 0.28s cubic-bezier(.22,1,.36,1)",
        }}>
          <button onClick={()=>{setShowDonate(false);setPayDone(false);}} style={{ position:"absolute",top:10,right:12,background:"rgba(155,77,202,0.18)",border:"none",color:"#c97ef5",width:28,height:28,borderRadius:"50%",cursor:"pointer",fontSize:14 }}>✕</button>

          {!payDone ? <>

            {/* ── Header ── */}
            <div style={{ textAlign:"center", marginBottom:12 }}>
              <div style={{ fontSize:24, marginBottom:4 }}>📖 💝</div>
              <div style={{ color:"#c97ef5", fontSize:15, fontWeight:800 }}>Support This Quran App</div>
              <div style={{ color:"rgba(200,160,255,0.65)", fontSize:10, marginTop:4, lineHeight:1.5 }}>
                Help us keep the Quran app free for everyone.<br/>
                ☁️ Server costs &nbsp;🚀 New features &nbsp;🛠️ Maintenance &nbsp;📖 Islamic resources
              </div>
            </div>

            {/* ── Supporter badge ── */}
            <div style={{ background:"rgba(37,211,102,0.1)", border:"1px solid rgba(37,211,102,0.25)", borderRadius:8, padding:"6px 10px", marginBottom:12, textAlign:"center" }}>
              <span style={{ color:"#25d366", fontSize:10, fontWeight:600 }}>
                ✅ Supporters see no ads &nbsp;•&nbsp; ✅ All features remain free for everyone
              </span>
            </div>

            {/* ── Monthly / Yearly toggle ── */}
            <div style={{ display:"flex", gap:7, marginBottom:12 }}>
              {[
                { id:"monthly", label:"📅 Monthly" },
                { id:"yearly",  label:"📆 Yearly", hint:"Save 20%" },
              ].map(c=>(
                <button key={c.id} onClick={()=>{ setBillingCycle(c.id); setDonateAmt(c.id==="monthly"?1:12); }} style={{
                  flex:1, padding:"8px 6px", borderRadius:10, border:"none", cursor:"pointer",
                  background: billingCycle===c.id ? "linear-gradient(135deg,#9b4dca,#6b21a8)" : "rgba(155,77,202,0.12)",
                  color: billingCycle===c.id ? "white" : "#c97ef5",
                  fontWeight: billingCycle===c.id ? 800 : 500,
                  fontSize:12,
                  boxShadow: billingCycle===c.id ? "0 3px 12px rgba(155,77,202,0.35)" : "none",
                  transition:"all 0.2s",
                }}>
                  {c.label}
                  {c.hint && <span style={{ display:"block", fontSize:8.5, opacity:0.8, marginTop:1 }}>{c.hint}</span>}
                </button>
              ))}
            </div>

            {/* ── Amount grid ── */}
            <div style={{ color:"rgba(155,77,202,0.7)", fontSize:10, fontWeight:600, marginBottom:6 }}>
              Select Amount
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:7, marginBottom:14 }}>
              {(billingCycle==="monthly"
                ? [1, 5, 10, 50, 100, 1000]
                : [10, 48, 96, 480, 960, 9600]
              ).map(amt=>{
                const selected = donateAmt===amt;
                return (
                  <button key={amt} onClick={()=>setDonateAmt(amt)} style={{
                    padding:"10px 4px",
                    borderRadius:10, border:"none", cursor:"pointer",
                    background: selected ? "linear-gradient(135deg,#9b4dca,#6b21a8)" : "rgba(155,77,202,0.1)",
                    color: selected ? "white" : "#c97ef5",
                    fontWeight: selected ? 800 : 500,
                    fontSize:14,
                    boxShadow: selected ? "0 3px 12px rgba(155,77,202,0.4)" : "none",
                    transition:"all 0.2s",
                    position:"relative",
                  }}>
                    ${amt}
                    {selected && (
                      <div style={{ position:"absolute", top:-5, right:-4, width:16, height:16, borderRadius:"50%", background:"#25d366", display:"flex", alignItems:"center", justifyContent:"center", fontSize:9, color:"white", fontWeight:800 }}>✓</div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* ── Subscribe button (Google Play style) ── */}
            <button onClick={()=>{
              window.open(`https://wa.me/${WA_NUMBER}?text=I want to support the Quran app with $${donateAmt} ${billingCycle}. Please share the payment link.`,"_blank");
              setIsPaidSupporter(true);
              setPayDone(true);
              setFooterVisible(true);
            }} style={{
              width:"100%", padding:"13px 16px",
              background:"linear-gradient(135deg,#01875f,#00694d)",
              border:"none", borderRadius:14,
              color:"white", fontSize:14, fontWeight:800,
              cursor:"pointer",
              boxShadow:"0 4px 18px rgba(1,135,95,0.4)",
              display:"flex", alignItems:"center", justifyContent:"center", gap:9,
              transition:"opacity 0.2s",
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <path d="M3.18 23.76c.3.17.66.19.98.04L15.94 12 3.18.2c-.32-.15-.68-.13-.98.04A1 1 0 0 0 1.75 1v22c0 .36.19.69.43.76z"/>
                <path d="M18.38 14.06l-2.92-1.69L12.64 12l2.82-2.37 2.92-1.69 3.04 2.06c.87.59.87 1.81 0 2.4l-3.04 2.06z" opacity=".6"/>
              </svg>
              Subscribe ${donateAmt}/{billingCycle==="monthly"?"mo":"yr"} via Google Play
            </button>

            <div style={{ textAlign:"center", color:"rgba(155,77,202,0.3)", fontSize:8.5, marginTop:7 }}>
              Cancel anytime • Renews automatically • Secure via Google Play
            </div>

          </> : (
            <div style={{ textAlign:"center", padding:"8px 0" }}>
              <div style={{ fontSize:44, marginBottom:10 }}>✅</div>
              <div style={{ color:"#c97ef5", fontSize:16, fontWeight:800, marginBottom:6 }}>Thank You! 🌟</div>
              <div style={{ color:"rgba(155,77,202,0.7)", fontSize:11.5, lineHeight:1.7, marginBottom:14 }}>
                <strong style={{color:"#c97ef5"}}>${donateAmt}/{billingCycle==="monthly"?"month":"year"}</strong> subscription initiated!<br/>
                You are now a proud supporter. Ads have been removed. 🎉
              </div>
              <div style={{ padding:"10px 14px", background:"linear-gradient(135deg,rgba(155,77,202,0.15),rgba(107,33,168,0.08))", border:"1px solid rgba(155,77,202,0.3)", borderRadius:12, fontSize:11, color:"rgba(210,180,255,0.9)", lineHeight:1.7, textAlign:"left", marginBottom:14 }}>
                <div style={{ textAlign:"center", marginBottom:4 }}>💜</div>
                With your support, we'll keep this app <strong style={{color:"#c97ef5"}}>free for everyone</strong> and continue adding features.<br/>
                May Allah reward you abundantly. <strong style={{color:"#c97ef5"}}>Ameen.</strong> 🤲
              </div>
              <button onClick={()=>{setShowDonate(false);setPayDone(false);setDonateAmt(1);setBillingCycle("monthly");}} style={{ background:"linear-gradient(135deg,#9b4dca,#6b21a8)", border:"none", borderRadius:12, padding:"10px 28px", color:"white", fontSize:13, fontWeight:800, cursor:"pointer" }}>
                Close
              </button>
            </div>
          )}
        </div>
      </>
    )}

      {/* ══════════════════════════════════════
          🧭 QIBLA DIRECTION MODAL
      ══════════════════════════════════════ */}
      {showQibla && (
        <>
          <div onClick={()=>setShowQibla(false)} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",zIndex:4000,backdropFilter:"blur(6px)" }}/>
          <div style={{ position:"fixed",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:"92%",maxWidth:360,zIndex:4001,background:"linear-gradient(180deg,#0a1510,#0d1f18)",border:"1px solid rgba(16,185,129,0.3)",borderRadius:24,padding:"28px 24px",boxShadow:"0 20px 60px rgba(0,0,0,0.9)",textAlign:"center" }}>
            <button onClick={()=>setShowQibla(false)} style={{ position:"absolute",top:16,right:16,background:"rgba(255,255,255,0.08)",border:"none",color:"#94a3b8",width:30,height:30,borderRadius:"50%",cursor:"pointer",fontSize:14 }}>✕</button>
            <div style={{ fontSize:14,fontWeight:800,color:"#10b981",marginBottom:4,letterSpacing:1 }}>🧭 QIBLA DIRECTION</div>
            <div style={{ color:"#475569",fontSize:11,marginBottom:20 }}>Direction of Makkah Al-Mukarramah</div>

            {qiblaLoading && (
              <div style={{ padding:"30px 0" }}>
                <div style={{ fontSize:40,marginBottom:12,animation:"spin 1s linear infinite" }}>🧭</div>
                <div style={{ color:"#94a3b8",fontSize:13 }}>Getting your location...</div>
                <style>{"@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}"}</style>
              </div>
            )}

            {qiblaData && !qiblaData.error && (
              <div>
                {/* Compass Circle */}
                <div style={{ position:"relative",width:200,height:200,margin:"0 auto 20px" }}>
                  {/* Outer ring */}
                  <div style={{ position:"absolute",inset:0,borderRadius:"50%",border:"2px solid rgba(16,185,129,0.3)",background:"radial-gradient(circle,rgba(16,185,129,0.05),rgba(0,0,0,0.3))" }}/>
                  {/* Cardinal directions */}
                  {[{l:"N",d:0},{l:"E",d:90},{l:"S",d:180},{l:"W",d:270}].map(c=>(
                    <div key={c.l} style={{ position:"absolute",top:"50%",left:"50%",transform:`rotate(${c.d}deg) translateY(-88px) rotate(-${c.d}deg)`,marginLeft:-8,marginTop:-8,color:c.l==="N"?"#ef4444":"rgba(255,255,255,0.4)",fontSize:12,fontWeight:800,width:16,textAlign:"center" }}>{c.l}</div>
                  ))}
                  {/* Qibla needle */}
                  <div style={{ position:"absolute",top:"50%",left:"50%",transform:`translate(-50%,-50%) rotate(${compassAngle}deg)`,width:4,height:160,transformOrigin:"center center" }}>
                    <div style={{ width:4,height:"50%",background:"linear-gradient(180deg,#10b981,rgba(16,185,129,0.3))",borderRadius:"2px 2px 0 0",margin:"0 auto" }}/>
                    <div style={{ width:4,height:"50%",background:"rgba(239,68,68,0.4)",borderRadius:"0 0 2px 2px",margin:"0 auto" }}/>
                  </div>
                  {/* Kaaba icon center */}
                  <div style={{ position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",fontSize:22 }}>🕋</div>
                </div>

                {/* Info */}
                <div style={{ background:"rgba(16,185,129,0.08)",border:"1px solid rgba(16,185,129,0.2)",borderRadius:14,padding:"14px",marginBottom:12 }}>
                  <div style={{ color:"#10b981",fontSize:28,fontWeight:800,marginBottom:4 }}>{compassAngle}°</div>
                  <div style={{ color:"#f1f5f9",fontSize:13,fontWeight:600,marginBottom:2 }}>from North (clockwise)</div>
                  <div style={{ color:"#475569",fontSize:11 }}>Distance to Makkah: ~{qiblaData.dist.toLocaleString()} km</div>
                </div>

                <div style={{ background:"rgba(0,0,0,0.2)",borderRadius:10,padding:"10px",marginBottom:12 }}>
                  <div style={{ color:"#475569",fontSize:10,marginBottom:4 }}>YOUR LOCATION</div>
                  <div style={{ color:"#94a3b8",fontSize:11,fontFamily:"monospace" }}>Lat: {qiblaData.lat} | Lng: {qiblaData.lng}</div>
                </div>

                <div style={{ color:"rgba(16,185,129,0.6)",fontSize:10,lineHeight:1.6 }}>
                  Rotate your phone until the green needle points up — that is the Qibla direction.
                </div>
              </div>
            )}

            {qiblaData && qiblaData.error && (
              <div style={{ padding:"20px 0" }}>
                <div style={{ fontSize:36,marginBottom:12 }}>❌</div>
                <div style={{ color:"#ef4444",fontSize:13,marginBottom:12 }}>{qiblaData.error}</div>
                <button onClick={()=>{ setShowQibla(false); }} style={{ padding:"10px 24px",borderRadius:10,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:13,fontWeight:700,cursor:"pointer" }}>Close</button>
              </div>
            )}
          </div>
        </>
      )}


      {/* ══════════════════════════════════════
          🔐 SECRET ADMIN LOGIN — root level
          10 بار logo tap سے کھلتا ہے
      ══════════════════════════════════════ */}
      {showAdminLogin && (
        <>
          <div onClick={()=>setShowAdminLogin(false)} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",zIndex:5000,backdropFilter:"blur(8px)" }}/>
          <div style={{ position:"fixed",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:"92%",maxWidth:360,zIndex:5001,background:"linear-gradient(180deg,#0a0f1a,#111827)",border:"1px solid rgba(16,185,129,0.35)",borderRadius:24,padding:"28px 24px",boxShadow:"0 20px 60px rgba(0,0,0,0.9)" }}>
            <div style={{ textAlign:"center",marginBottom:24 }}>
              <div style={{ width:60,height:60,borderRadius:18,background:"linear-gradient(135deg,#0a4a22,#0d6e33)",margin:"0 auto 12px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,boxShadow:"0 6px 20px rgba(16,185,129,0.3)" }}>🔐</div>
              <div style={{ color:"#f1f5f9",fontSize:18,fontWeight:800 }}>Admin Access</div>
              <div style={{ color:"#475569",fontSize:12,marginTop:4 }}>Quran Learning Institute</div>
            </div>
            <div style={{ marginBottom:12 }}>
              <div style={{ color:"#94a3b8",fontSize:11,fontWeight:600,marginBottom:5 }}>Email</div>
              <input type="email" value={adminEmail} onChange={e=>setAdminEmail(e.target.value)}
                placeholder="admin@quranlearninginstitute.com"
                style={{ width:"100%",boxSizing:"border-box",padding:"11px 14px",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:10,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
            </div>
            <div style={{ marginBottom:16 }}>
              <div style={{ color:"#94a3b8",fontSize:11,fontWeight:600,marginBottom:5 }}>Password</div>
              <div style={{ position:"relative" }}>
                <input type={adminShowPw?"text":"password"} value={adminPass}
                  onChange={e=>setAdminPass(e.target.value)}
                  onKeyDown={e=>e.key==="Enter"&&tryAdminLogin()}
                  placeholder="••••••••"
                  style={{ width:"100%",boxSizing:"border-box",padding:"11px 42px 11px 14px",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:10,color:"#f1f5f9",fontSize:13,outline:"none" }}/>
                <button onClick={()=>setAdminShowPw(p=>!p)} style={{ position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"#475569",cursor:"pointer",fontSize:16 }}>
                  {adminShowPw?"🙈":"👁"}
                </button>
              </div>
            </div>
            {adminErr && <div style={{ color:"#ef4444",fontSize:12,textAlign:"center",marginBottom:12 }}>{adminErr}</div>}
            <button onClick={tryAdminLogin} style={{ width:"100%",padding:"12px",borderRadius:12,background:"linear-gradient(135deg,#10b981,#059669)",border:"none",color:"white",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:10 }}>
              🔐 Login
            </button>
            <button onClick={()=>setShowAdminLogin(false)} style={{ width:"100%",padding:"10px",borderRadius:12,background:"transparent",border:"1px solid rgba(255,255,255,0.1)",color:"#475569",fontSize:13,cursor:"pointer" }}>
              Cancel
            </button>
          </div>
        </>
      )}

      {/* ══════════════════════════════════════
          🛠️ ADMIN PANEL — root level
      ══════════════════════════════════════ */}
      {showAdminPanel && (
        <AdminPanel onClose={()=>setShowAdminPanel(false)}/>
      )}
    </div>
  );
}