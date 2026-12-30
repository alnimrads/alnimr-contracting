"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");
const db = require("./db");

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const IS_VERCEL = Boolean(process.env.VERCEL);

try {
  fs.statSync(path.join(__dirname, "index.html"));
  fs.statSync(path.join(__dirname, "admin.html"));
  fs.statSync(path.join(__dirname, "css", "styles.css"));
  fs.statSync(path.join(__dirname, "css", "admin.css"));
  fs.statSync(path.join(__dirname, "js", "config.js"));
  fs.statSync(path.join(__dirname, "js", "main.js"));
  fs.statSync(path.join(__dirname, "js", "admin.js"));
  fs.statSync(path.join(__dirname, "assets", "logo.jpg"));
  fs.statSync(path.join(__dirname, "assets", "fonts", "nimr-display.woff2"));
  fs.statSync(path.join(__dirname, "assets", "fonts", "nimr-text.woff2"));
  fs.statSync(path.join(__dirname, "assets", "fonts", "nimr-text-bold.woff2"));
} catch {
  // Optional check for @vercel/nft static file tracing
}
const COOKIE_NAME = "alnimr_admin_session";
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const MAX_UPLOAD_BYTES = IS_VERCEL ? 3 * 1024 * 1024 : 8 * 1024 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

const COMPRESSIBLE_EXTS = new Set([".html", ".css", ".js", ".json", ".svg", ".xml", ".txt", ".csv"]);

// حماية ضد تخمين كلمة السر (12 محاولة كل 15 دقيقة لكل IP) وحماية ضد إغراق نموذج الطلبات (8 طلبات كل 10 دقائق)
const loginAttempts = new Map();
const orderRateLimits = new Map();

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(store, key, maxCount, windowMs) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now > entry.resetAt) return false;
  return entry.count >= maxCount;
}

function incrementRateLimit(store, key, windowMs) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}

function clearRateLimit(store, key) {
  store.delete(key);
}

function isHttpsRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto === "https" || Boolean(req.socket?.encrypted);
}

function getSiteOrigin(req) {
  const proto = isHttpsRequest(req) ? "https" : "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function securityHeaders(extra = {}) {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    ...extra
  };
}

function sendBody(req, res, statusCode, contentType, bodyBufOrStr, extraHeaders = {}, allowGzip = true) {
  const buf = Buffer.isBuffer(bodyBufOrStr) ? bodyBufOrStr : Buffer.from(String(bodyBufOrStr), "utf8");
  const headers = securityHeaders({
    "Content-Type": contentType,
    ...extraHeaders
  });

  const acceptEnc = String(req.headers["accept-encoding"] || "");
  if (allowGzip && acceptEnc.includes("gzip") && buf.length > 512) {
    const gz = zlib.gzipSync(buf);
    headers["Content-Encoding"] = "gzip";
    headers["Vary"] = "Accept-Encoding";
    res.writeHead(statusCode, headers);
    res.end(gz);
    return;
  }

  res.writeHead(statusCode, headers);
  res.end(buf);
}

function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  sendBody(
    req,
    res,
    statusCode,
    "application/json; charset=utf-8",
    JSON.stringify(payload),
    { "Cache-Control": "no-store", ...extraHeaders },
    true
  );
}

function sendText(req, res, statusCode, text, extraHeaders = {}) {
  sendBody(
    req,
    res,
    statusCode,
    "text/plain; charset=utf-8",
    text,
    { "Cache-Control": "no-store", ...extraHeaders },
    true
  );
}

