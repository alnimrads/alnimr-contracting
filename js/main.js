(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  window.requestAnimationFrame(function () {
    window.setTimeout(function () {
      root.classList.add("all-in");
    }, 60);
  });

  var cfg = window.SITE_CONFIG || {};

  var SERVICE_DRAW_ICONS = {
    design:
      '<svg class="draw" viewBox="0 0 148 104"><path class="i" pathLength="1" style="--i:0" d="M22 92V44L74 16L126 44V92"/><path class="i" pathLength="1" style="--i:1" d="M44 92V58H104V92"/><path class="gd" pathLength="1" style="--i:2" d="M12 34H136"/><rect class="gf" x="64" y="68" width="20" height="24"/></svg>',
    build:
      '<svg class="draw" viewBox="0 0 148 104"><path class="i" pathLength="1" style="--i:0" d="M24 92V38H124V92"/><path class="i" pathLength="1" style="--i:1" d="M18 38L74 12L130 38"/><circle class="gs6" cx="74" cy="58" r="10"/><path class="gl2" pathLength="1" style="--i:2" d="M74 68V88M74 78H84"/></svg>',
    supervise:
      '<svg class="draw" viewBox="0 0 148 104"><circle class="i" pathLength="1" style="--i:0" cx="74" cy="46" r="24"/><path class="gs6" pathLength="1" style="--i:1" d="M62 46L71 55L88 37"/><path class="i" pathLength="1" style="--i:2" d="M28 86H120"/></svg>',
    realestate:
      '<svg class="draw" viewBox="0 0 148 104"><path class="i" pathLength="1" style="--i:0" d="M22 92V36L58 18L94 36V92"/><path class="i" pathLength="1" style="--i:1" d="M94 46H126V92"/><path class="gl2" pathLength="1" style="--i:2" d="M40 52H76M40 66H76"/></svg>'
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    var trimmed = String(url || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "https://" + trimmed;
  }

  function isUnfilled(val) {
    if (typeof window.isUnfilledValue === "function") {
      return window.isUnfilledValue(val);
    }
    var s = String(val || "").trim();
    return !s || /^\[.*\]$/.test(s);
  }

  function applySettings(settings) {
    if (!settings) return;
    cfg.phone = isUnfilled(settings.phone) ? "" : String(settings.phone).trim();
    cfg.whatsapp = isUnfilled(settings.whatsapp) ? "" : String(settings.whatsapp).trim();
    cfg.address = isUnfilled(settings.address) ? "" : String(settings.address).trim();
    cfg.workingHours = isUnfilled(settings.workingHours) ? "" : String(settings.workingHours).trim();

    var phoneReady = typeof window.hasValidPhone === "function" && window.hasValidPhone();
    var telUrl = phoneReady && typeof window.buildTelUrl === "function" ? window.buildTelUrl() : "";
    var waReady = typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp();
    var waDirect = waReady && typeof window.buildWhatsAppUrl === "function" ? window.buildWhatsAppUrl() : "";

    document.querySelectorAll("[data-config-row]").forEach(function (row) {
      var key = row.getAttribute("data-config-row");
      var val = key && Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : "";
      if (key === "phone") row.hidden = !phoneReady;
      else if (key === "whatsapp") row.hidden = !waReady;
      else row.hidden = isUnfilled(val);
    });

    document.querySelectorAll("[data-config-text]").forEach(function (el) {
      var key = el.getAttribute("data-config-text");
      var val = key && Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : "";
      el.textContent = isUnfilled(val) ? "" : val;
    });

    document.querySelectorAll("[data-config]").forEach(function (el) {
      var key = el.getAttribute("data-config");
      var val = key && Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : "";
      if (isUnfilled(val) || (key === "phone" && !phoneReady) || (key === "whatsapp" && !waReady)) {
        el.textContent = "";
        el.classList.remove("ok");
        return;
      }
      el.classList.add("ok");
      if (key === "phone") {
        el.innerHTML = telUrl
          ? '<a href="' + escapeHtml(telUrl) + '"><bdi>' + escapeHtml(val) + "</bdi></a>"
          : "<bdi>" + escapeHtml(val) + "</bdi>";
      } else if (key === "whatsapp") {
        el.innerHTML = waDirect
          ? '<a href="' +
            escapeHtml(waDirect) +
            '" target="_blank" rel="noopener noreferrer"><bdi>' +
            escapeHtml(val) +
            "</bdi></a>"
          : "<bdi>" + escapeHtml(val) + "</bdi>";
      } else {
        el.textContent = val;
      }
    });

    document.querySelectorAll("[data-phone-cta]").forEach(function (link) {
      if (phoneReady && telUrl) {
        link.hidden = false;
        link.setAttribute("href", telUrl);
      } else {
        link.hidden = true;
        link.removeAttribute("href");
      }
    });

    document.querySelectorAll("[data-whatsapp-cta]").forEach(function (link) {
      if (waReady && waDirect) {
        link.hidden = false;
        link.setAttribute("href", waDirect);
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      } else {
        link.hidden = true;
        link.removeAttribute("href");
        link.removeAttribute("target");
        link.removeAttribute("rel");
      }
    });

    var social = settings.social || {};
    var socialItems = [
      { key: "facebook", label: "فيسبوك" },
      { key: "instagram", label: "إنستغرام" },
      { key: "tiktok", label: "تيك توك" },
      { key: "youtube", label: "يوتيوب" }
    ].filter(function (item) {
      return Boolean(String(social[item.key] || "").trim());
    });

    [
      { rowId: "contact-social-row", boxId: "contact-social" },
      { rowId: "footer-social-row", boxId: "footer-social" }
    ].forEach(function (pair) {
      var row = document.getElementById(pair.rowId);
      var box = document.getElementById(pair.boxId);
      if (!row || !box) return;
      if (!socialItems.length) {
        row.hidden = true;
        box.innerHTML = "";
        return;
      }
      row.hidden = false;
      box.innerHTML = socialItems
        .map(function (item) {
          return (
            '<a class="social-pill" href="' +
            escapeHtml(safeUrl(social[item.key])) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(item.label) +
            "</a>"
          );
        })
        .join(" ");
    });

    var hasAnyCta = phoneReady || waReady;
    var hasAnyInfo =
      hasAnyCta ||
      !isUnfilled(cfg.address) ||
      !isUnfilled(cfg.workingHours) ||
      socialItems.length > 0;

    var headerStrip = document.getElementById("header-contact-strip");
    if (headerStrip) headerStrip.hidden = !hasAnyCta;

    var contactDirect = document.getElementById("contact-direct-actions");
    if (contactDirect) contactDirect.hidden = !hasAnyCta;

    var contactInfoList = document.getElementById("contact-info-list");
    if (contactInfoList) contactInfoList.hidden = !hasAnyInfo;

    var footerCtaRow = document.getElementById("footer-cta-row");
    if (footerCtaRow) footerCtaRow.hidden = !hasAnyCta;

    var footerContactCol = document.getElementById("footer-contact-col");
    if (footerContactCol) footerContactCol.hidden = !hasAnyInfo;

    var siteFooter = document.getElementById("site-footer");
    if (siteFooter) siteFooter.classList.toggle("site-footer--compact", !hasAnyInfo);

    var contactSection = document.getElementById("contact");
    if (contactSection) contactSection.classList.toggle("contact--no-info", !hasAnyInfo);

    var navContactLink = document.getElementById("nav-contact-link");
    if (navContactLink) navContactLink.hidden = waReady;
  }

  var currentPromoData = null;

  function applyPromo(promo) {
    if (!promo) return;
    currentPromoData = promo;
    root.classList.toggle("no-offer", !promo.enabled);

    var endDate = promo.endDate || "5/1/2027";
    var discount = promo.discount || "50%";
    var title = promo.title || "عروض رأس السنة";

    var promoText = document.getElementById("promo-text");
    if (promoText) {
      promoText.textContent =
        title + ": خصم " + discount + " على تصميم بيتك كامل، لغاية يوم " + endDate;
    }

    var pkgDiscount = document.getElementById("pkg-discount");
    var pkgOfferText = document.getElementById("pkg-offer-text");
    if (pkgDiscount) pkgDiscount.textContent = discount;
    if (pkgOfferText) {
      pkgOfferText.textContent =
        "خصم على تصميم بيتك كامل ضمن " + title + " لغاية يوم " + endDate;
    }

    var pkgPrices = document.getElementById("pkg-prices");
    if (pkgPrices) {
      var pBefore = String(promo.priceBefore || "").trim();
      var pAfter = String(promo.priceAfter || "").trim();
      if (pBefore || pAfter) {
        var fmtPrice = function (raw) {
          var n = parseIqdAmount(raw);
          return n !== null ? n.toLocaleString("en-US") + " د.ع" : raw;
        };
        pkgPrices.innerHTML =
          (pBefore ? '<span class="pkg-price-before">قبل الخصم: <s>' + escapeHtml(fmtPrice(pBefore)) + "</s></span>" : "") +
          (pAfter ? '<span class="pkg-price-after">بعد الخصم: <strong>' + escapeHtml(fmtPrice(pAfter)) + "</strong></span>" : "");
        pkgPrices.hidden = false;
      } else {
        pkgPrices.innerHTML = "";
        pkgPrices.hidden = true;
      }
    }

    var svcLabel = promo.enabled
      ? "باقة تصميم بيتك الكاملة (عرض " + discount + " — لغاية " + endDate + ")"
      : "باقة تصميم بيتك الكاملة";

    document.querySelectorAll("[data-select-service]").forEach(function (btn) {
      btn.setAttribute("data-select-service", svcLabel);
    });
  }

  function renderServices(services, promo) {
    var grid = document.getElementById("services-grid");
    if (grid && Array.isArray(services) && services.length) {
      grid.innerHTML = services
        .map(function (svc) {
          var iconSvg = SERVICE_DRAW_ICONS[svc.icon_key] || SERVICE_DRAW_ICONS.design;
          var lines = String(svc.description || "")
            .split(/\r?\n/)
            .map(function (l) {
              return l.trim();
            })
            .filter(Boolean);
          var descHtml = lines
            .map(function (l) {
              return "<span>" + escapeHtml(l) + "</span>";
            })
            .join("");
          return (
            '<li class="rv in">' +
            '<div class="ico" aria-hidden="true">' +
            iconSvg +
            "</div>" +
            "<h3>" +
            escapeHtml(svc.title) +
            "</h3>" +
            "<p>" +
            descHtml +
            "</p>" +
            "</li>"
          );
        })
        .join("");
    }

    var select = document.getElementById("f-service");
    if (select && Array.isArray(services) && services.length) {
      var promoLabel =
        promo && promo.enabled
          ? "باقة تصميم بيتك الكاملة (عرض " +
            (promo.discount || "50%") +
            " — لغاية " +
            (promo.endDate || "5/1/2027") +
            ")"
          : "باقة تصميم بيتك الكاملة";
      var currentVal = select.value;
      var optionsHtml =
        '<option value="" disabled selected>اختر نوع الخدمة</option>' +
        '<option value="' +
        escapeHtml(promoLabel) +
        '">' +
        escapeHtml(promoLabel) +
        "</option>";

      services.forEach(function (svc) {
        optionsHtml +=
          '<option value="' + escapeHtml(svc.title) + '">' + escapeHtml(svc.title) + "</option>";
      });
      select.innerHTML = optionsHtml;
      if (currentVal) select.value = currentVal;
    }
  }

  function renderProjects(projects) {
    var section = document.getElementById("projects");
    var grid = document.getElementById("projects-grid");
    var navLink = document.getElementById("nav-projects-link");
    var footLink = document.getElementById("footer-projects-link");
    var realProjects = Array.isArray(projects)
      ? projects.filter(function (p) {
          return Boolean(p && String(p.image_url || "").trim());
        })
      : [];

    if (!realProjects.length) {
      if (section) section.hidden = true;
      if (grid) grid.innerHTML = "";
      if (navLink) navLink.hidden = true;
      if (footLink) footLink.hidden = true;
      return;
    }

    if (section) section.hidden = false;
    if (navLink) navLink.hidden = false;
    if (footLink) footLink.hidden = false;
    if (!grid) return;

    grid.innerHTML = realProjects
      .map(function (p) {
        var areaLine = p.description
          ? escapeHtml(p.area) + " — " + escapeHtml(p.description)
          : escapeHtml(p.area);

        return (
          '<li class="rv in">' +
          '<div class="shot"><img src="' +
          escapeHtml(p.image_url) +
          '" alt="' +
          escapeHtml(p.title) +
          '" loading="lazy"></div>' +
          "<h3>" +
          escapeHtml(p.title) +
          "</h3>" +
          '<p class="area">' +
          areaLine +
          "</p>" +
          "</li>"
        );
      })
      .join("");
  }

  function renderFaqs(faqs) {
    var list = document.getElementById("faq-list");
    if (!list || !Array.isArray(faqs) || !faqs.length) return;
    list.innerHTML = faqs
      .map(function (f) {
        var cleanAnswer = String(f.answer || "").replace(/\s*\(\[[^\]]+\]\)/g, "");
        return (
          '<div class="rv in">' +
          "<dt>" +
          escapeHtml(f.question) +
          "</dt>" +
          "<dd>" +
          escapeHtml(cleanAnswer) +
          "</dd>" +
          "</div>"
        );
      })
      .join("");
  }

  function hydrateSiteData(data) {
    if (!data) return;
    applySettings(data.settings);
    applyPromo(data.promo);
    renderServices(data.services, data.promo);
    renderProjects(data.projects);
    renderFaqs(data.faqs);
    if (Array.isArray(data.materials)) {
      initMaterialsCatalog(data.materials);
    }
  }

  // -------------------------------------------------------------------------
  // قسم تجهيز مواد البناء + قائمة التجهيز (Cart) — أيقونات أيزومترية فنية
  // -------------------------------------------------------------------------
  var MATERIAL_ICONS = {
    cement:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="14,34 32,26 50,34 32,42"/><path d="M14,34v14l18,8l18,-8V34"/><polygon class="g" points="16,22 32,15 48,22 32,29"/><path class="g" d="M16,22v9l16,7l16,-7V22"/><line x1="32" y1="42" x2="32" y2="56"/></svg>',
    aggregate:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 48L24 22l10 12 8-10 14 24Z"/><path class="g" d="M16 48l9-12 8 6 9-9 8 15"/><circle class="g" cx="26" cy="40" r="1.5"/><circle class="g" cx="38" cy="42" r="1.5"/><circle cx="32" cy="36" r="1.5"/></svg>',
    rebar:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 50L48 14M18 52L54 16M10 44L42 12"/><path class="g" d="M22 32l8 8M30 24l8 8M38 16l8 8"/></svg>',
    stirrup:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="18" y="18" width="28" height="28" rx="3"/><rect class="g" x="23" y="23" width="18" height="18" rx="2"/><path class="g" d="M18 18l8-6M46 18l6 6"/></svg>',
    brick:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="10,28 32,18 54,28 32,38"/><path d="M10,28v14l22,10l22,-10V28"/><line x1="32" y1="38" x2="32" y2="52"/><ellipse class="g" cx="24" cy="28" rx="3" ry="1.8"/><ellipse class="g" cx="32" cy="25" rx="3" ry="1.8"/><ellipse class="g" cx="40" cy="28" rx="3" ry="1.8"/></svg>',
    block:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="10,26 32,16 54,26 32,36"/><path d="M10,26v16l22,10l22,-10V26"/><line x1="32" y1="36" x2="32" y2="52"/><polygon class="g" points="20,26 27,23 33,26 26,29"/><polygon class="g" points="32,26 39,23 45,26 38,29"/></svg>',
    plaster:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 14h26l4 36H12Z"/><path class="g" d="M20 26h18M20 34h14"/><path class="g" d="M44 42l12-10-4-4-12 10Z"/></svg>',
    tile:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,12 54,23 32,34 10,23"/><path class="g" d="M14,32l18,9l18,-9M14,41l18,9l18,-9"/><line class="g" x1="21" y1="18" x2="43" y2="29"/><line class="g" x1="43" y1="18" x2="21" y2="29"/></svg>'
  };

  var materialsState = {
    all: [],
    category: "الكل",
    query: "",
    cart: [],
    selectedVariant: {},
    activeImage: {}
  };

  function getMaterialImages(m) {
    if (Array.isArray(m.images) && m.images.length) return m.images;
    return m.image_url ? [m.image_url] : [];
  }

  function getMaterialVariants(m) {
    return Array.isArray(m.variants) ? m.variants : [];
  }

  function getActiveVariant(m) {
    var variants = getMaterialVariants(m);
    if (!variants.length) return null;
    var idx = Number(materialsState.selectedVariant[m.id] || 0);
    if (!Number.isFinite(idx) || idx < 0 || idx >= variants.length) idx = 0;
    return variants[idx];
  }

  function getEffectiveMaterialState(m) {
    var v = getActiveVariant(m);
    var unit = (v && v.unit) || m.unit || "";
    var price = v ? String(v.price || "").trim() : String(m.price || "").trim();
    var inStock = m.in_stock !== 0 && (!v || v.in_stock !== false);
    var variantLabel = v ? v.label : "";
    var key = m.id + "::" + variantLabel;
    return {
      variant: v,
      variantLabel: variantLabel,
      unit: unit,
      price: price,
      inStock: inStock,
      key: key
    };
  }

  function parseIqdAmount(raw) {
    var s = typeof window.normalizeDigits === "function" ? window.normalizeDigits(raw) : String(raw || "");
    s = s.replace(/د\.?\s*ع|دينار|iqd|,/gi, "").replace(/\s+/g, "").trim();
    if (!s || !/^\d+(?:\.\d+)?$/.test(s)) return null;
    var n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function formatPriceIqd(raw, unit) {
    var trimmed = String(raw || "").trim();
    if (!trimmed) return "اسأل عن السعر";
    var num = parseIqdAmount(trimmed);
    if (num !== null) {
      return num.toLocaleString("en-US") + " د.ع" + (unit ? " / " + unit : "");
    }
    return trimmed + (unit && trimmed.indexOf(unit) === -1 ? " / " + unit : "");
  }

  function openWhatsAppDirectly(waUrl) {
    if (!waUrl) return;
    var win = null;
    try {
      win = window.open(waUrl, "_blank", "noopener,noreferrer");
    } catch {
      win = null;
    }
    if (!win) {
      window.location.href = waUrl;
    }
  }

  function syncOverlayBodyClass() {
    var drawerOpen = !document.getElementById("supply-drawer")?.hidden;
    var matLbOpen = !document.getElementById("mat-gallery-lightbox")?.hidden;
    var projLbOpen = !document.getElementById("project-lightbox")?.hidden;
    document.body.classList.toggle("overlay-open", Boolean(drawerOpen || matLbOpen || projLbOpen));
  }

  function loadCart() {
    try {
      var raw = window.localStorage.getItem("alnimr_supply_cart");
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        materialsState.cart = parsed.map(function (c) {
          var vLabel = String(c.variant || "").trim();
          return {
            key: c.key || c.id + "::" + vLabel,
            id: Number(c.id) || 0,
            name: String(c.name || ""),
            variant: vLabel,
            unit: String(c.unit || ""),
            price: String(c.price || ""),
            quantity: Number(c.quantity) || 1
          };
        });
      }
    } catch {
      materialsState.cart = [];
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem("alnimr_supply_cart", JSON.stringify(materialsState.cart));
    } catch {
      // تجاهل خطأ التخزين المحلي
    }
  }

  function updateCartBadges() {
    var count = materialsState.cart.length;
    var inlineCount = document.getElementById("inline-cart-count");
    var fabCount = document.getElementById("fab-cart-count");
    var clearBtn = document.getElementById("supply-clear-all");
    if (inlineCount) inlineCount.textContent = String(count);
    if (fabCount) fabCount.textContent = String(count);
    if (clearBtn) clearBtn.hidden = count === 0;
  }

  function renderSupplySummary() {
    var box = document.getElementById("supply-summary-box");
    if (!box) return;
    if (!materialsState.cart.length) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    var pricedTotal = 0;
    var pricedCount = 0;
    var unpricedCount = 0;
    materialsState.cart.forEach(function (item) {
      var unitAmount = parseIqdAmount(item.price);
      if (unitAmount !== null) {
        pricedTotal += unitAmount * (Number(item.quantity) || 0);
        pricedCount += 1;
      } else {
        unpricedCount += 1;
      }
    });

    var mainLine =
      pricedCount > 0
        ? '<div class="supply-summary__total"><span>المجموع التقديري (للمواد المسعّرة فقط):</span><strong>' +
          escapeHtml(Math.round(pricedTotal).toLocaleString("en-US")) +
          " د.ع</strong></div>" +
          (unpricedCount > 0
            ? '<p class="supply-summary__sub">يشمل التقدير ' +
              pricedCount +
              " مادة مسعّرة، وتوجد " +
              unpricedCount +
              " مادة بدون سعر معلن.</p>"
            : "")
        : '<p class="supply-summary__sub">المواد المختارة بدون أسعار معلنة حالياً — يتم تحديد التسعيرة عند التواصل.</p>';

    box.innerHTML =
      mainLine +
      '<p class="supply-summary__note">تنبيه: الأسعار والمجموع التقديري استرشاديان فقط، والسعر النهائي يُؤكَّد بالتواصل مع الشركة.</p>';
    box.hidden = false;
  }

  function showDrawerQtyAlert(msg) {
    var alertEl = document.getElementById("supply-qty-alert");
    if (!alertEl) return;
    if (!msg) {
      alertEl.hidden = true;
      alertEl.textContent = "";
      return;
    }
    alertEl.textContent = msg;
    alertEl.hidden = false;
  }

  function renderSupplyDrawerItems() {
    var listEl = document.getElementById("supply-items-list");
    if (!listEl) return;
    showDrawerQtyAlert("");
    if (!materialsState.cart.length) {
      listEl.innerHTML =
        '<div class="mat-empty">قائمة التجهيز فارغة حالياً. اختر المواد وأضفها من قسم تجهيز مواد البناء.</div>';
      renderSupplySummary();
      return;
    }

    listEl.innerHTML = materialsState.cart
      .map(function (item, idx) {
        var priceText = formatPriceIqd(item.price, item.unit);
        var variantBadge = item.variant
          ? '<div class="supply-item__variant">القياس/النوع: ' + escapeHtml(item.variant) + "</div>"
          : "";
        return (
          '<div class="supply-item" data-cart-index="' +
          idx +
          '">' +
          '<div class="supply-item__top">' +
          "<strong>" +
          escapeHtml(item.name) +
          "</strong>" +
          '<button type="button" class="supply-item__remove" data-cart-remove="' +
          idx +
          '">حذف</button>' +
          "</div>" +
          variantBadge +
          '<div class="supply-item__bottom">' +
          '<span>الوحدة: ' +
          escapeHtml(item.unit) +
          " · " +
          escapeHtml(priceText) +
          "</span>" +
          '<div class="qty-stepper">' +
          '<button type="button" data-cart-dec="' +
          idx +
          '" aria-label="إنقاص الكمية">−</button>' +
          '<input type="text" inputmode="numeric" value="' +
          escapeHtml(item.quantity) +
          '" data-cart-qty="' +
          idx +
          '" aria-label="الكمية">' +
          '<button type="button" data-cart-inc="' +
          idx +
          '" aria-label="زيادة الكمية">+</button>' +
          "</div>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    renderSupplySummary();
  }

  function renderMaterialCategories() {
    var catsEl = document.getElementById("mat-cats");
    if (!catsEl) return;
    var seen = new Set(["الكل"]);
    materialsState.all.forEach(function (m) {
      if (m.category) seen.add(m.category);
    });
    catsEl.innerHTML = Array.from(seen)
      .map(function (cat) {
        var active = materialsState.category === cat ? " is-active" : "";
        return (
          '<button type="button" class="mat-cat-btn' +
          active +
          '" data-mat-cat="' +
          escapeHtml(cat) +
          '">' +
          escapeHtml(cat) +
          "</button>"
        );
      })
      .join("");
  }

  function renderMaterialsGrid() {
    var grid = document.getElementById("materials-grid");
    if (!grid) return;

    var normFn =
      typeof window.normalizeArabicSearch === "function"
        ? window.normalizeArabicSearch
        : function (s) {
            return String(s || "").toLowerCase().trim();
          };
    var q = normFn(materialsState.query);
    var filtered = materialsState.all.filter(function (m) {
      if (materialsState.category !== "الكل" && m.category !== materialsState.category) return false;
      if (q) {
        var vText = getMaterialVariants(m)
          .map(function (v) {
            return v.label;
          })
          .join(" ");
        var hay = normFn(m.name + " " + m.category + " " + m.unit + " " + vText);
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!filtered.length) {
      grid.innerHTML = '<li class="mat-empty">لا توجد مواد مطابقة للبحث أو التصنيف المحدد.</li>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (m) {
        var images = getMaterialImages(m);
        var activeImgIdx = Number(materialsState.activeImage[m.id] || 0);
        if (!Number.isFinite(activeImgIdx) || activeImgIdx < 0 || activeImgIdx >= images.length) {
          activeImgIdx = 0;
        }
        var media = images.length
          ? '<img src="' +
            escapeHtml(images[activeImgIdx]) +
            '" alt="' +
            escapeHtml(m.name) +
            '" loading="lazy" data-open-gallery="' +
            m.id +
            '" data-img-idx="' +
            activeImgIdx +
            '">'
          : MATERIAL_ICONS[m.icon_key] || MATERIAL_ICONS.cement;

        var imgCounter =
          images.length > 0
            ? '<span class="mat-img-counter">' + (activeImgIdx + 1) + " / " + images.length + "</span>"
            : "";
        var mediaNav =
          images.length > 1
            ? '<button type="button" class="mat-media-nav mat-media-nav--prev" data-card-img-nav="prev" data-material-id="' +
              m.id +
              '" aria-label="الصورة السابقة">‹</button>' +
              '<button type="button" class="mat-media-nav mat-media-nav--next" data-card-img-nav="next" data-material-id="' +
              m.id +
              '" aria-label="الصورة التالية">›</button>'
            : "";

        var thumbsHtml =
          images.length > 1
            ? '<div class="mat-thumbs">' +
              images
                .map(function (u, idx) {
                  var cls = idx === activeImgIdx ? "mat-thumb is-active" : "mat-thumb";
                  return (
                    '<button type="button" class="' +
                    cls +
                    '" data-open-gallery="' +
                    m.id +
                    '" data-img-idx="' +
                    idx +
                    '" aria-label="تكبير صورة ' +
                    (idx + 1) +
                    '">' +
                    '<img src="' +
                    escapeHtml(u) +
                    '" alt="" loading="lazy">' +
                    "</button>"
                  );
                })
                .join("") +
              "</div>"
            : "";

        var eff = getEffectiveMaterialState(m);
        var stockBadge = eff.inStock
          ? '<span class="mat-stock mat-stock--in">متوفر</span>'
          : '<span class="mat-stock mat-stock--out">غير متوفر</span>';
        var priceLabel = escapeHtml(formatPriceIqd(eff.price, eff.unit));

        var variants = getMaterialVariants(m);
        var activeVarIdx = Number(materialsState.selectedVariant[m.id] || 0);
        if (activeVarIdx < 0 || activeVarIdx >= variants.length) activeVarIdx = 0;

        var variantsHtml = variants.length
          ? '<div class="mat-variants" role="group" aria-label="الأنواع والقياسات">' +
            variants
              .map(function (v, idx) {
                var cls = "mat-var-pill";
                if (idx === activeVarIdx) cls += " is-active";
                if (v.in_stock === false) cls += " is-out";
                return (
                  '<button type="button" class="' +
                  cls +
                  '" data-select-variant="' +
                  m.id +
                  '" data-var-idx="' +
                  idx +
                  '">' +
                  escapeHtml(v.label) +
                  "</button>"
                );
              })
              .join("") +
            "</div>"
          : "";

        var inCartItem = materialsState.cart.find(function (c) {
          return c.key === eff.key;
        });
        var inCartBadge = inCartItem
          ? '<span class="mat-in-cart">في قائمتك: ' +
            escapeHtml(inCartItem.quantity) +
            " " +
            escapeHtml(eff.unit) +
            "</span>"
          : "";

        return (
          '<li class="mat-card" data-material-id="' +
          m.id +
          '">' +
          '<div class="mat-media' +
          (images.length ? " mat-media--has-img" : "") +
          '">' +
          media +
          mediaNav +
          imgCounter +
          stockBadge +
          inCartBadge +
          "</div>" +
          thumbsHtml +
          '<div class="mat-body">' +
          '<span class="mat-cat-tag">' +
          escapeHtml(m.category) +
          "</span>" +
          "<h3>" +
          escapeHtml(m.name) +
          "</h3>" +
          variantsHtml +
          '<div class="mat-meta">' +
          "<span>الوحدة: <strong>" +
          escapeHtml(eff.unit) +
          "</strong></span>" +
          '<span class="mat-price">' +
          priceLabel +
          "</span>" +
          "</div>" +
          '<div class="mat-controls">' +
          '<div class="qty-stepper">' +
          '<button type="button" class="mat-qty-dec" aria-label="إنقاص الكمية">−</button>' +
          '<input type="text" inputmode="numeric" class="mat-qty-input" value="1" aria-label="الكمية">' +
          '<button type="button" class="mat-qty-inc" aria-label="زيادة الكمية">+</button>' +
          "</div>" +
          '<p class="qty-alert" role="alert" hidden></p>' +
          '<button type="button" class="btn btn-navy mat-add-btn" data-add-material="' +
          m.id +
          '"' +
          (eff.inStock ? "" : " disabled") +
          ">" +
          (eff.inStock ? "أضف لقائمة التجهيز" : "غير متوفر حالياً") +
          "</button>" +
          "</div>" +
          "</div>" +
          "</li>"
        );
      })
      .join("");
  }

  function initMaterialsCatalog(materials) {
    materialsState.all = Array.isArray(materials) ? materials : [];
    loadCart();
    renderMaterialCategories();
    renderMaterialsGrid();
    updateCartBadges();
    renderSupplyDrawerItems();

    var searchEl = document.getElementById("mat-search");
    var searchClearEl = document.getElementById("mat-search-clear");
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = "1";
      searchEl.addEventListener("input", function () {
        materialsState.query = searchEl.value || "";
        if (searchClearEl) searchClearEl.hidden = !materialsState.query.trim();
        renderMaterialsGrid();
      });
    }
    if (searchClearEl && !searchClearEl.dataset.bound) {
      searchClearEl.dataset.bound = "1";
      searchClearEl.addEventListener("click", function () {
        if (searchEl) searchEl.value = "";
        materialsState.query = "";
        searchClearEl.hidden = true;
        renderMaterialsGrid();
        if (searchEl) searchEl.focus();
      });
    }

    var catsEl = document.getElementById("mat-cats");
    if (catsEl && !catsEl.dataset.bound) {
      catsEl.dataset.bound = "1";
      catsEl.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-mat-cat]");
        if (!btn) return;
        materialsState.category = btn.getAttribute("data-mat-cat") || "الكل";
        renderMaterialCategories();
        renderMaterialsGrid();
      });
    }

    // نافذة معرض الصور المكبر للمواد
    var matLb = document.getElementById("mat-gallery-lightbox");
    var matLbImg = document.getElementById("mat-lb-img");
    var matLbTitle = document.getElementById("mat-lb-title");
    var matLbCounter = document.getElementById("mat-lb-counter");
    var matLbThumbs = document.getElementById("mat-lb-thumbs");
    var matLbState = { mat: null, idx: 0 };

    function renderMatLightbox() {
      if (!matLb || !matLbState.mat) return;
      var imgs = getMaterialImages(matLbState.mat);
      if (!imgs.length) return;
      var idx = ((matLbState.idx % imgs.length) + imgs.length) % imgs.length;
      matLbState.idx = idx;
      if (matLbImg) {
        matLbImg.src = imgs[idx];
        matLbImg.alt = matLbState.mat.name;
      }
      if (matLbTitle) matLbTitle.textContent = matLbState.mat.name;
      if (matLbCounter) matLbCounter.textContent = idx + 1 + " / " + imgs.length;
      var prevBtn = document.getElementById("mat-lb-prev");
      var nextBtn = document.getElementById("mat-lb-next");
      if (prevBtn) prevBtn.hidden = imgs.length <= 1;
      if (nextBtn) nextBtn.hidden = imgs.length <= 1;
      if (matLbThumbs) {
        matLbThumbs.hidden = imgs.length <= 1;
        matLbThumbs.innerHTML =
          imgs.length > 1
            ? imgs
                .map(function (u, i) {
                  return (
                    '<button type="button" class="' +
                    (i === idx ? "mat-thumb is-active" : "mat-thumb") +
                    '" data-lb-thumb="' +
                    i +
                    '"><img src="' +
                    escapeHtml(u) +
                    '" alt=""></button>'
                  );
                })
                .join("")
            : "";
      }
    }

    function openMatLightbox(matId, startIdx) {
      var m = materialsState.all.find(function (item) {
        return item.id === matId;
      });
      if (!m || !matLb) return;
      var imgs = getMaterialImages(m);
      if (!imgs.length) return;
      matLbState.mat = m;
      matLbState.idx = Number(startIdx) || 0;
      renderMatLightbox();
      matLb.hidden = false;
      syncOverlayBodyClass();
    }

    if (matLb && !matLb.dataset.bound) {
      matLb.dataset.bound = "1";
      var matLbClose = document.getElementById("mat-lb-close");
      function closeMatLb() {
        matLb.hidden = true;
        syncOverlayBodyClass();
      }
      if (matLbClose) matLbClose.addEventListener("click", closeMatLb);
      matLb.addEventListener("click", function (e) {
        if (e.target === matLb) closeMatLb();
      });
      var matLbPrev = document.getElementById("mat-lb-prev");
      var matLbNext = document.getElementById("mat-lb-next");
      if (matLbPrev) {
        matLbPrev.addEventListener("click", function () {
          matLbState.idx -= 1;
          renderMatLightbox();
        });
      }
      if (matLbNext) {
        matLbNext.addEventListener("click", function () {
          matLbState.idx += 1;
          renderMatLightbox();
        });
      }
      if (matLbThumbs) {
        matLbThumbs.addEventListener("click", function (e) {
          var tBtn = e.target.closest("[data-lb-thumb]");
          if (!tBtn) return;
          matLbState.idx = Number(tBtn.getAttribute("data-lb-thumb")) || 0;
          renderMatLightbox();
        });
      }
      document.addEventListener("keydown", function (e) {
        if (matLb.hidden) return;
        if (e.key === "Escape") closeMatLb();
        else if (e.key === "ArrowLeft") {
          matLbState.idx += 1;
          renderMatLightbox();
        } else if (e.key === "ArrowRight") {
          matLbState.idx -= 1;
          renderMatLightbox();
        }
      });
    }

    var grid = document.getElementById("materials-grid");
    if (grid && !grid.dataset.bound) {
      grid.dataset.bound = "1";
      grid.addEventListener("click", function (e) {
        var card = e.target.closest(".mat-card");
        if (!card) return;
        var matId = Number(card.getAttribute("data-material-id"));
        var mat = materialsState.all.find(function (m) {
          return m.id === matId;
        });
        if (!mat) return;

        var imgNav = e.target.closest("[data-card-img-nav]");
        if (imgNav) {
          var imgs = getMaterialImages(mat);
          if (imgs.length > 1) {
            var dir = imgNav.getAttribute("data-card-img-nav") === "next" ? 1 : -1;
            var cur = Number(materialsState.activeImage[matId] || 0);
            materialsState.activeImage[matId] = (cur + dir + imgs.length) % imgs.length;
            renderMaterialsGrid();
          }
          return;
        }

        var galleryBtn = e.target.closest("[data-open-gallery]");
        if (galleryBtn) {
          var imgIdx = Number(galleryBtn.getAttribute("data-img-idx") || 0);
          materialsState.activeImage[matId] = imgIdx;
          renderMaterialsGrid();
          openMatLightbox(matId, imgIdx);
          return;
        }

        var varBtn = e.target.closest("[data-select-variant]");
        if (varBtn) {
          var vIdx = Number(varBtn.getAttribute("data-var-idx") || 0);
          materialsState.selectedVariant[matId] = vIdx;
          renderMaterialsGrid();
          return;
        }

        var qtyInput = card.querySelector(".mat-qty-input");
        var qtyAlert = card.querySelector(".qty-alert");
        var eff = getEffectiveMaterialState(mat);

        if (e.target.closest(".mat-qty-inc") && qtyInput) {
          var curVal = Number(typeof window.normalizeDigits === "function" ? window.normalizeDigits(qtyInput.value) : qtyInput.value) || 0;
          var nextVal = Math.max(1, Math.floor(curVal) + 1);
          var incCheck = window.validateMaterialQuantity(nextVal, eff.unit);
          if (!incCheck.valid) {
            if (qtyAlert) {
              qtyAlert.textContent = incCheck.error;
              qtyAlert.hidden = false;
            }
          } else {
            qtyInput.value = String(incCheck.value);
            if (qtyAlert) qtyAlert.hidden = true;
          }
          return;
        }
        if (e.target.closest(".mat-qty-dec") && qtyInput) {
          var curD = Number(typeof window.normalizeDigits === "function" ? window.normalizeDigits(qtyInput.value) : qtyInput.value) || 1;
          qtyInput.value = String(Math.max(1, Math.floor(curD) - 1));
          if (qtyAlert) qtyAlert.hidden = true;
          return;
        }

        var addBtn = e.target.closest("[data-add-material]");
        if (addBtn) {
          var qCheck = window.validateMaterialQuantity(qtyInput ? qtyInput.value : "1", eff.unit);
          if (!qCheck.valid) {
            if (qtyAlert) {
              qtyAlert.textContent = qCheck.error;
              qtyAlert.hidden = false;
            }
            if (qtyInput) qtyInput.focus();
            return;
          }

          var existing = materialsState.cart.find(function (c) {
            return c.key === eff.key;
          });
          var nextTotal = (existing ? existing.quantity : 0) + qCheck.value;
          if (qCheck.max && nextTotal > qCheck.max) {
            if (qtyAlert) {
              qtyAlert.textContent =
                "الحد الأقصى للطلب الواحد هو " +
                qCheck.max.toLocaleString("en-US") +
                " " +
                eff.unit +
                " (المجموع الحالي في القائمة يتجاوز الحد).";
              qtyAlert.hidden = false;
            }
            return;
          }

          if (qtyAlert) qtyAlert.hidden = true;
          if (existing) {
            existing.quantity = Math.round(nextTotal * 100) / 100;
            existing.price = eff.price;
            existing.unit = eff.unit;
          } else {
            materialsState.cart.push({
              key: eff.key,
              id: mat.id,
              name: mat.name,
              variant: eff.variantLabel,
              unit: eff.unit,
              price: eff.price,
              quantity: qCheck.value
            });
          }
          saveCart();
          updateCartBadges();
          renderMaterialsGrid();
          renderSupplyDrawerItems();

          var updatedCardBtn = grid.querySelector('[data-add-material="' + matId + '"]');
          if (updatedCardBtn) {
            var prevText = updatedCardBtn.textContent;
            updatedCardBtn.textContent = "تمت الإضافة ✓";
            window.setTimeout(function () {
              updatedCardBtn.textContent = prevText;
            }, 900);
          }
        }
      });

      grid.addEventListener("input", function (e) {
        if (!e.target.classList.contains("mat-qty-input")) return;
        var card = e.target.closest(".mat-card");
        if (!card) return;
        var matId = Number(card.getAttribute("data-material-id"));
        var mat = materialsState.all.find(function (m) {
          return m.id === matId;
        });
        if (!mat) return;
        var eff = getEffectiveMaterialState(mat);
        var qtyAlert = card.querySelector(".qty-alert");
        var check = window.validateMaterialQuantity(e.target.value, eff.unit);
        if (qtyAlert) {
          if (!check.valid) {
            qtyAlert.textContent = check.error;
            qtyAlert.hidden = false;
          } else {
            qtyAlert.hidden = true;
          }
        }
      });
    }

    var drawer = document.getElementById("supply-drawer");
    var backdrop = document.getElementById("supply-backdrop");
    function setDrawerOpen(open) {
      if (!drawer || !backdrop) return;
      drawer.hidden = !open;
      backdrop.hidden = !open;
      syncOverlayBodyClass();
      if (open) {
        renderSupplyDrawerItems();
      }
    }

    ["supply-fab", "open-supply-inline"].forEach(function (btnId) {
      var btn = document.getElementById(btnId);
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () {
          setDrawerOpen(true);
        });
      }
    });

    var closeBtn = document.getElementById("supply-close");
    if (closeBtn && !closeBtn.dataset.bound) {
      closeBtn.dataset.bound = "1";
      closeBtn.addEventListener("click", function () {
        setDrawerOpen(false);
      });
    }
    if (backdrop && !backdrop.dataset.bound) {
      backdrop.dataset.bound = "1";
      backdrop.addEventListener("click", function () {
        setDrawerOpen(false);
      });
    }

    var clearAllBtn = document.getElementById("supply-clear-all");
    if (clearAllBtn && !clearAllBtn.dataset.bound) {
      clearAllBtn.dataset.bound = "1";
      clearAllBtn.addEventListener("click", function () {
        materialsState.cart = [];
        saveCart();
        updateCartBadges();
        renderMaterialsGrid();
        renderSupplyDrawerItems();
      });
    }

    var listEl = document.getElementById("supply-items-list");
    if (listEl && !listEl.dataset.bound) {
      listEl.dataset.bound = "1";
      listEl.addEventListener("click", function (e) {
        var rem = e.target.closest("[data-cart-remove]");
        if (rem) {
          materialsState.cart.splice(Number(rem.getAttribute("data-cart-remove")), 1);
          saveCart();
          updateCartBadges();
          renderMaterialsGrid();
          renderSupplyDrawerItems();
          return;
        }
        var inc = e.target.closest("[data-cart-inc]");
        if (inc) {
          var iIdx = Number(inc.getAttribute("data-cart-inc"));
          var iItem = materialsState.cart[iIdx];
          if (iItem) {
            var incRes = window.validateMaterialQuantity(iItem.quantity + 1, iItem.unit);
            if (!incRes.valid) {
              showDrawerQtyAlert(incRes.error);
              return;
            }
            iItem.quantity = incRes.value;
            saveCart();
            renderMaterialsGrid();
            renderSupplyDrawerItems();
          }
          return;
        }
        var dec = e.target.closest("[data-cart-dec]");
        if (dec) {
          var dIdx = Number(dec.getAttribute("data-cart-dec"));
          if (materialsState.cart[dIdx]) {
            materialsState.cart[dIdx].quantity = Math.max(1, materialsState.cart[dIdx].quantity - 1);
            saveCart();
            renderMaterialsGrid();
            renderSupplyDrawerItems();
          }
        }
      });

      listEl.addEventListener("change", function (e) {
        if (!e.target.hasAttribute("data-cart-qty")) return;
        var idx = Number(e.target.getAttribute("data-cart-qty"));
        var cItem = materialsState.cart[idx];
        if (!cItem) return;
        var check = window.validateMaterialQuantity(e.target.value, cItem.unit);
        if (!check.valid) {
          showDrawerQtyAlert(check.error);
          e.target.value = String(cItem.quantity);
          return;
        }
        showDrawerQtyAlert("");
        cItem.quantity = check.value;
        saveCart();
        renderMaterialsGrid();
        renderSupplySummary();
      });
    }

    var supplyForm = document.getElementById("supply-form");
    if (supplyForm && !supplyForm.dataset.bound) {
      supplyForm.dataset.bound = "1";
      supplyForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var errEl = document.getElementById("supply-error");
        var doneEl = document.getElementById("supply-done");
        var submitBtn = document.getElementById("supply-submit-btn");
        if (errEl) errEl.textContent = "";
        if (doneEl) doneEl.hidden = true;

        if (!materialsState.cart.length) {
          if (errEl) errEl.textContent = "يرجى إضافة مادة واحدة على الأقل إلى قائمة التجهيز.";
          return;
        }

        for (var ci = 0; ci < materialsState.cart.length; ci += 1) {
          var cRow = materialsState.cart[ci];
          var qCheck = window.validateMaterialQuantity(cRow.quantity, cRow.unit);
          if (!qCheck.valid) {
            if (errEl) errEl.textContent = cRow.name + ": " + qCheck.error;
            return;
          }
        }

        var name = (document.getElementById("s-name").value || "").trim();
        var phone = (document.getElementById("s-phone").value || "").trim();
        var area = (document.getElementById("s-area").value || "").trim();
        var detailedAddress = (document.getElementById("s-address")?.value || "").trim();
        var note = (document.getElementById("s-note").value || "").trim();
        var websiteUrl = (document.getElementById("s-website")?.value || "").trim();

        if (!name || !phone || !area) {
          if (errEl) errEl.textContent = "يرجى إدخال الاسم ورقم الهاتف والمنطقة.";
          return;
        }

        var phoneCheck = window.validateIraqiPhone(phone);
        if (!phoneCheck.valid) {
          if (errEl) errEl.textContent = phoneCheck.error;
          return;
        }

        var orderedItems = materialsState.cart.slice();
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "جاري إرسال القائمة...";
        }

        try {
          var res = await fetch("/api/public/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderType: "materials",
              name: name,
              phone: phone,
              area: area,
              detailedAddress: detailedAddress,
              message: note,
              items: orderedItems,
              website_url: websiteUrl
            })
          });
          var payload = await res.json().catch(function () {
            return {};
          });
          if (!res.ok) {
            if (errEl) errEl.textContent = payload.error || "تعذر إرسال الطلب، يرجى المحاولة مرة أخرى.";
            return;
          }

          var pricedTotal = 0;
          var pricedCount = 0;
          orderedItems.forEach(function (it) {
            var amt = parseIqdAmount(it.price);
            if (amt !== null) {
              pricedTotal += amt * (Number(it.quantity) || 0);
              pricedCount += 1;
            }
          });

          var lines = [
            "السلام عليكم شركة النمر البصري للمقاولات والعقار (THE TIGER)،",
            "طلب تجهيز مواد بناء" + (payload && payload.id ? " (رقم #" + payload.id + ")" : "") + ":",
            "• الاسم: " + name,
            "• رقم الهاتف: " + phone,
            "• المنطقة: " + area
          ];
          if (detailedAddress) lines.push("• العنوان التفصيلي: " + detailedAddress);
          lines.push("");
          lines.push("قائمة المواد المطلوبة:");
          orderedItems.forEach(function (it, idx) {
            lines.push(
              idx +
                1 +
                ". " +
                it.name +
                (it.variant ? " — القياس/النوع: " + it.variant : "") +
                " — الكمية: " +
                it.quantity +
                " " +
                it.unit +
                (it.price ? " (" + formatPriceIqd(it.price, it.unit) + ")" : "")
            );
          });
          if (pricedCount > 0) {
            lines.push("المجموع التقديري للمواد المسعّرة: " + Math.round(pricedTotal).toLocaleString("en-US") + " د.ع");
          }
          if (note) lines.push("• ملاحظة: " + note);

          var msgText = lines.join("\n");
          var waHref =
            typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp()
              ? window.buildWhatsAppUrl(msgText)
              : "";

          materialsState.cart = [];
          saveCart();
          updateCartBadges();
          renderMaterialsGrid();
          renderSupplyDrawerItems();
          supplyForm.reset();

          if (doneEl) {
            doneEl.innerHTML =
              "<div>" +
              (waHref
                ? "تم حفظ طلب تجهيز المواد وتحويلك إلى واتساب لإرسال القائمة!"
                : "تم حفظ طلب تجهيز المواد بنجاح!") +
              "</div>" +
              (waHref
                ? '<a class="btn btn-navy btn-small" href="' +
                  escapeHtml(waHref) +
                  '" target="_blank" rel="noopener noreferrer">إرسال القائمة عبر واتساب</a>'
                : "");
            doneEl.hidden = false;
          }

          if (waHref) {
            openWhatsAppDirectly(waHref);
          }
        } catch {
          if (errEl) errEl.textContent = "تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.";
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "إرسال طلب التجهيز";
          }
        }
      });
    }
  }

  // -------------------------------------------------------------------------
  // محرك مراحل بناء البيت التفاعلي (0% الأرض -> 33% المخطط -> 67% البناء -> 100% التسليم)
  // -------------------------------------------------------------------------
  function initHouseStage() {
    var svg = document.getElementById("hero-house");
    var stageBox = document.getElementById("house-stage");
    var range = document.getElementById("stage-range");
    var label = document.getElementById("stage-label");
    var clipRect = document.getElementById("clip-rect");
    var groundText = document.getElementById("ground-text");
    var gplan = document.getElementById("gplan");
    var houseMass = document.getElementById("house-mass");
    var mcut = document.getElementById("mcut");
    var twcut = document.getElementById("twcut");
    var stakes = document.getElementById("site-stakes");
    if (!svg || !stageBox || !range || !clipRect) return;

    svg.classList.add("ready");
    stageBox.hidden = false;

    var stops = Array.from(stageBox.querySelectorAll(".stops button"));
    var animFrame = null;

    function stageInfo(pct) {
      if (pct < 20) return { name: "الأرض", stop: 0 };
      if (pct < 50) return { name: "المخطط", stop: 33 };
      if (pct < 90) return { name: "البناء", stop: 67 };
      return { name: "التسليم", stop: 100 };
    }

    function setHouseStage(pct) {
      var val = Math.max(0, Math.min(100, Number(pct) || 0));
      range.value = String(Math.round(val));
      range.style.setProperty("--p", val + "%");

      var info = stageInfo(val);
      if (label) {
        label.textContent = "مرحلة العمل: " + info.name;
      }
      stops.forEach(function (btn) {
        btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-stop")) === info.stop ? "true" : "false");
      });

      // 1. الأرض
      if (groundText) {
        var gOpacity = val <= 20 ? 1 : Math.max(0, 1 - (val - 20) / 14);
        groundText.style.opacity = String(gOpacity);
        groundText.style.display = gOpacity > 0.02 ? "" : "none";
      }
      if (stakes) {
        stakes.style.opacity = val < 90 ? "1" : "0.25";
      }

      // 2. المخطط الأرضي
      if (gplan) {
        var pOpacity = 0;
        if (val >= 16 && val <= 45) pOpacity = Math.min(1, (val - 16) / 14);
        else if (val > 45 && val < 85) pOpacity = Math.max(0.2, 1 - (val - 45) / 40);
        else if (val >= 85) pOpacity = 0;
        gplan.style.opacity = String(pOpacity);
        gplan.style.display = pOpacity > 0.02 ? "" : "none";
      }

      // 3. البناء (قص رأسي سلس من الأساس y=365 إلى السقف y=58)
      var buildT = val <= 36 ? 0 : Math.min(1, (val - 36) / 56);
      if (houseMass) {
        houseMass.style.display = buildT > 0.01 ? "" : "none";
      }
      var topY = 365 - buildT * 307;
      clipRect.setAttribute("y", String(topY));
      clipRect.setAttribute("height", String(Math.max(0, 460 - topY)));

      // سطح القطع الهندسي أثناء البناء فقط
      var showCut = buildT > 0.08 && buildT < 0.92;
      if (mcut) {
        mcut.style.display = showCut ? "" : "none";
        if (showCut) {
          var dy = topY - 145;
          mcut.setAttribute("transform", "translate(0," + dy.toFixed(1) + ")");
        }
      }
      if (twcut) {
        var showTowerCut = showCut && topY < 186;
        twcut.style.display = showTowerCut ? "" : "none";
        if (showTowerCut) {
          var tdy = topY - 115;
          twcut.setAttribute("transform", "translate(0," + tdy.toFixed(1) + ")");
        }
      }

      // 4. التسليم وإضاءة النوافذ
      svg.classList.toggle("lit", val >= 92);
    }

    function stopAutoAnim() {
      if (animFrame) {
        window.cancelAnimationFrame(animFrame);
        animFrame = null;
      }
    }

    range.addEventListener("input", function () {
      stopAutoAnim();
      setHouseStage(range.value);
    });

    stops.forEach(function (btn) {
      btn.addEventListener("click", function () {
        stopAutoAnim();
        setHouseStage(btn.getAttribute("data-stop"));
      });
    });

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setHouseStage(100);
      return;
    }

    setHouseStage(0);
    var startTs = null;
    var duration = 2200;
    function tick(ts) {
      if (!startTs) startTs = ts;
      var elapsed = ts - startTs;
      var progress = Math.min(1, elapsed / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      setHouseStage(eased * 100);
      if (progress < 1) {
        animFrame = window.requestAnimationFrame(tick);
      } else {
        animFrame = null;
      }
    }
    animFrame = window.requestAnimationFrame(tick);
  }

  // -------------------------------------------------------------------------
  // القائمة على الجوال وتتبع القسم النشط
  // -------------------------------------------------------------------------
  function initNavigation() {
    var menuBtn = document.getElementById("menu-btn");
    var nav = document.getElementById("site-nav");
    if (menuBtn && nav) {
      function setOpen(open) {
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
        nav.classList.toggle("open", open);
      }

      menuBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        setOpen(menuBtn.getAttribute("aria-expanded") !== "true");
      });

      nav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          setOpen(false);
        });
      });

      document.addEventListener("click", function (e) {
        if (menuBtn.getAttribute("aria-expanded") !== "true") return;
        if (!nav.contains(e.target) && !menuBtn.contains(e.target)) {
          setOpen(false);
        }
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") setOpen(false);
      });
    }

    var navLinks = Array.from(document.querySelectorAll("#site-nav a[href^='#']"));
    if (navLinks.length && "IntersectionObserver" in window) {
      var sectionObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var id = "#" + entry.target.id;
            navLinks.forEach(function (a) {
              a.setAttribute("aria-current", a.getAttribute("href") === id ? "true" : "false");
            });
          });
        },
        { rootMargin: "-35% 0px -55% 0px" }
      );
      navLinks.forEach(function (a) {
        var target = document.querySelector(a.getAttribute("href"));
        if (target) sectionObserver.observe(target);
      });
    }
  }

  // -------------------------------------------------------------------------
  // حركات الدخول ورسم الأيقونات عند التمرير
  // -------------------------------------------------------------------------
  function initReveal() {
    var items = document.querySelectorAll(".rv");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) {
        el.classList.add("in");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });
  }

  // -------------------------------------------------------------------------
  // نموذج التواصل وحفظ الطلب في قاعدة البيانات
  // -------------------------------------------------------------------------
  function initServicePreselect() {
    var select = document.getElementById("f-service");
    var msgEl = document.getElementById("f-msg");
    if (!select) return;
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-select-service]");
      if (!trigger) return;
      var svc = trigger.getAttribute("data-select-service");
      if (svc) {
        var found = Array.from(select.options).some(function (opt) {
          return opt.value === svc;
        });
        if (!found) {
          var newOpt = document.createElement("option");
          newOpt.value = svc;
          newOpt.textContent = svc;
          select.insertBefore(newOpt, select.options[1] || null);
        }
        select.value = svc;
      }
      if (trigger.getAttribute("data-offer-note") === "1" && msgEl && !msgEl.value.trim()) {
        var endDate = (currentPromoData && currentPromoData.endDate) || "5/1/2027";
        var discount = (currentPromoData && currentPromoData.discount) || "50%";
        if (!currentPromoData || currentPromoData.enabled !== false) {
          msgEl.value =
            "أرغب بحجز عرض باقة تصميم بيتك الكاملة (خصم " +
            discount +
            " لغاية يوم " +
            endDate +
            ").";
        }
      }
    });
  }

  function initContactForm() {
    var form = document.getElementById("contact-form");
    var doneEl = document.getElementById("form-done");
    var submitBtn = document.getElementById("contact-submit-btn");
    if (!form) return;

    var fields = [
      { id: "f-name", errId: "e-name", msg: "يرجى كتابة الاسم." },
      { id: "f-phone", errId: "e-phone", msg: "يرجى كتابة رقم الهاتف." },
      { id: "f-area", errId: "e-area", msg: "يرجى كتابة المنطقة." },
      { id: "f-service", errId: "e-service", msg: "يرجى اختيار نوع الخدمة." }
    ];

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (doneEl) doneEl.textContent = "";

      var hasError = false;
      fields.forEach(function (f) {
        var input = document.getElementById(f.id);
        var err = document.getElementById(f.errId);
        var val = (input?.value || "").trim();
        if (!val) {
          hasError = true;
          if (input) input.setAttribute("aria-invalid", "true");
          if (err) err.textContent = f.msg;
        } else {
          if (input) input.removeAttribute("aria-invalid");
          if (err) err.textContent = "";
        }
      });

      if (hasError) return;

      var name = document.getElementById("f-name").value.trim();
      var phone = document.getElementById("f-phone").value.trim();
      var area = document.getElementById("f-area").value.trim();
      var service = document.getElementById("f-service").value.trim();
      var message = (document.getElementById("f-msg").value || "").trim();
      var websiteUrl = (document.getElementById("client-website")?.value || "").trim();

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "جاري إرسال الطلب...";
      }

      try {
        var res = await fetch("/api/public/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name,
            phone: phone,
            area: area,
            service: service,
            message: message,
            website_url: websiteUrl
          })
        });
        var payload = await res.json().catch(function () {
          return {};
        });

        if (!res.ok) {
          if (doneEl) {
            doneEl.textContent = payload.error || "تعذر إرسال الطلب، يرجى المحاولة مرة أخرى.";
          }
          return;
        }

        form.reset();
        var waDirectUrl = "";
        if (typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp()) {
          var lines = [
            "السلام عليكم شركة النمر البصري للمقاولات والعقار (THE TIGER)،",
            "طلب خدمة جديد" + (payload && payload.id ? " (رقم #" + payload.id + ")" : "") + ":",
            "• الاسم: " + name,
            "• رقم الهاتف: " + phone,
            "• المنطقة: " + area,
            "• الخدمة المطلوبة: " + service
          ];
          if (message) lines.push("• التفاصيل / الرسالة: " + message);
          waDirectUrl = window.buildWhatsAppUrl(lines.join("\n"));
        }
        if (doneEl) {
          var html = waDirectUrl
            ? "تم استلام طلبك وتحويلك إلى واتساب لإرسال التفاصيل!"
            : "تم استلام طلبك وحفظه بنجاح! سيتواصل معك فريق شركة النمر البصري قريباً.";
          if (waDirectUrl) {
            html +=
              ' <a href="' +
              escapeHtml(waDirectUrl) +
              '" target="_blank" rel="noopener noreferrer">فتح المحادثة عبر واتساب</a>';
          }
          doneEl.innerHTML = html;
        }
        if (waDirectUrl) {
          openWhatsAppDirectly(waDirectUrl);
        }
      } catch {
        if (doneEl) {
          doneEl.textContent = "تعذر الاتصال بالخادم، يرجى التأكد من الشبكة والمحاولة مرة أخرى.";
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "إرسال الطلب";
        }
      }
    });
  }

  if (window.__INITIAL_SITE_DATA__) {
    hydrateSiteData(window.__INITIAL_SITE_DATA__);
  } else {
    fetch("/api/public/site-data")
      .then(function (r) {
        return r.json();
      })
      .then(hydrateSiteData)
      .catch(function () {});
  }

  function initScrollAndLightbox() {
    var bar = document.getElementById("scroll-bar");
    if (bar) {
      window.addEventListener(
        "scroll",
        function () {
          var doc = document.documentElement;
          var max = doc.scrollHeight - window.innerHeight;
          var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
          bar.style.width = pct.toFixed(1) + "%";
        },
        { passive: true }
      );
    }

    var lightbox = document.getElementById("project-lightbox");
    var lbImg = document.getElementById("lightbox-img");
    var lbTitle = document.getElementById("lightbox-title");
    var lbArea = document.getElementById("lightbox-area");
    var lbClose = document.getElementById("lightbox-close");
    var projGrid = document.getElementById("projects-grid");

    if (lightbox && projGrid) {
      projGrid.addEventListener("click", function (e) {
        var img = e.target.closest(".shot img");
        if (!img) return;
        var card = img.closest("li");
        if (lbImg) {
          lbImg.src = img.src;
          lbImg.alt = img.alt;
        }
        if (lbTitle) lbTitle.textContent = card?.querySelector("h3")?.textContent || "";
        if (lbArea) lbArea.textContent = card?.querySelector(".area")?.textContent || "";
        lightbox.hidden = false;
      });

      function closeLightbox() {
        lightbox.hidden = true;
      }

      if (lbClose) lbClose.addEventListener("click", closeLightbox);
      lightbox.addEventListener("click", function (e) {
        if (e.target === lightbox) closeLightbox();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeLightbox();
      });
    }
  }

  initHouseStage();
  initNavigation();
  initReveal();
  initServicePreselect();
  initContactForm();
  initScrollAndLightbox();
})();
