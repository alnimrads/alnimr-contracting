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

    document.querySelectorAll("[data-config-row]").forEach(function (row) {
      var key = row.getAttribute("data-config-row");
      var val = key && Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : "";
      row.hidden = isUnfilled(val);
    });

    document.querySelectorAll("[data-config]").forEach(function (el) {
      var key = el.getAttribute("data-config");
      var val = key && Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : "";
      if (isUnfilled(val)) {
        el.textContent = "";
        el.classList.remove("ok");
        return;
      }
      el.classList.add("ok");
      if (key === "phone") {
        var telDigits = val.replace(/[^\d+]/g, "");
        el.innerHTML = telDigits
          ? '<a href="tel:' + escapeHtml(telDigits) + '"><bdi>' + escapeHtml(val) + "</bdi></a>"
          : "<bdi>" + escapeHtml(val) + "</bdi>";
      } else if (key === "whatsapp") {
        var waUrl = typeof window.buildWhatsAppUrl === "function" ? window.buildWhatsAppUrl() : "#contact";
        el.innerHTML =
          waUrl !== "#contact"
            ? '<a href="' +
              escapeHtml(waUrl) +
              '" target="_blank" rel="noopener noreferrer"><bdi>' +
              escapeHtml(val) +
              "</bdi></a>"
            : "<bdi>" + escapeHtml(val) + "</bdi>";
      } else {
        el.textContent = val;
      }
    });

    var waReady = typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp();
    var waDirect = waReady && typeof window.buildWhatsAppUrl === "function" ? window.buildWhatsAppUrl() : "#contact";

    document.querySelectorAll("[data-whatsapp-cta]").forEach(function (link) {
      if (link.classList.contains("wa-float")) {
        link.hidden = !waReady;
      }
      if (waReady) {
        link.setAttribute("href", waDirect);
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
        var span = link.querySelector("span");
        if (span && link.classList.contains("header-wa")) {
          span.textContent = "راسلنا واتساب";
        }
      } else {
        link.setAttribute("href", "#contact");
        link.removeAttribute("target");
        link.removeAttribute("rel");
        var hSpan = link.querySelector("span");
        if (hSpan && link.classList.contains("header-wa")) {
          hSpan.textContent = "تواصل ويانا";
        }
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
            '<a href="' +
            escapeHtml(safeUrl(social[item.key])) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(item.label) +
            "</a>"
          );
        })
        .join(" · ");
    });
  }

  function applyPromo(promo) {
    if (!promo) return;
    root.classList.toggle("no-offer", !promo.enabled);

    var promoText = document.getElementById("promo-text");
    if (promoText) {
      promoText.textContent =
        (promo.title || "عروض رأس السنة") +
        ": خصم " +
        (promo.discount || "50%") +
        " على تصميم بيتك كامل، لغاية يوم " +
        (promo.endDate || "5/1");
    }

    var pkgDiscount = document.getElementById("pkg-discount");
    var pkgOfferText = document.getElementById("pkg-offer-text");
    if (pkgDiscount) pkgDiscount.textContent = promo.discount || "50%";
    if (pkgOfferText) {
      pkgOfferText.textContent =
        "خصم على تصميم بيتك كامل ضمن " +
        (promo.title || "عروض رأس السنة") +
        " لغاية يوم " +
        (promo.endDate || "5/1");
    }

    var svcLabel = promo.enabled
      ? "باقة تصميم بيتك الكاملة (عرض " + (promo.discount || "50%") + ")"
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
          ? "باقة تصميم بيتك الكاملة (عرض " + (promo.discount || "50%") + ")"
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
    var grid = document.getElementById("projects-grid");
    if (!grid || !Array.isArray(projects) || projects.length === 0) return;

    grid.innerHTML = projects
      .map(function (p) {
        var mediaHtml = p.image_url
          ? '<div class="shot"><img src="' +
            escapeHtml(p.image_url) +
            '" alt="' +
            escapeHtml(p.title) +
            '" loading="lazy"></div>'
          : '<div class="shot"><span class="shot-label"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-frame"/></svg>صورة مشروع</span></div>';

        var areaLine = p.description
          ? escapeHtml(p.area) + " — " + escapeHtml(p.description)
          : escapeHtml(p.area);

        return (
          '<li class="rv in">' +
          mediaHtml +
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

      menuBtn.addEventListener("click", function () {
        setOpen(menuBtn.getAttribute("aria-expanded") !== "true");
      });

      nav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          setOpen(false);
        });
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
    if (!select) return;
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-select-service]");
      if (!trigger) return;
      var svc = trigger.getAttribute("data-select-service");
      if (svc) select.value = svc;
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
        if (doneEl) {
          var html = "تم استلام طلبك وحفظه بنجاح! سيتواصل معك فريق شركة النمر البصري قريباً.";
          if (typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp()) {
            var lines = [
              "السلام عليكم شركة النمر البصري للمقاولات والعقار (THE TIGER)،",
              "الاسم: " + name,
              "رقم الهاتف: " + phone,
              "المنطقة: " + area,
              "الخدمة المطلوبة: " + service
            ];
            if (message) lines.push("ملاحظات: " + message);
            var waUrl = window.buildWhatsAppUrl(lines.join("\n"));
            html +=
              ' <a href="' +
              escapeHtml(waUrl) +
              '" target="_blank" rel="noopener noreferrer">متابعة المحادثة عبر واتساب</a>';
          }
          doneEl.innerHTML = html;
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

  initHouseStage();
  initNavigation();
  initReveal();
  initServicePreselect();
  initContactForm();
})();