function sendNotFoundPage(req, res) {
  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>الصفحة غير موجودة | شركة النمر البصري للمقاولات والعقار</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:"Cairo","Segoe UI",Tahoma,sans-serif;background:#1b2a3f;color:#fff;padding:24px;text-align:center}
    .box{max-width:460px;background:#0f1a2a;border:1px solid #9c6e32;border-radius:12px;padding:32px 24px}
    h1{margin:0 0 10px;color:#cfa05e;font-size:1.75rem}
    p{margin:0 0 22px;color:#c6d0df}
    a{display:inline-block;background:#9c6e32;color:#fff;text-decoration:none;padding:10px 24px;border-radius:6px;font-weight:700}
  </style>
</head>
<body>
  <div class="box">
    <h1>404 — الصفحة غير موجودة</h1>
    <p>الرابط المطلوب غير متوفر. يمكنك العودة إلى الصفحة الرئيسية لشركة النمر البصري للمقاولات والعقار.</p>
    <a href="/">العودة إلى الرئيسية</a>
  </div>
</body>
</html>`;
  sendBody(req, res, 404, "text/html; charset=utf-8", html, { "Cache-Control": "no-store" }, true);
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header || typeof header !== "string") return cookies;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

function getSessionToken(req) {
  return parseCookies(req)[COOKIE_NAME] || "";
}

function isAuthenticated(req) {
  return db.validateSession(getSessionToken(req));
}

function requireAdminAuth(req, res) {
  if (!isAuthenticated(req)) {
    sendJson(req, res, 401, { error: "انتهت الجلسة أو لم يتم تسجيل الدخول." });
    return false;
  }
  return true;
}

function buildSessionCookie(req, token, maxAgeSeconds) {
  const secureFlag = isHttpsRequest(req) ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

function readBodyBuffer(req, maxBytes) {
  if (req.readableEnded) {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) return Promise.reject(new Error("PAYLOAD_TOO_LARGE"));
      return Promise.resolve(req.body);
    }
    if (typeof req.body === "string") {
      const b = Buffer.from(req.body, "utf8");
      if (b.length > maxBytes) return Promise.reject(new Error("PAYLOAD_TOO_LARGE"));
      return Promise.resolve(b);
    }
    if (req.body && typeof req.body === "object") {
      const b = Buffer.from(JSON.stringify(req.body), "utf8");
      if (b.length > maxBytes) return Promise.reject(new Error("PAYLOAD_TOO_LARGE"));
      return Promise.resolve(b);
    }
    return Promise.resolve(Buffer.alloc(0));
  }
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", (err) => reject(err));
  });
}

async function readJsonBody(req) {
  const buf = await readBodyBuffer(req, MAX_JSON_BYTES);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    throw new Error("INVALID_JSON");
  }
}

function detectImageExtension(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return ".jpg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return ".png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

function sanitizeImageUrl(raw) {
  const s = String(raw || "").trim();
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 4200000) {
    return s;
  }
  return s.slice(0, 300);
}

function sanitizeImagesList(rawImages, fallbackSingle) {
  const list = Array.isArray(rawImages) ? rawImages : [];
  const cleaned = list
    .map((u) => sanitizeImageUrl(u))
    .filter(Boolean)
    .slice(0, 12);
  if (!cleaned.length && fallbackSingle) {
    const single = sanitizeImageUrl(fallbackSingle);
    if (single) cleaned.push(single);
  }
  return cleaned;
}

function sanitizeVariantsList(rawVariants) {
  if (!Array.isArray(rawVariants)) return [];
  return rawVariants
    .map((v) => ({
      label: String(v && v.label ? v.label : "").trim().slice(0, 120),
      unit: String(v && v.unit ? v.unit : "").trim().slice(0, 60),
      price: String(v && v.price !== undefined && v.price !== null ? v.price : "").trim().slice(0, 80),
      in_stock: v && (v.in_stock === false || v.inStock === false) ? false : true
    }))
    .filter((v) => v.label)
    .slice(0, 30);
}

function normalizeDigitsServer(val) {
  return String(val || "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function validateIraqiPhoneServer(raw) {
  const cleaned = normalizeDigitsServer(raw).trim().replace(/[\s\-()]/g, "");
  return /^(?:07[3-9]\d{8}|\+?9647[3-9]\d{8}|009647[3-9]\d{8})$/.test(cleaned);
}

function validateMaterialQtyServer(rawQty, unit) {
  const cleanStr = normalizeDigitsServer(rawQty).trim();
  const num = Number(cleanStr);
  if (!cleanStr || !Number.isFinite(num) || num <= 0) {
    return { ok: false, error: "يرجى إدخال كمية موجبة أكبر من صفر." };
  }
  const normUnit = String(unit || "").replace(/ة/g, "ه");
  const isIntUnit = /قطعه|كيس|طابوق|بلوك|عدد/.test(normUnit);
  if (isIntUnit && (!Number.isInteger(num) || /\./.test(cleanStr))) {
    return {
      ok: false,
      error: `الكمية لوحدة (${unit}) يجب أن تكون عدداً صحيحاً موجباً بدون كسور.`
    };
  }
  const max = /قطعه|طابوق|بلوك/.test(normUnit) ? 50000 : /كيس/.test(normUnit) ? 5000 : 1000;
  if (num > max) {
    return {
      ok: false,
      error: `الحد الأقصى للطلب الواحد هو ${max.toLocaleString("en-US")} ${unit}. للكميات الأكبر تواصل معنا مباشرة.`
    };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

function removeUploadedImageIfLocal(imageUrl) {
  if (typeof imageUrl !== "string") return;
  let baseDir = null;
  if (imageUrl.startsWith("/uploads/projects/")) baseDir = db.UPLOADS_DIR;
  else if (imageUrl.startsWith("/uploads/materials/")) baseDir = db.UPLOADS_MATERIALS_DIR;
  if (!baseDir) return;
  const fileName = path.basename(imageUrl);
  const fullPath = path.join(baseDir, fileName);
  if (fullPath.startsWith(baseDir) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // تجاهل خطأ الحذف المؤقت
    }
  }
}

function escapeCsvCell(value) {
  let str = String(value ?? "").replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatStatusAr(status) {
  if (status === "contacted") return "تم التواصل";
  if (status === "completed") return "مكتمل";
  return "جديد";
}

function serveHtmlWithSiteData(req, res) {
  const htmlPath = path.join(ROOT_DIR, "index.html");
  fs.readFile(htmlPath, "utf8", (err, html) => {
    if (err) {
      sendText(req, res, 500, "Server error");
      return;
    }
    const origin = getSiteOrigin(req);
    const data = db.getPublicSiteData();
    const injectedScript = `<script>window.__INITIAL_SITE_DATA__ = ${JSON.stringify(data).replace(/</g, "\\u003c")};</script>`;
    const output = html
      .replace(/\{\{SITE_ORIGIN\}\}/g, origin)
      .replace("</head>", `  ${injectedScript}\n</head>`);

    sendBody(
      req,
      res,
      200,
      "text/html; charset=utf-8",
      output,
      { "Cache-Control": "no-store" },
      true
    );
  });
}

function serveStaticFile(req, res, fullPath, cacheControl) {
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      sendNotFoundPage(req, res);
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const allowGzip = COMPRESSIBLE_EXTS.has(ext);
    sendBody(req, res, 200, contentType, data, { "Cache-Control": cacheControl }, allowGzip);
  });
}

const BLOCKED_EXACT = new Set([
  "/db.js",
  "/server.js",
  "/package.json",
  "/package-lock.json",
  "/Dockerfile",
  "/render.yaml",
  "/fly.toml",
  "/railway.json",
  "/vercel.json",
  "/api/index.js",
  "/README.md"
]);

async function requestHandler(req, res) {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const rewrittenPath = IS_VERCEL ? reqUrl.searchParams.get("__nimr_path") : null;
    const rawPathname =
      rewrittenPath !== null
        ? rewrittenPath.startsWith("/")
          ? rewrittenPath
          : `/${rewrittenPath}`
        : reqUrl.pathname;
    const pathname = decodeURIComponent(rawPathname);
    const method = (req.method || "GET").toUpperCase();

    // -----------------------------------------------------------------------
    // 0. فحص الصحة وملفات محركات البحث
    // -----------------------------------------------------------------------
    if (pathname === "/healthz" && method === "GET") {
      const ok = db.checkHealth();
      return sendJson(req, res, ok ? 200 : 500, { ok, status: ok ? "healthy" : "error" });
    }

    if (pathname === "/robots.txt" && method === "GET") {
      const origin = getSiteOrigin(req);
      const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
      return sendBody(req, res, 200, "text/plain; charset=utf-8", robots, { "Cache-Control": "public, max-age=3600" }, true);
    }

    if (pathname === "/sitemap.xml" && method === "GET") {
      const origin = getSiteOrigin(req);
      const today = new Date().toISOString().slice(0, 10);
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${origin}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`;
      return sendBody(req, res, 200, "application/xml; charset=utf-8", xml, { "Cache-Control": "public, max-age=3600" }, true);
    }

    // -----------------------------------------------------------------------
    // 1. واجهات المصادقة (Auth API)
    // -----------------------------------------------------------------------
    if (pathname === "/api/auth/status" && method === "GET") {
      return sendJson(req, res, 200, {
        setupRequired: false,
        authenticated: isAuthenticated(req)
      });
    }

    if (pathname === "/api/auth/setup" && method === "POST") {
      return sendJson(req, res, 403, { error: "بيانات الدخول ثابتة ومحمية." });
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const ip = getClientIp(req);
      if (checkRateLimit(loginAttempts, ip, 12, 15 * 60 * 1000)) {
        return sendJson(req, res, 429, {
          error: "تم تجاوز عدد المحاولات المسموح. يرجى الانتظار قليلاً ثم المحاولة."
        });
      }
      const body = await readJsonBody(req);
      const email = String(body.email || "");
      const password = String(body.password || "");
      if (!db.verifyAdminLogin(email, password)) {
        incrementRateLimit(loginAttempts, ip, 15 * 60 * 1000);
        return sendJson(req, res, 401, {
          error: "البريد الإلكتروني أو الرمز غير صحيح، يرجى المحاولة مرة أخرى."
        });
      }
      clearRateLimit(loginAttempts, ip);
      const token = db.createSession();
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        { "Set-Cookie": buildSessionCookie(req, token, 7 * 24 * 60 * 60) }
      );
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      const token = getSessionToken(req);
      db.deleteSession(token);
      return sendJson(req, res, 200, { ok: true }, { "Set-Cookie": buildSessionCookie(req, "", 0) });
    }

    // -----------------------------------------------------------------------
    // 2. واجهات الموقع العام (Public API)
    // -----------------------------------------------------------------------
    if (pathname === "/api/public/site-data" && method === "GET") {
      return sendJson(req, res, 200, db.getPublicSiteData());
    }

    if (pathname === "/api/public/orders" && method === "POST") {
      const body = await readJsonBody(req);

      // حقل مصيدة السبام (Honeypot)
      if (String(body.website_url || "").trim() !== "") {
        return sendJson(req, res, 201, { ok: true });
      }

      const ip = getClientIp(req);
      if (checkRateLimit(orderRateLimits, ip, 8, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, {
          error: "تم إرسال عدة طلبات خلال وقت قصير. يرجى الانتظار بضع دقائق ثم المحاولة."
        });
      }

      const name = String(body.name || "").trim().slice(0, 120);
      const phone = String(body.phone || "").trim().slice(0, 40);
      const area = String(body.area || "").trim().slice(0, 120);
      const message = String(body.message || "").trim().slice(0, 1000);
      const orderType = body.orderType === "materials" ? "materials" : "service";

      if (orderType === "materials") {
        if (!validateIraqiPhoneServer(phone)) {
          return sendJson(req, res, 400, {
            error: "يرجى إدخال رقم هاتف عراقي صحيح (مثال: 07701234567)."
          });
        }
        const detailedAddress = String(body.detailedAddress || "").trim().slice(0, 240);
        const rawItems = Array.isArray(body.items) ? body.items : [];
        const items = [];
        for (const item of rawItems) {
          const itemName = String(item.name || "").trim().slice(0, 140);
          const itemUnit = String(item.unit || "").trim().slice(0, 60);
          if (!itemName) continue;
          const qCheck = validateMaterialQtyServer(item.quantity, itemUnit);
          if (!qCheck.ok) {
            return sendJson(req, res, 400, { error: `${itemName}: ${qCheck.error}` });
          }
          items.push({
            id: Number(item.id) || 0,
            name: itemName,
            variant: String(item.variant || "").trim().slice(0, 120),
            unit: itemUnit,
            price: String(item.price || "").trim().slice(0, 80),
            quantity: qCheck.value
          });
        }

        if (!name || !phone || !area || items.length === 0) {
          return sendJson(req, res, 400, {
            error: "يرجى إدخال الاسم ورقم الهاتف والمنطقة وإضافة مادة واحدة على الأقل لقائمة التجهيز."
          });
        }

        incrementRateLimit(orderRateLimits, ip, 10 * 60 * 1000);
        const id = db.createOrder({
          name,
          phone,
          area,
          detailedAddress,
          service: "طلب تجهيز مواد بناء",
          message,
          orderType: "materials",
          itemsJson: JSON.stringify(items)
        });
        return sendJson(req, res, 201, { ok: true, id });
      }

      const service = String(body.service || "").trim().slice(0, 160);
      if (!name || !phone || !area || !service) {
        return sendJson(req, res, 400, {
          error: "يرجى إدخال الاسم ورقم الهاتف والمنطقة واختيار نوع الخدمة."
        });
      }

      incrementRateLimit(orderRateLimits, ip, 10 * 60 * 1000);
      const id = db.createOrder({ name, phone, area, service, message, orderType: "service", itemsJson: "[]" });
      return sendJson(req, res, 201, { ok: true, id });
    }

    // -----------------------------------------------------------------------
    // 3. واجهات لوحة التحكم المحمية (Protected Admin API)
    // -----------------------------------------------------------------------
    if (pathname.startsWith("/api/admin/")) {
      if (!requireAdminAuth(req, res)) return;

      if (pathname === "/api/admin/bootstrap" && method === "GET") {
        const publicData = db.getPublicSiteData();
        return sendJson(req, res, 200, {
          stats: db.getStats(),
          orders: db.getOrders(),
          projects: publicData.projects,
          materials: db.getAllMaterials(),
          services: publicData.services,
          faqs: publicData.faqs,
          promo: publicData.promo,
          settings: publicData.settings
        });
      }

      if (pathname === "/api/admin/password" && method === "POST") {
        return sendJson(req, res, 403, { error: "بيانات الدخول ثابتة ومحمية." });
      }

      if (pathname === "/api/admin/backup.json" && method === "GET") {
        const backup = db.exportBackupData();
        const dateTag = new Date().toISOString().slice(0, 10);
        return sendBody(
          req,
          res,
          200,
          "application/json; charset=utf-8",
          JSON.stringify(backup, null, 2),
          {
            "Content-Disposition": `attachment; filename="alnimr-backup-${dateTag}.json"`,
            "Cache-Control": "no-store"
          },
          true
        );
      }

      if (pathname === "/api/admin/restore" && method === "POST") {
        const body = await readJsonBody(req);
        db.importBackupData(body);
        return sendJson(req, res, 200, { ok: true });
      }

      if (pathname === "/api/admin/orders/export.csv" && method === "GET") {
        const orders = db.getOrders();
        const header = [
          "رقم الطلب",
          "نوع الطلب",
          "الاسم",
          "رقم الهاتف",
          "المنطقة",
          "العنوان التفصيلي",
          "نوع الخدمة",
          "قائمة المواد والكميات",
          "الرسالة",
          "الحالة",
          "التاريخ"
        ];
        const lines = [header.map(escapeCsvCell).join(",")];
        for (const o of orders) {
          const itemsSummary = Array.isArray(o.items) && o.items.length
            ? o.items
                .map((it) => `${it.name}${it.variant ? ` (${it.variant})` : ""}: ${it.quantity} ${it.unit}`)
                .join(" | ")
            : "";
          lines.push(
            [
              o.id,
              o.order_type === "materials" ? "طلب تجهيز مواد" : "طلب خدمة",
              o.name,
              o.phone,
              o.area,
              o.detailed_address || "",
              o.service,
              itemsSummary,
              o.message,
              formatStatusAr(o.status),
              o.created_at
            ]
              .map(escapeCsvCell)
              .join(",")
          );
        }
        const csvContent = "\uFEFF" + lines.join("\r\n");
        return sendBody(
          req,
          res,
          200,
          "text/csv; charset=utf-8",
          csvContent,
          {
            "Content-Disposition": 'attachment; filename="alnimr-orders.csv"',
            "Cache-Control": "no-store"
          },
          true
        );
      }

      const orderMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)$/);
      if (orderMatch) {
        const orderId = Number(orderMatch[1]);
        if (method === "PATCH") {
          const body = await readJsonBody(req);
          let nextStatus;
          if (body.status !== undefined) {
            const st = String(body.status || "");
            if (!["new", "contacted", "completed"].includes(st)) {
              return sendJson(req, res, 400, { error: "حالة الطلب غير صالحة." });
            }
            nextStatus = st;
          }
          const nextNote = body.adminNote !== undefined ? String(body.adminNote || "") : undefined;
          const updated = db.updateOrderStatus(orderId, nextStatus, nextNote);
          if (!updated) return sendJson(req, res, 404, { error: "الطلب غير موجود." });
          return sendJson(req, res, 200, { ok: true, order: updated, stats: db.getStats() });
        }
        if (method === "DELETE") {
          const deleted = db.deleteOrder(orderId);
          if (!deleted) return sendJson(req, res, 404, { error: "الطلب غير موجود." });
          return sendJson(req, res, 200, { ok: true, stats: db.getStats() });
        }
      }

      if (pathname === "/api/admin/upload" && method === "POST") {
        const buf = await readBodyBuffer(req, MAX_UPLOAD_BYTES);
        const ext = detectImageExtension(buf);
        if (!ext) {
          return sendJson(req, res, 400, {
            error: "صيغة الصورة غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP."
          });
        }
        if (IS_VERCEL) {
          const mime = MIME_TYPES[ext] || "image/jpeg";
          const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
          return sendJson(req, res, 201, { ok: true, imageUrl: dataUrl });
        }
        const folder = reqUrl.searchParams.get("folder") === "materials" ? "materials" : "projects";
        const targetDir = folder === "materials" ? db.UPLOADS_MATERIALS_DIR : db.UPLOADS_DIR;
        const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
        const destPath = path.join(targetDir, fileName);
        fs.writeFileSync(destPath, buf);
        return sendJson(req, res, 201, { ok: true, imageUrl: `/uploads/${folder}/${fileName}` });
      }

      if (pathname === "/api/admin/materials" && method === "POST") {
        const body = await readJsonBody(req);
        const name = String(body.name || "").trim().slice(0, 140);
        const category = String(body.category || "").trim().slice(0, 100);
        const unit = String(body.unit || "").trim().slice(0, 60);
        const price = String(body.price || "").trim().slice(0, 80);
        const iconKey = String(body.iconKey || "cement").trim().slice(0, 40);
        const images = sanitizeImagesList(body.images, body.imageUrl);
        const imageUrl = images[0] || "";
        const variants = sanitizeVariantsList(body.variants);
        const inStock = body.inStock !== false;
        const isVisible = body.isVisible !== false;

        if (!name || !category || !unit) {
          return sendJson(req, res, 400, { error: "يرجى كتابة اسم المادة والتصنيف ووحدة البيع." });
        }

        const material = db.addMaterial({
          name,
          category,
          unit,
          price,
          iconKey,
          imageUrl,
          images,
          variants,
          inStock,
          isVisible
        });
        return sendJson(req, res, 201, { ok: true, material, materials: db.getAllMaterials() });
      }

      const materialMatch = pathname.match(/^\/api\/admin\/materials\/(\d+)$/);
      if (materialMatch) {
        const materialId = Number(materialMatch[1]);
        if (method === "PUT") {
          const existing = db.getMaterialById(materialId);
          if (!existing) return sendJson(req, res, 404, { error: "المادة غير موجودة." });

          const body = await readJsonBody(req);
          const name = String(body.name || "").trim().slice(0, 140);
          const category = String(body.category || "").trim().slice(0, 100);
          const unit = String(body.unit || "").trim().slice(0, 60);
          const price = String(body.price || "").trim().slice(0, 80);
          const iconKey = String(body.iconKey || existing.icon_key || "cement").trim().slice(0, 40);
          const images = sanitizeImagesList(body.images, body.imageUrl);
          const imageUrl = images[0] || "";
          const variants = sanitizeVariantsList(body.variants);
          const inStock = body.inStock !== false;
          const isVisible = body.isVisible !== false;

          if (!name || !category || !unit) {
            return sendJson(req, res, 400, { error: "يرجى كتابة اسم المادة والتصنيف ووحدة البيع." });
          }

          const prevImgs = Array.isArray(existing.images) ? existing.images : existing.image_url ? [existing.image_url] : [];
          for (const oldImg of prevImgs) {
            if (oldImg && !images.includes(oldImg)) {
              removeUploadedImageIfLocal(oldImg);
            }
          }

          const material = db.updateMaterial(materialId, {
            name,
            category,
            unit,
            price,
            iconKey,
            imageUrl,
            images,
            variants,
            inStock,
            isVisible
          });
          return sendJson(req, res, 200, { ok: true, material, materials: db.getAllMaterials() });
        }

        if (method === "PATCH") {
          const body = await readJsonBody(req);
          const material = db.patchMaterialFlags(materialId, {
            inStock: typeof body.inStock === "boolean" ? body.inStock : undefined,
            isVisible: typeof body.isVisible === "boolean" ? body.isVisible : undefined
          });
          if (!material) return sendJson(req, res, 404, { error: "المادة غير موجودة." });
          return sendJson(req, res, 200, { ok: true, material, materials: db.getAllMaterials() });
        }

        if (method === "DELETE") {
          const removed = db.deleteMaterial(materialId);
          if (!removed) return sendJson(req, res, 404, { error: "المادة غير موجودة." });
          const removedImgs = Array.isArray(removed.images) ? removed.images : removed.image_url ? [removed.image_url] : [];
          for (const img of removedImgs) {
            if (img) removeUploadedImageIfLocal(img);
          }
          return sendJson(req, res, 200, { ok: true, materials: db.getAllMaterials() });
        }
      }

      if (pathname === "/api/admin/projects" && method === "POST") {
        const body = await readJsonBody(req);
        const title = String(body.title || "").trim().slice(0, 140);
        const area = String(body.area || "").trim().slice(0, 140);
        const description = String(body.description || "").trim().slice(0, 400);
        const imageUrl = sanitizeImageUrl(body.imageUrl);

        if (!title || !area) {
          return sendJson(req, res, 400, { error: "يرجى كتابة اسم المشروع والمنطقة." });
        }

        const project = db.addProject({ title, area, description, imageUrl });
        return sendJson(req, res, 201, { ok: true, project, projects: db.getProjects() });
      }

      const projectMatch = pathname.match(/^\/api\/admin\/projects\/(\d+)$/);
      if (projectMatch) {
        const projectId = Number(projectMatch[1]);
        if (method === "PUT") {
          const existing = db.getProjectById(projectId);
          if (!existing) return sendJson(req, res, 404, { error: "المشروع غير موجود." });

          const body = await readJsonBody(req);
          const title = String(body.title || "").trim().slice(0, 140);
          const area = String(body.area || "").trim().slice(0, 140);
          const description = String(body.description || "").trim().slice(0, 400);
          const imageUrl = sanitizeImageUrl(body.imageUrl);

          if (!title || !area) {
            return sendJson(req, res, 400, { error: "يرجى كتابة اسم المشروع والمنطقة." });
          }

          if (existing.image_url && existing.image_url !== imageUrl) {
            removeUploadedImageIfLocal(existing.image_url);
          }

          const project = db.updateProject(projectId, { title, area, description, imageUrl });
          return sendJson(req, res, 200, { ok: true, project, projects: db.getProjects() });
        }

        if (method === "DELETE") {
          const removed = db.deleteProject(projectId);
          if (!removed) return sendJson(req, res, 404, { error: "المشروع غير موجود." });
          if (removed.image_url) {
            removeUploadedImageIfLocal(removed.image_url);
          }
          return sendJson(req, res, 200, { ok: true, projects: db.getProjects() });
        }
      }

      if (pathname === "/api/admin/content" && method === "PUT") {
        const body = await readJsonBody(req);

        if (body.promo && typeof body.promo === "object") {
          db.saveSettings({
            promo_enabled: body.promo.enabled ? "true" : "false",
            promo_badge: String(body.promo.badge || "عرض خاص").trim().slice(0, 40),
            promo_title: String(body.promo.title || "عروض رأس السنة").trim().slice(0, 120),
            promo_discount: String(body.promo.discount || "50%").trim().slice(0, 30),
            promo_end_date: String(body.promo.endDate || "5/1/2027").trim().slice(0, 40),
            promo_price_before: String(body.promo.priceBefore || "").trim().slice(0, 60),
            promo_price_after: String(body.promo.priceAfter || "").trim().slice(0, 60)
          });
        }

        if (Array.isArray(body.services)) {
          const cleaned = body.services
            .map((s) => ({
              icon_key: String(s.icon_key || "design").trim(),
              title: String(s.title || "").trim().slice(0, 120),
              description: String(s.description || "").trim().slice(0, 500)
            }))
            .filter((s) => s.title && s.description);
          if (cleaned.length > 0) {
            db.replaceServices(cleaned);
          }
        }

        if (Array.isArray(body.faqs)) {
          const cleanedFaqs = body.faqs
            .map((f) => ({
              question: String(f.question || "").trim().slice(0, 220),
              answer: String(f.answer || "").trim().slice(0, 1000)
            }))
            .filter((f) => f.question && f.answer);
          db.replaceFaqs(cleanedFaqs);
        }

        const publicData = db.getPublicSiteData();
        return sendJson(req, res, 200, {
          ok: true,
          promo: publicData.promo,
          services: publicData.services,
          faqs: publicData.faqs,
          stats: db.getStats()
        });
      }

      if (pathname === "/api/admin/settings" && method === "PUT") {
        const body = await readJsonBody(req);
        const social = body.social && typeof body.social === "object" ? body.social : {};
        db.saveSettings({
          phone: String(body.phone || "").trim().slice(0, 80),
          whatsapp: String(body.whatsapp || "").trim().slice(0, 80),
          address: String(body.address || "").trim().slice(0, 200),
          working_hours: String(body.workingHours || "").trim().slice(0, 160),
          social_facebook: String(social.facebook || "").trim().slice(0, 300),
          social_instagram: String(social.instagram || "").trim().slice(0, 300),
          social_tiktok: String(social.tiktok || "").trim().slice(0, 300),
          social_youtube: String(social.youtube || "").trim().slice(0, 300)
        });
        const publicData = db.getPublicSiteData();
        return sendJson(req, res, 200, { ok: true, settings: publicData.settings });
      }

      return sendJson(req, res, 404, { error: "المسار غير موجود." });
    }

    // -----------------------------------------------------------------------
    // 4. حماية الملفات الحساسة وتقديم صفحات HTML والملفات الثابتة
    // -----------------------------------------------------------------------
    if (method !== "GET" && method !== "HEAD") {
      return sendText(req, res, 405, "Method Not Allowed");
    }

    if (
      pathname.startsWith("/data") ||
      pathname.startsWith("/storage") ||
      BLOCKED_EXACT.has(pathname) ||
      pathname.includes("/.")
    ) {
      return sendText(req, res, 403, "Forbidden");
    }

    if (pathname === "/" || pathname === "/index.html") {
      return serveHtmlWithSiteData(req, res);
    }

    if (pathname === "/admin" || pathname === "/admin/" || pathname === "/admin.html") {
      return serveStaticFile(req, res, path.join(ROOT_DIR, "admin.html"), "no-store");
    }

    if (pathname === "/css/styles.css") {
      return serveStaticFile(req, res, path.join(__dirname, "css", "styles.css"), "no-cache");
    }
    if (pathname === "/css/admin.css") {
      return serveStaticFile(req, res, path.join(__dirname, "css", "admin.css"), "no-cache");
    }
    if (pathname === "/js/config.js") {
      return serveStaticFile(req, res, path.join(__dirname, "js", "config.js"), "no-cache");
    }
    if (pathname === "/js/main.js") {
      return serveStaticFile(req, res, path.join(__dirname, "js", "main.js"), "no-cache");
    }
    if (pathname === "/js/admin.js") {
      return serveStaticFile(req, res, path.join(__dirname, "js", "admin.js"), "no-cache");
    }
    if (pathname === "/assets/logo.jpg") {
      return serveStaticFile(req, res, path.join(__dirname, "assets", "logo.jpg"), "public, max-age=86400");
    }
    if (pathname === "/assets/fonts/nimr-display.woff2") {
      return serveStaticFile(req, res, path.join(__dirname, "assets", "fonts", "nimr-display.woff2"), "public, max-age=604800");
    }
    if (pathname === "/assets/fonts/nimr-text.woff2") {
      return serveStaticFile(req, res, path.join(__dirname, "assets", "fonts", "nimr-text.woff2"), "public, max-age=604800");
    }
    if (pathname === "/assets/fonts/nimr-text-bold.woff2") {
      return serveStaticFile(req, res, path.join(__dirname, "assets", "fonts", "nimr-text-bold.woff2"), "public, max-age=604800");
    }

    if (pathname.startsWith("/uploads/projects/")) {
      const fileName = path.basename(pathname);
      const uploadPath = path.join(db.UPLOADS_DIR, fileName);
      if (!uploadPath.startsWith(db.UPLOADS_DIR)) {
        return sendText(req, res, 403, "Forbidden");
      }
      return serveStaticFile(req, res, uploadPath, "public, max-age=604800");
    }

    if (pathname.startsWith("/uploads/materials/")) {
      const fileName = path.basename(pathname);
      const uploadPath = path.join(db.UPLOADS_MATERIALS_DIR, fileName);
      if (!uploadPath.startsWith(db.UPLOADS_MATERIALS_DIR)) {
        return sendText(req, res, 403, "Forbidden");
      }
      return serveStaticFile(req, res, uploadPath, "public, max-age=604800");
    }

    const safeRel = pathname.replace(/^\/+/, "");
    const fullPath = path.normalize(path.join(ROOT_DIR, safeRel));
    if (!fullPath.startsWith(ROOT_DIR)) {
      return sendText(req, res, 403, "Forbidden");
    }

    const cacheHeader =
      pathname.startsWith("/css/") || pathname.startsWith("/js/")
        ? "no-cache"
        : "public, max-age=3600";
    return serveStaticFile(req, res, fullPath, cacheHeader);
  } catch (err) {
    if (err && err.message === "PAYLOAD_TOO_LARGE") {
      const limitMb = IS_VERCEL ? "3 ميجابايت" : "8 ميجابايت";
      return sendJson(req, res, 413, { error: `حجم الملف أكبر من الحد المسموح (${limitMb}).` });
    }
    if (err && err.message === "INVALID_JSON") {
      return sendJson(req, res, 400, { error: "تنسيق البيانات المرسلة غير صالح." });
    }
    if (err && err.message === "INVALID_BACKUP") {
      return sendJson(req, res, 400, { error: "ملف النسخة الاحتياطية غير صالح." });
    }
    console.error("Server error:", err);
    return sendJson(req, res, 500, { error: "حدث خطأ غير متوقع في الخادم." });
  }
}

if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Alnimr Contracting site & admin running at http://localhost:${PORT}`);
  });
}

module.exports = requestHandler;
