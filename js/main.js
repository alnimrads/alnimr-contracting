(function () {
  "use strict";

  document.documentElement.classList.add("js-enabled");

  var cfg = window.SITE_CONFIG || {};

  var SERVICE_ICONS = {
    design:
      '<svg viewBox="0 0 32 32" fill="none"><path d="M4 26h24M6 26V13l10-7 10 7v13" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><rect x="12" y="16" width="8" height="10" stroke="#9c6e32" stroke-width="1.8"/><path d="M9 10h14" stroke="#9c6e32" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',
    build:
      '<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="12" width="22" height="15" stroke="currentColor" stroke-width="1.8"/><path d="M3 12L16 4l13 8" stroke="#9c6e32" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16" cy="20" r="2.5" stroke="currentColor" stroke-width="1.6"/><path d="M16 22.5V25" stroke="#9c6e32" stroke-width="1.8" stroke-linecap="round"/></svg>',
    supervise:
      '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="14" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M12.5 14l2.5 2.5 4.8-4.8" stroke="#9c6e32" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 27h20M10 23h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    realestate:
      '<svg viewBox="0 0 32 32" fill="none"><path d="M6 26V11l8-5 8 5v15H6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M22 15h4v11h-4" stroke="#9c6e32" stroke-width="1.8" stroke-linejoin="round"/><path d="M11 16h6M11 20h6" stroke="#9c6e32" stroke-width="1.6" stroke-linecap="round"/></svg>'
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
        return;
      }
      if (key === "phone") {
        var telDigits = val.replace(/[^\d+]/g, "");
        el.innerHTML = telDigits
          ? '<a href="tel:' + escapeHtml(telDigits) + '">' + escapeHtml(val) + "</a>"
          : escapeHtml(val);
      } else {
        el.textContent = val;
      }
    });

    var waReady = typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp();
    var waUrl = waReady && typeof window.buildWhatsAppUrl === "function" ? window.buildWhatsAppUrl() : "#contact";

    document.querySelectorAll("[data-whatsapp-cta]").forEach(function (link) {
      if (link.classList.contains("floating-wa")) {
        link.hidden = !waReady;
      }
      if (waReady) {
        link.setAttribute("href", waUrl);
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
        var span = link.querySelector("span");
        if (span && link.classList.contains("header-wa-btn")) {
          span.textContent = "راسلنا واتساب";
        } else if (link.classList.contains("mobile-drawer-cta")) {
          link.textContent = "راسلنا واتساب";
        }
      } else {
        link.setAttribute("href", "#contact");
        link.removeAttribute("target");
        link.removeAttribute("rel");
        var hSpan = link.querySelector("span");
        if (hSpan && link.classList.contains("header-wa-btn")) {
          hSpan.textContent = "تواصل ويانا";
        } else if (link.classList.contains("mobile-drawer-cta")) {
          link.textContent = "تواصل ويانا";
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

    ["contact-social", "footer-social"].forEach(function (containerId) {
      var box = document.getElementById(containerId);
      if (!box) return;
      if (!socialItems.length) {
        box.hidden = true;
        box.innerHTML = "";
        return;
      }
      box.hidden = false;
      box.innerHTML = socialItems
        .map(function (item) {
          var href = escapeHtml(safeUrl(social[item.key]));
          return (
            '<a class="social-link" href="' +
            href +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(item.label) +
            "</a>"
          );
        })
        .join("");
    });
  }

  function applyPromo(promo) {
    if (!promo) return;
    var promoBanner = document.getElementById("promo-banner");
    var promoBadge = document.getElementById("promo-badge");
    var promoText = document.getElementById("promo-text");

    if (promoBanner) {
      promoBanner.hidden = !promo.enabled;
    }
    if (promoBadge) {
      promoBadge.textContent = promo.badge || "عرض خاص";
    }
    if (promoText) {
      promoText.textContent =
        (promo.title || "عروض رأس السنة") +
        ": خصم " +
        (promo.discount || "50%") +
        " على تصميم بيتك كامل، لغاية يوم " +
        (promo.endDate || "5/1");
    }

    var offerBox = document.getElementById("package-offer-box");
    var offerTitle = document.getElementById("package-offer-title");
    var offerDiscount = document.getElementById("package-offer-discount");
    var offerEnd = document.getElementById("package-offer-end");
    var offerSummary = document.getElementById("package-offer-summary");
    var offerCta = document.getElementById("package-offer-cta");

    if (offerBox) {
      offerBox.hidden = !promo.enabled;
    }
    if (offerTitle) offerTitle.textContent = promo.title || "عروض رأس السنة";
    if (offerDiscount) {
      offerDiscount.textContent = "خصم " + (promo.discount || "50%") + " على تصميم بيتك كامل";
    }
    if (offerEnd) offerEnd.textContent = "ساري لغاية يوم " + (promo.endDate || "5/1");
    if (offerSummary) {
      offerSummary.textContent = promo.enabled
        ? "استفد من خصم " +
          (promo.discount || "50%") +
          " على باقة التصميم الكاملة ضمن " +
          (promo.title || "عروض رأس السنة") +
          " لغاية يوم " +
          (promo.endDate || "5/1") +
          "."
        : "احجز باقة التصميم الكاملة لبيتك لتشوف كل التفاصيل قبل البدء بالتنفيذ.";
    }
    if (offerCta) {
      var svcLabel = promo.enabled
        ? "باقة تصميم بيتك الكاملة (عرض " + (promo.discount || "50%") + ")"
        : "باقة تصميم بيتك الكاملة";
      offerCta.setAttribute("data-select-service", svcLabel);
      offerCta.childNodes[0].textContent = promo.enabled
        ? "احجز باقة التصميم بخصم " + (promo.discount || "50%") + " "
        : "احجز باقة التصميم الكاملة ";
    }
  }

  function renderServices(services, promo) {
    var grid = document.getElementById("services-grid");
    if (grid && Array.isArray(services) && services.length) {
      grid.innerHTML = services
        .map(function (svc) {
          var iconSvg = SERVICE_ICONS[svc.icon_key] || SERVICE_ICONS.design;
          var descHtml = escapeHtml(svc.description).replace(/\n/g, "<br>");
          return (
            '<article class="service-card reveal is-visible">' +
            '<div class="card-icon" aria-hidden="true">' +
            iconSvg +
            "</div>" +
            "<h3>" +
            escapeHtml(svc.title) +
            "</h3>" +
            '<p class="service-desc">' +
            descHtml +
            "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    var select = document.getElementById("client-service");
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
      if (currentVal) {
        select.value = currentVal;
      }
    }
  }

  function renderProjects(projects) {
    var grid = document.getElementById("projects-grid");
    if (!grid || !Array.isArray(projects) || projects.length === 0) return;

    grid.innerHTML = projects
      .map(function (p) {
        var mediaHtml = p.image_url
          ? '<div class="project-photo-wrap"><img src="' +
            escapeHtml(p.image_url) +
            '" alt="' +
            escapeHtml(p.title) +
            '" class="project-photo" loading="lazy"></div>'
          : '<div class="project-placeholder" role="img" aria-label="صورة مشروع">' +
            '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
            '<rect x="6" y="10" width="36" height="28" rx="2" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3"/>' +
            '<path d="M12 32l8-9 6 6 5-5 5 8" stroke="#9c6e32" stroke-width="1.6" stroke-linejoin="round"/>' +
            '<circle cx="17" cy="18" r="2.5" stroke="currentColor" stroke-width="1.5"/>' +
            "</svg><span>صورة مشروع</span></div>";

        var descHtml = p.description
          ? '<p class="project-desc">' + escapeHtml(p.description) + "</p>"
          : "";

        return (
          '<article class="project-card reveal is-visible">' +
          mediaHtml +
          '<div class="project-meta">' +
          '<span class="project-type">مشروع منفّذ</span>' +
          "<h3>" +
          escapeHtml(p.title) +
          "</h3>" +
          '<p class="project-location">' +
          escapeHtml(p.area) +
          "</p>" +
          descHtml +
          "</div></article>"
        );
      })
      .join("");
  }

  function bindFaqEvents() {
    var buttons = document.querySelectorAll(".faq-question");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var expanded = btn.getAttribute("aria-expanded") === "true";
        var answer = btn.nextElementSibling;
        if (!answer) return;

        buttons.forEach(function (other) {
          if (other !== btn) {
            other.setAttribute("aria-expanded", "false");
            if (other.nextElementSibling) {
              other.nextElementSibling.hidden = true;
            }
          }
        });

        btn.setAttribute("aria-expanded", expanded ? "false" : "true");
        answer.hidden = expanded;
      });
    });
  }

  function renderFaqs(faqs) {
    var list = document.getElementById("faq-list");
    if (list && Array.isArray(faqs) && faqs.length) {
      list.innerHTML = faqs
        .map(function (f) {
          var cleanAnswer = String(f.answer || "").replace(/\s*\(\[[^\]]+\]\)/g, "");
          return (
            '<div class="faq-item reveal is-visible">' +
            '<button type="button" class="faq-question" aria-expanded="false">' +
            "<span>" +
            escapeHtml(f.question) +
            "</span>" +
            '<span class="faq-toggle" aria-hidden="true">+</span>' +
            "</button>" +
            '<div class="faq-answer" hidden><p>' +
            escapeHtml(cleanAnswer) +
            "</p></div>" +
            "</div>"
          );
        })
        .join("");
    }
    bindFaqEvents();
  }

  function hydrateSiteData(data) {
    if (!data) {
      bindFaqEvents();
      return;
    }
    applySettings(data.settings);
    applyPromo(data.promo);
    renderServices(data.services, data.promo);
    renderProjects(data.projects);
    renderFaqs(data.faqs);
  }

  function initMobileMenu() {
    var toggle = document.getElementById("menu-toggle");
    var drawer = document.getElementById("mobile-drawer");
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      drawer.hidden = !open;
    }

    toggle.addEventListener("click", function () {
      var isOpen = toggle.getAttribute("aria-expanded") === "true";
      setOpen(!isOpen);
    });

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    });
  }

  function initServicePreselect() {
    var serviceSelect = document.getElementById("client-service");
    if (!serviceSelect) return;

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-select-service]");
      if (!trigger) return;
      var targetService = trigger.getAttribute("data-select-service");
      if (targetService) {
        serviceSelect.value = targetService;
      }
    });
  }

  function initContactForm() {
    var form = document.getElementById("contact-form");
    var feedback = document.getElementById("form-feedback");
    var submitBtn = document.getElementById("contact-submit-btn");
    if (!form) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      var name = (document.getElementById("client-name").value || "").trim();
      var phone = (document.getElementById("client-phone").value || "").trim();
      var area = (document.getElementById("client-area").value || "").trim();
      var service = (document.getElementById("client-service").value || "").trim();
      var message = (document.getElementById("client-message").value || "").trim();
      var websiteUrl = (document.getElementById("client-website")?.value || "").trim();

      if (!name || !phone || !area || !service) {
        if (feedback) {
          feedback.textContent = "يرجى إدخال الاسم ورقم الهاتف والمنطقة واختيار نوع الخدمة.";
          feedback.hidden = false;
        }
        return;
      }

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
          if (feedback) {
            feedback.textContent = payload.error || "تعذر إرسال الطلب، يرجى المحاولة مرة أخرى.";
            feedback.hidden = false;
          }
          return;
        }

        form.reset();
        if (feedback) {
          var html = "<div>تم استلام طلبك وحفظه بنجاح! سيتواصل معك فريق شركة النمر البصري قريباً.</div>";
          if (typeof window.hasValidWhatsApp === "function" && window.hasValidWhatsApp()) {
            var lines = [
              "السلام عليكم شركة النمر البصري للمقاولات والعقار (THE TIGER)،",
              "الاسم: " + name,
              "رقم الهاتف: " + phone,
              "المنطقة: " + area,
              "الخدمة المطلوبة: " + service
            ];
            if (message) {
              lines.push("ملاحظات: " + message);
            }
            var waUrl = window.buildWhatsAppUrl(lines.join("\n"));
            html +=
              '<a class="form-feedback-wa" href="' +
              escapeHtml(waUrl) +
              '" target="_blank" rel="noopener noreferrer">متابعة المحادثة مباشرة عبر واتساب</a>';
          }
          feedback.innerHTML = html;
          feedback.hidden = false;
        }
      } catch {
        if (feedback) {
          feedback.textContent = "تعذر الاتصال بالخادم، يرجى التأكد من الشبكة والمحاولة مرة أخرى.";
          feedback.hidden = false;
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "إرسال الطلب";
        }
      }
    });
  }

  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;

    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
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

  if (window.__INITIAL_SITE_DATA__) {
    hydrateSiteData(window.__INITIAL_SITE_DATA__);
  } else {
    fetch("/api/public/site-data")
      .then(function (r) {
        return r.json();
      })
      .then(hydrateSiteData)
      .catch(function () {
        bindFaqEvents();
      });
  }

  initMobileMenu();
  initServicePreselect();
  initContactForm();
  initReveal();
})();
