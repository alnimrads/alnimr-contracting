/**
 * الإعدادات المركزية لموقع شركة النمر البصري للمقاولات والعقار (THE TIGER)
 * تُحدّث تلقائياً من لوحة التحكم (/admin).
 */
window.SITE_CONFIG = {
  companyNameAr: "شركة النمر البصري للمقاولات والعقار",
  companyNameEn: "THE TIGER",
  city: "البصرة",
  phone: "",
  whatsapp: "",
  address: "",
  workingHours: "",
  showPromoBanner: true,
  defaultWhatsAppMessage:
    "السلام عليكم، أود الاستفسار عن خدمات التصميم والبناء لدى شركة النمر البصري للمقاولات والعقار."
};

window.isUnfilledValue = function isUnfilledValue(val) {
  var s = String(val || "").trim();
  return !s || /^\[.*\]$/.test(s);
};

window.normalizeDigits = function normalizeDigits(val) {
  return String(val || "")
    .replace(/[٠-٩]/g, function (d) {
      return String(d.charCodeAt(0) - 0x0660);
    })
    .replace(/[۰-۹]/g, function (d) {
      return String(d.charCodeAt(0) - 0x06f0);
    });
};

window.hasValidPhone = function hasValidPhone() {
  var cfg = window.SITE_CONFIG || {};
  if (window.isUnfilledValue(cfg.phone)) return false;
  var digits = window.normalizeDigits(cfg.phone).replace(/\D/g, "");
  return digits.length >= 7;
};

window.buildTelUrl = function buildTelUrl() {
  if (!window.hasValidPhone()) return "";
  var raw = String((window.SITE_CONFIG || {}).phone || "").trim();
  var d = window.normalizeDigits(raw).replace(/\D/g, "");
  if (d.indexOf("00964") === 0) return "tel:+964" + d.slice(5);
  if (d.indexOf("964") === 0 && d.length >= 12) return "tel:+" + d;
  if (d.length === 11 && d.indexOf("07") === 0) return "tel:+964" + d.slice(1);
  if (raw.indexOf("+") === 0) return "tel:+" + d;
  return "tel:" + d;
};

window.hasValidWhatsApp = function hasValidWhatsApp() {
  var cfg = window.SITE_CONFIG || {};
  if (window.isUnfilledValue(cfg.whatsapp)) return false;
  var digits = window.normalizeDigits(cfg.whatsapp).replace(/\D/g, "");
  return digits.length >= 8;
};

/**
 * يبني رابط واتساب جاهز مع الرسالة المطلوبة، ولا يُرجع رابطاً بدون رقم حقيقي.
 */
window.buildWhatsAppUrl = function buildWhatsAppUrl(customMessage) {
  if (!window.hasValidWhatsApp()) return "";
  var cfg = window.SITE_CONFIG || {};
  var message = (customMessage || cfg.defaultWhatsAppMessage || "").trim();
  var d = window.normalizeDigits(cfg.whatsapp).replace(/\D/g, "");

  if (d.indexOf("00") === 0) {
    d = d.slice(2);
  }
  if (d.length === 11 && d.indexOf("07") === 0) {
    d = "964" + d.slice(1);
  } else if (d.length === 10 && d.indexOf("7") === 0) {
    d = "964" + d;
  }

  return "https://wa.me/" + d + "?text=" + encodeURIComponent(message);
};

window.normalizeArabicSearch = function normalizeArabicSearch(str) {
  return window
    .normalizeDigits(String(str || "").toLowerCase())
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
};

window.validateIraqiPhone = function validateIraqiPhone(raw) {
  var cleaned = window.normalizeDigits(raw).trim().replace(/[\s\-()]/g, "");
  var ok = /^(?:07[3-9]\d{8}|\+?9647[3-9]\d{8}|009647[3-9]\d{8})$/.test(cleaned);
  return {
    valid: ok,
    normalized: cleaned,
    error: ok ? "" : "يرجى إدخال رقم هاتف عراقي صحيح (مثال: 07701234567)."
  };
};

window.validateMaterialQuantity = function validateMaterialQuantity(rawVal, unit) {
  var cleanStr = window.normalizeDigits(rawVal).trim();
  var num = Number(cleanStr);
  if (!cleanStr || !Number.isFinite(num) || num <= 0) {
    return { valid: false, error: "يرجى إدخال كمية موجبة أكبر من صفر." };
  }
  var normUnit = window.normalizeArabicSearch(unit || "");
  var isIntUnit = /قطعه|كيس|طابوق|بلوك|عدد/.test(normUnit);
  if (isIntUnit && (!Number.isInteger(num) || /\./.test(cleanStr))) {
    return {
      valid: false,
      error: "الكمية لوحدة (" + (unit || "قطعة") + ") يجب أن تكون عدداً صحيحاً موجباً بدون كسور."
    };
  }
  var max = /قطعه|طابوق|بلوك/.test(normUnit) ? 50000 : /كيس/.test(normUnit) ? 5000 : 1000;
  if (num > max) {
    return {
      valid: false,
      max: max,
      error:
        "الحد الأقصى للطلب الواحد هو " +
        max.toLocaleString("en-US") +
        " " +
        (unit || "") +
        ". للكميات الأكبر تواصل معنا مباشرة."
    };
  }
  return {
    valid: true,
    value: Math.round(num * 100) / 100,
    max: max,
    isIntegerUnit: isIntUnit
  };
};
