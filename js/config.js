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

window.hasValidWhatsApp = function hasValidWhatsApp() {
  var cfg = window.SITE_CONFIG || {};
  if (window.isUnfilledValue(cfg.whatsapp)) return false;
  var digits = String(cfg.whatsapp || "").replace(/\D/g, "");
  return digits.length >= 8;
};

/**
 * يبني رابط واتساب جاهز مع الرسالة المطلوبة، ويعمل بسلاسة عند توفر الرقم.
 */
window.buildWhatsAppUrl = function buildWhatsAppUrl(customMessage) {
  var cfg = window.SITE_CONFIG || {};
  var message = (customMessage || cfg.defaultWhatsAppMessage || "").trim();
  var digits = String(cfg.whatsapp || "").replace(/\D/g, "");

  if (digits.length === 11 && digits.indexOf("07") === 0) {
    digits = "964" + digits.slice(1);
  } else if (digits.length === 10 && digits.indexOf("7") === 0) {
    digits = "964" + digits;
  }

  var encoded = encodeURIComponent(message);
  if (digits.length >= 8) {
    return "https://wa.me/" + digits + "?text=" + encoded;
  }
  return "#contact";
};
