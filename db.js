"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const ROOT_DIR = __dirname;
const IS_VERCEL = Boolean(process.env.VERCEL);
const STORAGE_ROOT = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : IS_VERCEL
    ? path.join(os.tmpdir(), "alnimr-contracting")
    : ROOT_DIR;
const DATA_DIR = path.join(STORAGE_ROOT, "data");
const UPLOADS_DIR = path.join(STORAGE_ROOT, "uploads", "projects");
const UPLOADS_MATERIALS_DIR = path.join(STORAGE_ROOT, "uploads", "materials");
const DB_PATH = path.join(DATA_DIR, "alnimr.db");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_MATERIALS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_auth (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    area TEXT NOT NULL,
    service TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'completed')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    area TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    icon_key TEXT NOT NULL DEFAULT 'design',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS faqs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL,
    price TEXT NOT NULL DEFAULT '',
    icon_key TEXT NOT NULL DEFAULT 'cement',
    image_url TEXT NOT NULL DEFAULT '',
    in_stock INTEGER NOT NULL DEFAULT 1,
    is_visible INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
`);

// ترقية آمنة لجدول الطلبات لإضافة نوع الطلب وقائمة المواد والعنوان التفصيلي
const orderCols = db.prepare("PRAGMA table_info(orders)").all().map((c) => c.name);
if (!orderCols.includes("order_type")) {
  db.exec("ALTER TABLE orders ADD COLUMN order_type TEXT NOT NULL DEFAULT 'service';");
}
if (!orderCols.includes("items_json")) {
  db.exec("ALTER TABLE orders ADD COLUMN items_json TEXT NOT NULL DEFAULT '[]';");
}
if (!orderCols.includes("admin_note")) {
  db.exec("ALTER TABLE orders ADD COLUMN admin_note TEXT NOT NULL DEFAULT '';");
}
if (!orderCols.includes("detailed_address")) {
  db.exec("ALTER TABLE orders ADD COLUMN detailed_address TEXT NOT NULL DEFAULT '';");
}

// ترقية آمنة لجدول المواد لدعم معرض الصور المتعدد والأنواع والقياسات
const matCols = db.prepare("PRAGMA table_info(materials)").all().map((c) => c.name);
if (!matCols.includes("images_json")) {
  db.exec("ALTER TABLE materials ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';");
}
if (!matCols.includes("variants_json")) {
  db.exec("ALTER TABLE materials ADD COLUMN variants_json TEXT NOT NULL DEFAULT '[]';");
}

const DEFAULT_MATERIAL_VARIANTS = {
  "إسمنت مقاوم": [
    { label: "مقاوم للأملاح — طن (20 كيس)", unit: "طن", price: "", in_stock: true },
    { label: "مقاوم للأملاح — كيس (50 كغم)", unit: "كيس", price: "", in_stock: true }
  ],
  "إسمنت عادي": [
    { label: "عادي بورتلاندي — طن (20 كيس)", unit: "طن", price: "", in_stock: true },
    { label: "عادي بورتلاندي — كيس (50 كغم)", unit: "كيس", price: "", in_stock: true }
  ],
  "رمل مغربل": [
    { label: "ناعم (لبخ وبناء)", unit: "متر مكعب", price: "", in_stock: true },
    { label: "خشن (صب وخرسانة)", unit: "متر مكعب", price: "", in_stock: true }
  ],
  "حصو مكسر": [
    { label: "تدرج 5–19 ملم (صب)", unit: "متر مكعب", price: "", in_stock: true },
    { label: "تدرج ناعم 5–14 ملم", unit: "متر مكعب", price: "", in_stock: true }
  ],
  "سبيس": [
    { label: "صنف B (حدل وأساسات)", unit: "متر مكعب", price: "", in_stock: true },
    { label: "صنف A", unit: "متر مكعب", price: "", in_stock: true }
  ],
  "شيش تسليح": [
    { label: "8 ملم (5/16 إنج)", unit: "طن", price: "", in_stock: true },
    { label: "10 ملم (3/8 إنج)", unit: "طن", price: "", in_stock: true },
    { label: "12 ملم (1/2 إنج)", unit: "طن", price: "", in_stock: true },
    { label: "16 ملم (5/8 إنج)", unit: "طن", price: "", in_stock: true },
    { label: "20 ملم (3/4 إنج)", unit: "طن", price: "", in_stock: true },
    { label: "25 ملم (1 إنج)", unit: "طن", price: "", in_stock: true }
  ],
  "أتاري": [
    { label: "15 × 20 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true },
    { label: "20 × 20 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true },
    { label: "20 × 25 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true },
    { label: "20 × 30 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true },
    { label: "20 × 40 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true },
    { label: "25 × 40 سم (8 ملم)", unit: "قطعة", price: "", in_stock: true }
  ],
  "طابوق": [
    { label: "جمهوري مثقب (24 × 11.5 × 7.5 سم)", unit: "قطعة", price: "", in_stock: true },
    { label: "مصمت عادي (24 × 11.5 × 7.5 سم)", unit: "قطعة", price: "", in_stock: true },
    { label: "جيري أبيض", unit: "قطعة", price: "", in_stock: true }
  ],
  "بلوك": [
    { label: "إسمنتي ثقيل 20 × 20 × 40 سم", unit: "قطعة", price: "", in_stock: true },
    { label: "إسمنتي قواطع 15 × 20 × 40 سم", unit: "قطعة", price: "", in_stock: true },
    { label: "إسمنتي 10 × 20 × 40 سم", unit: "قطعة", price: "", in_stock: true },
    { label: "ثرمستون عازل 20 × 25 × 60 سم", unit: "قطعة", price: "", in_stock: true }
  ],
  "جص وبورك": [
    { label: "جص أبيض فني", unit: "كيس", price: "", in_stock: true },
    { label: "بورك تشطيب ناعم", unit: "كيس", price: "", in_stock: true }
  ],
  "كاشي": [
    { label: "موزاييك 30 × 30 سم", unit: "متر مربع", price: "", in_stock: true },
    { label: "موزاييك 40 × 40 سم", unit: "متر مربع", price: "", in_stock: true },
    { label: "شتايكر أسطح 40 × 40 سم", unit: "متر مربع", price: "", in_stock: true }
  ],
  "سيراميك": [
    { label: "أرضيات 60 × 60 سم", unit: "متر مربع", price: "", in_stock: true },
    { label: "جدران ومطابخ 30 × 60 سم", unit: "متر مربع", price: "", in_stock: true },
    { label: "بورسلين 60 × 120 سم", unit: "متر مربع", price: "", in_stock: true }
  ]
};

function seedInitialData() {
  const serviceCount = db.prepare("SELECT COUNT(*) AS count FROM services").get().count;
  if (serviceCount === 0) {
    const insertService = db.prepare(
      "INSERT INTO services (icon_key, title, description, sort_order) VALUES (?, ?, ?, ?)"
    );
    const initialServices = [
      {
        icon_key: "design",
        title: "تصميم البيوت",
        description:
          "مخططات معمارية وتوزيع مساحات مدروس يناسب أرضك واحتياج عائلتك.\nواجهات عصرية ومجسمات ثلاثية الأبعاد توضح الشكل النهائي قبل التنفيذ.",
        sort_order: 1
      },
      {
        icon_key: "build",
        title: "البناء وتسليم المفتاح",
        description:
          "تنفيذ كامل من الأساسات والهيكل وحتى التشطيبات النهائية الجاهزة للسكن.\nالتزام بالمواصفات المتفق عليها في العقد وبجدول عمل واضح ومنظم.",
        sort_order: 2
      },
      {
        icon_key: "supervise",
        title: "الإشراف على التنفيذ",
        description:
          "متابعة ميدانية دقيقة لكل مرحلة لضمان مطابقة العمل للمخططات الهندسية.\nتدقيق جودة المواد والتنفيذ أولاً بأول لتفادي الأخطاء المكلفة.",
        sort_order: 3
      },
      {
        icon_key: "realestate",
        title: "العقارات بيع وشراء",
        description:
          "توفير وبيع وشراء الأراضي والبيوت السكنية في مختلف مناطق البصرة.\nمعاينة وتثبيت تفاصيل العقار بوضوح وموثوقية بين البائع والمشتري.",
        sort_order: 4
      }
    ];
    for (const s of initialServices) {
      insertService.run(s.icon_key, s.title, s.description, s.sort_order);
    }
  }

  const faqCount = db.prepare("SELECT COUNT(*) AS count FROM faqs").get().count;
  if (faqCount === 0) {
    const insertFaq = db.prepare(
      "INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)"
    );
    const initialFaqs = [
      {
        question: "شكد ياخذ التصميم وقت؟",
        answer:
          "تعتمد المدة على مساحة الأرض وتفاصيل المخطط المطلوب، ونحدد لك جدول الإنجاز الدقيق فور الاستشارة الأولية وتثبيت متطلبات البيت.",
        sort_order: 1
      },
      {
        question: "أگدر أعدّل على المخطط؟",
        answer:
          "نعم، نعرض عليك المسودة المعمارية وتوزيع المساحات لمراجعتها وإجراء التعديلات اللازمة بالاتفاق وياك قبل الاعتماد النهائي.",
        sort_order: 2
      },
      {
        question: "تشتغلون خارج البصرة؟",
        answer:
          "مركز عملنا الرئيسي في محافظة البصرة لكافة أعمال التصميم والبناء والإشراف، أما المشاريع خارج البصرة فيتم دراستها والاتفاق عليها حسب طبيعة وموقع المشروع.",
        sort_order: 3
      },
      {
        question: "شلون نبدي؟",
        answer:
          "أرسل تفاصيلك عبر نموذج التواصل بالأسفل مع ذكر المنطقة ومساحة الأرض ونوع الخدمة، وسيتواصل معك فريقنا لترتيب الاستشارة أو معاينة الأرض.",
        sort_order: 4
      }
    ];
    for (const f of initialFaqs) {
      insertFaq.run(f.question, f.answer, f.sort_order);
    }
  }

  const defaultSettings = {
    phone: "",
    whatsapp: "",
    address: "",
    working_hours: "",
    social_facebook: "",
    social_instagram: "",
    social_tiktok: "",
    social_youtube: "",
    promo_enabled: "true",
    promo_badge: "عرض خاص",
    promo_title: "عروض رأس السنة",
    promo_discount: "50%",
    promo_end_date: "5/1/2027",
    promo_price_before: "",
    promo_price_after: ""
  };

  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)"
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  // تحديث تاريخ العرض المختصر القديم تلقائياً إلى السنة الكاملة 5/1/2027
  db.prepare("UPDATE site_settings SET value = '5/1/2027' WHERE key = 'promo_end_date' AND value = '5/1'").run();

  // تنظيف أي قيم مؤقتة بصيغة [...] من الإعدادات أو الأسئلة الشائعة
  const cleanPlaceholderKeys = ["phone", "whatsapp", "address", "working_hours"];
  const clearSetting = db.prepare("UPDATE site_settings SET value = '' WHERE key = ? AND value LIKE '[%]'");
  for (const k of cleanPlaceholderKeys) {
    clearSetting.run(k);
  }

  const faqReplacements = [
    [
      "تعتمد المدة على مساحة الأرض ومتطلبات التصميم، وتُحدد المدة المتوقعة بالضبط عند الاستشارة الأولية ([مدة إنجاز التصميم]).",
      "تعتمد المدة على مساحة الأرض وتفاصيل المخطط المطلوب، ونحدد لك جدول الإنجاز الدقيق فور الاستشارة الأولية وتثبيت متطلبات البيت."
    ],
    [
      "نعم، نعرض عليك المسودة الأولية للمخطط وتوزيع المساحات لمراجعتها وتعديلها قبل الاعتماد النهائي ([تفاصيل التعديلات المتاحة قبل الاعتماد]).",
      "نعم، نعرض عليك المسودة المعمارية وتوزيع المساحات لمراجعتها وإجراء التعديلات اللازمة بالاتفاق وياك قبل الاعتماد النهائي."
    ],
    [
      "مركز عملنا الرئيسي هو محافظة البصرة، وبالنسبة لطلبات التصميم أو التنفيذ خارج المحافظة يتم الاتفاق حسب موقع المشروع ([نطاق العمل خارج البصرة]).",
      "مركز عملنا الرئيسي في محافظة البصرة لكافة أعمال التصميم والبناء والإشراف، أما المشاريع خارج البصرة فيتم دراستها والاتفاق عليها حسب طبيعة وموقع المشروع."
    ],
    [
      "تواصل ويانا عبر نموذج التواصل بالأسفل أو مباشرة على الواتساب مع ذكر المنطقة ومساحة الأرض ونوع الخدمة، ونرتب موعد الاستشارة أو المعاينة.",
      "أرسل تفاصيلك عبر نموذج التواصل بالأسفل مع ذكر المنطقة ومساحة الأرض ونوع الخدمة، وسيتواصل معك فريقنا لترتيب الاستشارة أو معاينة الأرض."
    ]
  ];
  const updateOldFaq = db.prepare("UPDATE faqs SET answer = ? WHERE answer = ?");
  for (const [oldAns, newAns] of faqReplacements) {
    updateOldFaq.run(newAns, oldAns);
  }

  const matCount = db.prepare("SELECT COUNT(*) AS count FROM materials").get().count;
  if (matCount === 0) {
    const insertMat = db.prepare(
      "INSERT INTO materials (name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order, created_at) VALUES (?, ?, ?, '', ?, '', '[]', ?, 1, 1, ?, ?)"
    );
    const now = new Date().toISOString();
    const initialMaterials = [
      { name: "إسمنت مقاوم", category: "الإسمنت والجص", unit: "طن", icon_key: "cement" },
      { name: "إسمنت عادي", category: "الإسمنت والجص", unit: "طن", icon_key: "cement" },
      { name: "رمل مغربل", category: "الرمل والحصو", unit: "متر مكعب", icon_key: "aggregate" },
      { name: "حصو مكسر", category: "الرمل والحصو", unit: "متر مكعب", icon_key: "aggregate" },
      { name: "سبيس", category: "الرمل والحصو", unit: "متر مكعب", icon_key: "aggregate" },
      { name: "شيش تسليح", category: "الحديد والتسليح", unit: "طن", icon_key: "rebar" },
      { name: "أتاري", category: "الحديد والتسليح", unit: "قطعة", icon_key: "stirrup" },
      { name: "طابوق", category: "الطابوق والبلوك", unit: "قطعة", icon_key: "brick" },
      { name: "بلوك", category: "الطابوق والبلوك", unit: "قطعة", icon_key: "block" },
      { name: "جص وبورك", category: "الإسمنت والجص", unit: "كيس", icon_key: "plaster" },
      { name: "كاشي", category: "الكاشي والسيراميك", unit: "متر مربع", icon_key: "tile" },
      { name: "سيراميك", category: "الكاشي والسيراميك", unit: "متر مربع", icon_key: "tile" }
    ];
    initialMaterials.forEach((m, idx) => {
      const variantsJson = JSON.stringify(DEFAULT_MATERIAL_VARIANTS[m.name] || []);
      insertMat.run(m.name, m.category, m.unit, m.icon_key, variantsJson, idx + 1, now);
    });
  } else {
    const existingMats = db.prepare("SELECT id, name, variants_json FROM materials").all();
    const backfillVariants = db.prepare("UPDATE materials SET variants_json = ? WHERE id = ?");
    for (const row of existingMats) {
      if ((!row.variants_json || row.variants_json === "[]") && DEFAULT_MATERIAL_VARIANTS[row.name]) {
        backfillVariants.run(JSON.stringify(DEFAULT_MATERIAL_VARIANTS[row.name]), row.id);
      }
    }
  }
}

seedInitialData();

// ---------------------------------------------------------------------------
// التشفير وإدارة الجلسات
// ---------------------------------------------------------------------------
function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plain, stored) {
  if (typeof stored !== "string" || !stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const salt = parts[1];
  const expectedHex = parts[2];
  const actualBuf = crypto.scryptSync(plain, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

const FIXED_EMAIL_HASH =
  "scrypt:e752187641d65770f39c0c5ed578cc9e:691c74a1742b75eeb312549407cfcb536e686f5826fcf253ec52642da844e8a41d4b11cba6ecaecbbfece2e5e9793a762a9eded2675f7720dc5b27bd5d74838c";
const FIXED_PASSWORD_HASH =
  "scrypt:579fc748ad77d32db48bbfb2eb38d6b7:866d1f5af82eb10f861d8c083fb42285daa0d7e84b88ccc7de07e29dabc8cc5c292f1a3d4beafd8eb6c2347730d8f847a26519a69b315f8ba77184cf5609e33e";
const SESSION_SECRET = crypto
  .createHash("sha256")
  .update(`alnimr-session-v1:${FIXED_EMAIL_HASH}:${FIXED_PASSWORD_HASH}`)
  .digest();

function isAdminConfigured() {
  return true;
}

function setupAdminPassword() {
  throw new Error("ADMIN_ALREADY_CONFIGURED");
}

function verifyAdminLogin(email, plainPassword) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const emailOk = verifyPassword(normalizedEmail, FIXED_EMAIL_HASH);
  const passOk = verifyPassword(String(plainPassword || ""), FIXED_PASSWORD_HASH);
  return emailOk && passOk;
}

function updateAdminPassword() {
  return false;
}

function createSession() {
  const expiresAtMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = `v1.${expiresAtMs}.${nonce}`;
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function validateSession(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return false;
  if (rawToken.startsWith("v1.")) {
    const parts = rawToken.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") return false;
    const [, expiresStr, nonce, sigHex] = parts;
    const expiresAtMs = Number(expiresStr);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return false;
    if (!/^[0-9a-f]{32}$/i.test(nonce) || !/^[0-9a-f]{64}$/i.test(sigHex)) return false;
    const payload = `v1.${expiresStr}.${nonce}`;
    const expectedHex = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
    const sigBuf = Buffer.from(sigHex, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (sigBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expectedBuf);
  }

  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare("SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?")
    .get(tokenHash);
  if (!row) return false;
  if (row.expires_at <= new Date().toISOString()) {
    db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(tokenHash);
    return false;
  }
  return true;
}

function deleteSession(rawToken) {
  if (!rawToken || typeof rawToken !== "string" || rawToken.startsWith("v1.")) return;
  const tokenHash = hashToken(rawToken);
  db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(tokenHash);
}

// ---------------------------------------------------------------------------
// قراءة وتحديث الإعدادات والمحتوى العام
// ---------------------------------------------------------------------------
function getSettingsMap() {
  const rows = db.prepare("SELECT key, value FROM site_settings").all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

function getServices() {
  return db
    .prepare("SELECT id, icon_key, title, description, sort_order FROM services ORDER BY sort_order ASC, id ASC")
    .all();
}

function getFaqs() {
  return db
    .prepare("SELECT id, question, answer, sort_order FROM faqs ORDER BY sort_order ASC, id ASC")
    .all();
}

function getProjects() {
  return db
    .prepare(
      "SELECT id, title, area, description, image_url, sort_order, created_at FROM projects ORDER BY sort_order ASC, id DESC"
    )
    .all();
}

function mapMaterialRow(row) {
  if (!row) return null;
  let images = [];
  try {
    const parsed = JSON.parse(row.images_json || "[]");
    if (Array.isArray(parsed)) {
      images = parsed.map((u) => String(u || "").trim()).filter(Boolean);
    }
  } catch {
    images = [];
  }
  if (!images.length && row.image_url) {
    images = [row.image_url];
  }

  let variants = [];
  try {
    const parsedV = JSON.parse(row.variants_json || "[]");
    if (Array.isArray(parsedV)) {
      variants = parsedV
        .map((v) => ({
          label: String(v && v.label ? v.label : "").trim(),
          unit: String(v && v.unit ? v.unit : "").trim(),
          price: String(v && v.price !== undefined && v.price !== null ? v.price : "").trim(),
          in_stock: v && v.in_stock === false ? false : true
        }))
        .filter((v) => v.label);
    }
  } catch {
    variants = [];
  }

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    price: row.price || "",
    icon_key: row.icon_key || "cement",
    image_url: images[0] || row.image_url || "",
    images,
    variants,
    in_stock: row.in_stock,
    is_visible: row.is_visible,
    sort_order: row.sort_order,
    created_at: row.created_at
  };
}

function getVisibleMaterials() {
  return db
    .prepare(
      "SELECT id, name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order FROM materials WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC"
    )
    .all()
    .map(mapMaterialRow);
}

function getAllMaterials() {
  return db
    .prepare(
      "SELECT id, name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order, created_at FROM materials ORDER BY sort_order ASC, id DESC"
    )
    .all()
    .map(mapMaterialRow);
}

function getMaterialById(id) {
  const row = db
    .prepare(
      "SELECT id, name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order, created_at FROM materials WHERE id = ?"
    )
    .get(id);
  return mapMaterialRow(row);
}

function addMaterial({ name, category, unit, price, iconKey, imageUrl, images, variants, inStock, isVisible }) {
  const createdAt = new Date().toISOString();
  const imgList = Array.isArray(images) ? images.filter(Boolean) : imageUrl ? [imageUrl] : [];
  const primaryImg = imgList[0] || imageUrl || "";
  const varList = Array.isArray(variants) ? variants : [];
  const res = db
    .prepare(
      "INSERT INTO materials (name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)"
    )
    .run(
      name,
      category,
      unit,
      price || "",
      iconKey || "cement",
      primaryImg,
      JSON.stringify(imgList),
      JSON.stringify(varList),
      inStock ? 1 : 0,
      isVisible ? 1 : 0,
      createdAt
    );
  return getMaterialById(Number(res.lastInsertRowid));
}

function updateMaterial(id, { name, category, unit, price, iconKey, imageUrl, images, variants, inStock, isVisible }) {
  const imgList = Array.isArray(images) ? images.filter(Boolean) : imageUrl ? [imageUrl] : [];
  const primaryImg = imgList[0] || imageUrl || "";
  const varList = Array.isArray(variants) ? variants : [];
  const res = db
    .prepare(
      "UPDATE materials SET name = ?, category = ?, unit = ?, price = ?, icon_key = ?, image_url = ?, images_json = ?, variants_json = ?, in_stock = ?, is_visible = ? WHERE id = ?"
    )
    .run(
      name,
      category,
      unit,
      price || "",
      iconKey || "cement",
      primaryImg,
      JSON.stringify(imgList),
      JSON.stringify(varList),
      inStock ? 1 : 0,
      isVisible ? 1 : 0,
      id
    );
  if (res.changes === 0) return null;
  return getMaterialById(id);
}

function patchMaterialFlags(id, { inStock, isVisible }) {
  const existing = getMaterialById(id);
  if (!existing) return null;
  const nextStock = typeof inStock === "boolean" ? (inStock ? 1 : 0) : existing.in_stock;
  const nextVisible = typeof isVisible === "boolean" ? (isVisible ? 1 : 0) : existing.is_visible;
  db.prepare("UPDATE materials SET in_stock = ?, is_visible = ? WHERE id = ?").run(nextStock, nextVisible, id);
  return getMaterialById(id);
}

function deleteMaterial(id) {
  const existing = getMaterialById(id);
  if (!existing) return null;
  db.prepare("DELETE FROM materials WHERE id = ?").run(id);
  return existing;
}

function getPublicSiteData() {
  const raw = getSettingsMap();
  return {
    settings: {
      phone: raw.phone || "",
      whatsapp: raw.whatsapp || "",
      address: raw.address || "",
      workingHours: raw.working_hours || "",
      social: {
        facebook: raw.social_facebook || "",
        instagram: raw.social_instagram || "",
        tiktok: raw.social_tiktok || "",
        youtube: raw.social_youtube || ""
      }
    },
    promo: {
      enabled: raw.promo_enabled !== "false",
      badge: raw.promo_badge || "عرض خاص",
      title: raw.promo_title || "عروض رأس السنة",
      discount: raw.promo_discount || "50%",
      endDate: raw.promo_end_date || "5/1/2027",
      priceBefore: raw.promo_price_before || "",
      priceAfter: raw.promo_price_after || ""
    },
    services: getServices(),
    projects: getProjects(),
    faqs: getFaqs(),
    materials: getVisibleMaterials()
  };
}

// ---------------------------------------------------------------------------
// الطلبات والإحصائيات
// ---------------------------------------------------------------------------
function baghdadDateKey(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  // Asia/Baghdad is UTC+3 year-round without DST
  const shifted = new Date(d.getTime() + 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function createOrder({ name, phone, area, detailedAddress, service, message, orderType, itemsJson }) {
  const createdAt = new Date().toISOString();
  const type = orderType === "materials" ? "materials" : "service";
  const json = typeof itemsJson === "string" ? itemsJson : JSON.stringify(itemsJson || []);
  const res = db
    .prepare(
      "INSERT INTO orders (name, phone, area, detailed_address, service, message, status, order_type, items_json, created_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?)"
    )
    .run(name, phone, area, detailedAddress || "", service, message || "", type, json, createdAt);
  return Number(res.lastInsertRowid);
}

function mapOrderRow(row) {
  if (!row) return null;
  let items = [];
  try {
    const parsed = JSON.parse(row.items_json || "[]");
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    area: row.area,
    detailed_address: row.detailed_address || "",
    service: row.service,
    message: row.message,
    status: row.status,
    order_type: row.order_type || "service",
    items,
    admin_note: row.admin_note || "",
    created_at: row.created_at
  };
}

function getOrders() {
  return db
    .prepare(
      "SELECT id, name, phone, area, detailed_address, service, message, status, order_type, items_json, admin_note, created_at FROM orders ORDER BY id DESC"
    )
    .all()
    .map(mapOrderRow);
}

function updateOrderStatus(id, status, adminNote) {
  const existing = db
    .prepare(
      "SELECT id, name, phone, area, detailed_address, service, message, status, order_type, items_json, admin_note, created_at FROM orders WHERE id = ?"
    )
    .get(id);
  if (!existing) return null;

  const nextStatus = status !== undefined ? status : existing.status;
  const nextNote = adminNote !== undefined ? String(adminNote || "").trim().slice(0, 600) : existing.admin_note || "";

  db.prepare("UPDATE orders SET status = ?, admin_note = ? WHERE id = ?").run(nextStatus, nextNote, id);
  const row = db
    .prepare(
      "SELECT id, name, phone, area, detailed_address, service, message, status, order_type, items_json, admin_note, created_at FROM orders WHERE id = ?"
    )
    .get(id);
  return mapOrderRow(row);
}

function deleteOrder(id) {
  const res = db.prepare("DELETE FROM orders WHERE id = ?").run(id);
  return res.changes > 0;
}

function getStats() {
  const orders = getOrders();
  const todayKey = baghdadDateKey(new Date());

  let todayCount = 0;
  let newCount = 0;
  let contactedCount = 0;
  let completedCount = 0;

  const serviceCounts = new Map();
  for (const s of getServices()) {
    serviceCounts.set(s.title, 0);
  }

  for (const order of orders) {
    if (baghdadDateKey(order.created_at) === todayKey) {
      todayCount += 1;
    }
    if (order.status === "new") newCount += 1;
    else if (order.status === "contacted") contactedCount += 1;
    else if (order.status === "completed") completedCount += 1;

    serviceCounts.set(order.service, (serviceCounts.get(order.service) || 0) + 1);
  }

  const byService = Array.from(serviceCounts.entries()).map(([service, count]) => ({
    service,
    count
  }));

  return {
    todayCount,
    newCount,
    contactedCount,
    completedCount,
    totalCount: orders.length,
    byService
  };
}

// ---------------------------------------------------------------------------
// إدارة المشاريع والمحتوى والإعدادات
// ---------------------------------------------------------------------------
function addProject({ title, area, description, imageUrl }) {
  const createdAt = new Date().toISOString();
  const res = db
    .prepare(
      "INSERT INTO projects (title, area, description, image_url, sort_order, created_at) VALUES (?, ?, ?, ?, 0, ?)"
    )
    .run(title, area, description || "", imageUrl || "", createdAt);
  return db
    .prepare(
      "SELECT id, title, area, description, image_url, sort_order, created_at FROM projects WHERE id = ?"
    )
    .get(Number(res.lastInsertRowid));
}

function getProjectById(id) {
  return db
    .prepare(
      "SELECT id, title, area, description, image_url, sort_order, created_at FROM projects WHERE id = ?"
    )
    .get(id);
}

function updateProject(id, { title, area, description, imageUrl }) {
  const res = db
    .prepare("UPDATE projects SET title = ?, area = ?, description = ?, image_url = ? WHERE id = ?")
    .run(title, area, description || "", imageUrl || "", id);
  if (res.changes === 0) return null;
  return getProjectById(id);
}

function deleteProject(id) {
  const existing = getProjectById(id);
  if (!existing) return null;
  db.prepare("DELETE FROM projects WHERE id = ?").run(id);
  return existing;
}

function saveSettings(entries) {
  const upsert = db.prepare(
    "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  db.exec("BEGIN");
  try {
    for (const [key, value] of Object.entries(entries)) {
      upsert.run(key, String(value ?? ""));
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function replaceServices(list) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM services");
    const insert = db.prepare(
      "INSERT INTO services (icon_key, title, description, sort_order) VALUES (?, ?, ?, ?)"
    );
    list.forEach((item, idx) => {
      insert.run(
        item.icon_key || "design",
        String(item.title || "").trim(),
        String(item.description || "").trim(),
        idx + 1
      );
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return getServices();
}

function replaceFaqs(list) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM faqs");
    const insert = db.prepare("INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)");
    list.forEach((item, idx) => {
      insert.run(String(item.question || "").trim(), String(item.answer || "").trim(), idx + 1);
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return getFaqs();
}

function checkHealth() {
  const row = db.prepare("SELECT 1 AS ok").get();
  return Boolean(row && row.ok === 1);
}

function exportBackupData() {
  return {
    exportedAt: new Date().toISOString(),
    settings: getSettingsMap(),
    services: getServices(),
    faqs: getFaqs(),
    projects: getProjects(),
    materials: getAllMaterials(),
    orders: getOrders()
  };
}

function importBackupData(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("INVALID_BACKUP");
  }
  db.exec("BEGIN");
  try {
    if (payload.settings && typeof payload.settings === "object") {
      const upsert = db.prepare(
        "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      );
      for (const [k, v] of Object.entries(payload.settings)) {
        upsert.run(String(k), String(v ?? ""));
      }
    }

    if (Array.isArray(payload.services) && payload.services.length) {
      db.exec("DELETE FROM services");
      const insSvc = db.prepare(
        "INSERT INTO services (icon_key, title, description, sort_order) VALUES (?, ?, ?, ?)"
      );
      payload.services.forEach((s, idx) => {
        insSvc.run(
          String(s.icon_key || "design"),
          String(s.title || "").trim(),
          String(s.description || "").trim(),
          idx + 1
        );
      });
    }

    if (Array.isArray(payload.faqs)) {
      db.exec("DELETE FROM faqs");
      const insFaq = db.prepare("INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)");
      payload.faqs.forEach((f, idx) => {
        insFaq.run(String(f.question || "").trim(), String(f.answer || "").trim(), idx + 1);
      });
    }

    if (Array.isArray(payload.projects)) {
      db.exec("DELETE FROM projects");
      const insProj = db.prepare(
        "INSERT INTO projects (title, area, description, image_url, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      );
      payload.projects.forEach((p, idx) => {
        insProj.run(
          String(p.title || "").trim(),
          String(p.area || "").trim(),
          String(p.description || "").trim(),
          String(p.image_url || "").trim(),
          Number(p.sort_order || idx),
          String(p.created_at || new Date().toISOString())
        );
      });
    }

    if (Array.isArray(payload.materials)) {
      db.exec("DELETE FROM materials");
      const insMat = db.prepare(
        "INSERT INTO materials (name, category, unit, price, icon_key, image_url, images_json, variants_json, in_stock, is_visible, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      );
      payload.materials.forEach((m, idx) => {
        const imgs = Array.isArray(m.images) ? m.images.filter(Boolean) : m.image_url ? [m.image_url] : [];
        const vars = Array.isArray(m.variants) ? m.variants : [];
        insMat.run(
          String(m.name || "").trim(),
          String(m.category || "").trim(),
          String(m.unit || "").trim(),
          String(m.price || "").trim(),
          String(m.icon_key || "cement").trim(),
          String(imgs[0] || m.image_url || "").trim(),
          JSON.stringify(imgs),
          JSON.stringify(vars),
          m.in_stock ? 1 : 0,
          m.is_visible === 0 ? 0 : 1,
          Number(m.sort_order || idx),
          String(m.created_at || new Date().toISOString())
        );
      });
    }

    if (Array.isArray(payload.orders)) {
      db.exec("DELETE FROM orders");
      const insOrder = db.prepare(
        "INSERT INTO orders (name, phone, area, detailed_address, service, message, status, order_type, items_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      );
      for (const o of payload.orders) {
        const status = ["new", "contacted", "completed"].includes(o.status) ? o.status : "new";
        const orderType = o.order_type === "materials" ? "materials" : "service";
        const itemsJson = JSON.stringify(Array.isArray(o.items) ? o.items : []);
        insOrder.run(
          String(o.name || "").trim(),
          String(o.phone || "").trim(),
          String(o.area || "").trim(),
          String(o.detailed_address || "").trim(),
          String(o.service || "").trim(),
          String(o.message || "").trim(),
          status,
          orderType,
          itemsJson,
          String(o.created_at || new Date().toISOString())
        );
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  ROOT_DIR,
  STORAGE_ROOT,
  DATA_DIR,
  UPLOADS_DIR,
  UPLOADS_MATERIALS_DIR,
  DB_PATH,
  db,
  isAdminConfigured,
  setupAdminPassword,
  verifyAdminLogin,
  updateAdminPassword,
  createSession,
  validateSession,
  deleteSession,
  getPublicSiteData,
  getVisibleMaterials,
  getAllMaterials,
  getMaterialById,
  addMaterial,
  updateMaterial,
  patchMaterialFlags,
  deleteMaterial,
  createOrder,
  getOrders,
  updateOrderStatus,
  deleteOrder,
  getStats,
  getProjects,
  addProject,
  getProjectById,
  updateProject,
  deleteProject,
  saveSettings,
  replaceServices,
  replaceFaqs,
  checkHealth,
  exportBackupData,
  importBackupData
};
