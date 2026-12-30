(function () {
  "use strict";

  var state = {
    stats: null,
    orders: [],
    projects: [],
    materials: [],
    services: [],
    faqs: [],
    promo: null,
    settings: null
  };

  var authLoading = document.getElementById("auth-loading");
  var loginScreen = document.getElementById("login-screen");
  var adminShell = document.getElementById("admin-shell");
  var toastEl = document.getElementById("toast");

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, isError) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = isError ? "toast toast--error" : "toast";
    toastEl.hidden = false;
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(function () {
      toastEl.hidden = true;
    }, 4000);
  }

  function showScreen(screenName) {
    authLoading.hidden = screenName !== "loading";
    loginScreen.hidden = screenName !== "login";
    adminShell.hidden = screenName !== "admin";
  }

  async function apiJson(url, options) {
    var res = await fetch(url, options || {});
    var data = await res.json().catch(function () {
      return {};
    });
    if (res.status === 401 && url.indexOf("/api/admin/") === 0) {
      showScreen("login");
      throw new Error("UNAUTHORIZED");
    }
    if (!res.ok) {
      throw new Error(data.error || "حدث خطأ غير متوقع.");
    }
    return data;
  }

  function normalizeCustomerWhatsApp(phone, customerName, serviceName, items) {
    var digits = String(phone || "").replace(/\D/g, "");
    if (digits.length === 11 && digits.indexOf("07") === 0) {
      digits = "964" + digits.slice(1);
    } else if (digits.length === 10 && digits.indexOf("7") === 0) {
      digits = "964" + digits;
    }
    var msg =
      "السلام عليكم " +
      (customerName || "أخي الكريم") +
      "، معك شركة النمر البصري للمقاولات والعقار (THE TIGER) بخصوص طلبك (" +
      (serviceName || "الاستشارة") +
      ").";
    if (Array.isArray(items) && items.length) {
      msg +=
        "\nقائمة المواد:\n" +
        items
          .map(function (it, idx) {
            return (
              idx +
              1 +
              ". " +
              it.name +
              (it.variant ? " (" + it.variant + ")" : "") +
              " — " +
              it.quantity +
              " " +
              it.unit
            );
          })
          .join("\n");
    }
    var encoded = encodeURIComponent(msg);
    if (digits.length >= 8) {
      return "https://wa.me/" + digits + "?text=" + encoded;
    }
    return "https://api.whatsapp.com/send?text=" + encoded;
  }

  function formatDateBaghdad(iso) {
    try {
      return new Intl.DateTimeFormat("ar-IQ", {
        timeZone: "Asia/Baghdad",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function renderStats() {
    var s = state.stats || {
      todayCount: 0,
      newCount: 0,
      contactedCount: 0,
      completedCount: 0,
      totalCount: 0,
      byService: []
    };

    document.getElementById("header-new-count").textContent = s.newCount;
    document.getElementById("tab-new-count").textContent = s.newCount;
    document.getElementById("kpi-today").textContent = s.todayCount;
    document.getElementById("kpi-new").textContent = s.newCount;
    document.getElementById("kpi-handled").textContent = s.contactedCount + s.completedCount;
    document.getElementById("kpi-total").textContent = s.totalCount;

    var chart = document.getElementById("service-chart");
    var rows = s.byService || [];
    if (!rows.length) {
      chart.innerHTML = '<div class="empty-state">لا توجد بيانات خدمات بعد</div>';
      return;
    }
    var maxCount = Math.max.apply(
      null,
      rows.map(function (r) {
        return r.count;
      }).concat([1])
    );

    chart.innerHTML = rows
      .map(function (r) {
        var pct = Math.round((r.count / maxCount) * 100);
        return (
          '<div class="bar-row">' +
          '<div class="bar-row__top"><span>' +
          escapeHtml(r.service) +
          "</span><span>" +
          r.count +
          "</span></div>" +
          '<div class="bar-track"><div class="bar-fill" style="width:' +
          Math.max(pct, r.count > 0 ? 8 : 0) +
          '%"></div></div>' +
          "</div>"
        );
      })
      .join("");
  }

  function renderOrderServiceFilter() {
    var select = document.getElementById("order-service-filter");
    var current = select.value;
    var seen = new Set();
    var html = '<option value="all">كل الخدمات</option>';

    (state.services || []).forEach(function (s) {
      seen.add(s.title);
      html += '<option value="' + escapeHtml(s.title) + '">' + escapeHtml(s.title) + "</option>";
    });
    (state.orders || []).forEach(function (o) {
      if (!seen.has(o.service)) {
        seen.add(o.service);
        html += '<option value="' + escapeHtml(o.service) + '">' + escapeHtml(o.service) + "</option>";
      }
    });

    select.innerHTML = html;
    if (current) select.value = current;
  }

  function statusLabelAr(status) {
    if (status === "contacted") return "تم التواصل";
    if (status === "completed") return "مكتمل";
    return "جديد";
  }

  function renderOrders() {
    var container = document.getElementById("orders-container");
    var normSearch =
      typeof window.normalizeArabicSearch === "function"
        ? window.normalizeArabicSearch
        : function (s) {
            return String(s || "").toLowerCase().trim();
          };
    var query = normSearch(document.getElementById("order-search").value || "");
    var typeFilter = (document.getElementById("order-type-filter")?.value || "all");
    var statusFilter = document.getElementById("order-status-filter").value;
    var serviceFilter = document.getElementById("order-service-filter").value;

    var filtered = (state.orders || []).filter(function (o) {
      var oType = o.order_type === "materials" ? "materials" : "service";
      if (typeFilter !== "all" && oType !== typeFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (serviceFilter !== "all" && o.service !== serviceFilter) return false;
      if (query) {
        var itemsText = Array.isArray(o.items)
          ? o.items
              .map(function (it) {
                return it.name + " " + (it.variant || "");
              })
              .join(" ")
          : "";
        var hay = normSearch(
          o.name + " " + o.phone + " " + o.area + " " + (o.detailed_address || "") + " " + o.service + " " + o.message + " " + itemsText
        );
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    if (!filtered.length) {
      container.innerHTML = '<div class="empty-state">لا توجد طلبات مطابقة حالياً.</div>';
      return;
    }

    container.innerHTML = filtered
      .map(function (o) {
        var isMaterials = o.order_type === "materials";
        var waHref = normalizeCustomerWhatsApp(o.phone, o.name, o.service, o.items);
        var msgHtml = o.message
          ? "<div><strong>الرسالة:</strong> " + escapeHtml(o.message) + "</div>"
          : "";
        var itemsHtml =
          isMaterials && Array.isArray(o.items) && o.items.length
            ? '<div class="order-items-box"><strong>قائمة المواد والكميات:</strong><ul>' +
              o.items
                .map(function (it) {
                  var priceNote = it.price ? " — " + escapeHtml(it.price) : "";
                  var varNote = it.variant ? " (" + escapeHtml(it.variant) + ")" : "";
                  return (
                    "<li>" +
                    escapeHtml(it.name) +
                    varNote +
                    ": <strong>" +
                    escapeHtml(it.quantity) +
                    " " +
                    escapeHtml(it.unit) +
                    "</strong>" +
                    priceNote +
                    "</li>"
                  );
                })
                .join("") +
              "</ul></div>"
            : "";

        var detailAddrHtml = o.detailed_address
          ? "<div><strong>العنوان التفصيلي:</strong> " + escapeHtml(o.detailed_address) + "</div>"
          : "";

        var typeBadge = isMaterials
          ? '<span class="order-type-badge order-type-badge--materials">طلب تجهيز مواد</span>'
          : '<span class="order-type-badge order-type-badge--service">طلب خدمة</span>';

        return (
          '<article class="order-card" data-order-id="' +
          o.id +
          '">' +
          '<div class="order-card__head">' +
          "<strong>" +
          escapeHtml(o.name) +
          "</strong>" +
          '<div class="order-badges">' +
          typeBadge +
          '<span class="status-badge status-badge--' +
          escapeHtml(o.status) +
          '">' +
          statusLabelAr(o.status) +
          "</span>" +
          "</div>" +
          "</div>" +
          '<div class="order-meta">' +
          '<div><strong>الهاتف:</strong> <span dir="ltr">' +
          escapeHtml(o.phone) +
          "</span> · <strong>المنطقة:</strong> " +
          escapeHtml(o.area) +
          "</div>" +
          "<div><strong>الخدمة:</strong> " +
          escapeHtml(o.service) +
          "</div>" +
          detailAddrHtml +
          itemsHtml +
          msgHtml +
          "<div><strong>التاريخ:</strong> " +
          escapeHtml(formatDateBaghdad(o.created_at)) +
          "</div>" +
          '<div class="order-note-row">' +
          '<input type="text" class="order-note-input" data-note-id="' +
          o.id +
          '" value="' +
          escapeHtml(o.admin_note || "") +
          '" placeholder="ملاحظة إدارية داخلية (مثلاً: تم الاتفاق على المعاينة)...">' +
          '<button type="button" class="btn btn-outline btn-sm order-save-note-btn" data-order-id="' +
          o.id +
          '">حفظ الملاحظة</button>' +
          "</div>" +
          "</div>" +
          '<div class="order-actions">' +
          '<select class="order-status-select" data-order-id="' +
          o.id +
          '" aria-label="تغيير حالة الطلب">' +
          '<option value="new"' +
          (o.status === "new" ? " selected" : "") +
          ">جديد</option>" +
          '<option value="contacted"' +
          (o.status === "contacted" ? " selected" : "") +
          ">تم التواصل</option>" +
          '<option value="completed"' +
          (o.status === "completed" ? " selected" : "") +
          ">مكتمل</option>" +
          "</select>" +
          '<a class="btn btn-wa btn-sm" href="' +
          escapeHtml(waHref) +
          '" target="_blank" rel="noopener noreferrer">واتساب الزبون</a>' +
          '<button type="button" class="btn btn-outline btn-sm order-print-btn" data-order-id="' +
          o.id +
          '">طباعة كشف الطلب</button>' +
          '<button type="button" class="btn btn-danger btn-sm order-delete-btn" data-order-id="' +
          o.id +
          '">حذف</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderProjects() {
    var list = document.getElementById("admin-projects-list");
    var projects = state.projects || [];
    if (!projects.length) {
      list.innerHTML =
        '<div class="empty-state">لا توجد مشاريع مضافة بعد. أضف أول مشروع ليظهر مباشرة في الموقع.</div>';
      return;
    }

    list.innerHTML = projects
      .map(function (p) {
        var imgHtml = p.image_url
          ? '<img src="' + escapeHtml(p.image_url) + '" alt="' + escapeHtml(p.title) + '">'
          : "";
        return (
          '<article class="admin-project-item">' +
          imgHtml +
          "<div>" +
          "<h3>" +
          escapeHtml(p.title) +
          "</h3>" +
          "<p>" +
          escapeHtml(p.area) +
          "</p>" +
          (p.description ? "<p>" + escapeHtml(p.description) + "</p>" : "") +
          "</div>" +
          '<div class="form-actions">' +
          '<button type="button" class="btn btn-outline btn-sm project-edit-btn" data-id="' +
          p.id +
          '">تعديل</button>' +
          '<button type="button" class="btn btn-danger btn-sm project-delete-btn" data-id="' +
          p.id +
          '">حذف</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderContentForms() {
    var promo = state.promo || {};
    document.getElementById("promo-enabled").checked = promo.enabled !== false;
    document.getElementById("promo-title").value = promo.title || "عروض رأس السنة";
    document.getElementById("promo-discount").value = promo.discount || "50%";
    document.getElementById("promo-end-date").value = promo.endDate || "5/1/2027";
    var pb = document.getElementById("promo-price-before");
    var pa = document.getElementById("promo-price-after");
    if (pb) pb.value = promo.priceBefore || "";
    if (pa) pa.value = promo.priceAfter || "";

    var svcList = document.getElementById("admin-services-list");
    svcList.innerHTML = (state.services || [])
      .map(function (s, idx) {
        return (
          '<div class="editable-item" data-icon-key="' +
          escapeHtml(s.icon_key || "design") +
          '">' +
          '<div class="field"><label>عنوان الخدمة ' +
          (idx + 1) +
          '</label><input type="text" class="svc-title-input" value="' +
          escapeHtml(s.title) +
          '" required></div>' +
          '<div class="field"><label>وصف الخدمة ' +
          (idx + 1) +
          '</label><textarea rows="2" class="svc-desc-input" required>' +
          escapeHtml(s.description) +
          "</textarea></div>" +
          "</div>"
        );
      })
      .join("");

    renderFaqEditor();
  }

  function renderFaqEditor() {
    var faqList = document.getElementById("admin-faqs-list");
    faqList.innerHTML = (state.faqs || [])
      .map(function (f, idx) {
        return (
          '<div class="editable-item" data-faq-index="' +
          idx +
          '">' +
          '<div class="field"><label>السؤال</label><input type="text" class="faq-q-input" value="' +
          escapeHtml(f.question) +
          '" required></div>' +
          '<div class="field"><label>الجواب</label><textarea rows="2" class="faq-a-input" required>' +
          escapeHtml(f.answer) +
          "</textarea></div>" +
          '<div><button type="button" class="btn btn-danger btn-sm faq-remove-btn">حذف السؤال</button></div>' +
          "</div>"
        );
      })
      .join("");
  }

  function renderReadinessBanner() {
    var banner = document.getElementById("setup-readiness-banner");
    if (!banner) return;
    var s = state.settings || {};
    var wa = String(s.whatsapp || "").replace(/\D/g, "");
    var addr = String(s.address || "").trim();
    banner.hidden = wa.length >= 8 && Boolean(addr);
  }

  function renderSettingsForm() {
    var s = state.settings || {};
    var social = s.social || {};
    document.getElementById("set-phone").value = s.phone || "";
    document.getElementById("set-whatsapp").value = s.whatsapp || "";
    document.getElementById("set-address").value = s.address || "";
    document.getElementById("set-hours").value = s.workingHours || "";
    document.getElementById("set-fb").value = social.facebook || "";
    document.getElementById("set-ig").value = social.instagram || "";
    document.getElementById("set-tt").value = social.tiktok || "";
    document.getElementById("set-yt").value = social.youtube || "";
    renderReadinessBanner();
  }

  function renderMaterials() {
    var list = document.getElementById("admin-materials-list");
    if (!list) return;
    var normSearch =
      typeof window.normalizeArabicSearch === "function"
        ? window.normalizeArabicSearch
        : function (s) {
            return String(s || "").toLowerCase().trim();
          };
    var q = normSearch(document.getElementById("admin-mat-search")?.value || "");
    var filtered = (state.materials || []).filter(function (m) {
      if (!q) return true;
      return normSearch(m.name + " " + m.category + " " + m.unit).indexOf(q) !== -1;
    });
    if (!filtered.length) {
      list.innerHTML = '<div class="empty-state">لا توجد مواد مطابقة.</div>';
      return;
    }
    list.innerHTML = filtered
      .map(function (m) {
        var imgs = Array.isArray(m.images) && m.images.length ? m.images : m.image_url ? [m.image_url] : [];
        var vars = Array.isArray(m.variants) ? m.variants : [];
        var imgHtml = imgs[0]
          ? '<img src="' + escapeHtml(imgs[0]) + '" alt="' + escapeHtml(m.name) + '">'
          : "";
        var priceText = String(m.price || "").trim() ? escapeHtml(m.price) : "اسأل عن السعر";
        var inStock = m.in_stock !== 0;
        var isVisible = m.is_visible !== 0;
        return (
          '<article class="admin-mat-item">' +
          imgHtml +
          "<div>" +
          "<h3>" +
          escapeHtml(m.name) +
          "</h3>" +
          "<p>" +
          escapeHtml(m.category) +
          " · الوحدة: " +
          escapeHtml(m.unit) +
          " · السعر: " +
          priceText +
          " · صور: " +
          imgs.length +
          " · قياسات: " +
          vars.length +
          "</p>" +
          "</div>" +
          '<div class="mat-pills">' +
          '<span class="mat-pill">' +
          (inStock ? "متوفر" : "غير متوفر") +
          "</span>" +
          '<span class="mat-pill' +
          (isVisible ? "" : " mat-pill--hidden") +
          '">' +
          (isVisible ? "ظاهر بالموقع" : "مخفي") +
          "</span>" +
          "</div>" +
          '<div class="form-actions">' +
          '<button type="button" class="btn btn-outline btn-sm mat-toggle-visible-btn" data-id="' +
          m.id +
          '" data-next="' +
          (isVisible ? "0" : "1") +
          '">' +
          (isVisible ? "إخفاء" : "إظهار") +
          "</button>" +
          '<button type="button" class="btn btn-outline btn-sm mat-toggle-stock-btn" data-id="' +
          m.id +
          '" data-next="' +
          (inStock ? "0" : "1") +
          '">' +
          (inStock ? "تعيين غير متوفر" : "تعيين متوفر") +
          "</button>" +
          '<button type="button" class="btn btn-outline btn-sm mat-edit-btn" data-id="' +
          m.id +
          '">تعديل</button>' +
          '<button type="button" class="btn btn-danger btn-sm mat-delete-btn" data-id="' +
          m.id +
          '">حذف</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  async function loadDashboard() {
    var data = await apiJson("/api/admin/bootstrap");
    state.stats = data.stats;
    state.orders = data.orders;
    state.projects = data.projects;
    state.materials = data.materials || [];
    state.services = data.services;
    state.faqs = data.faqs;
    state.promo = data.promo;
    state.settings = data.settings;

    renderStats();
    renderOrderServiceFilter();
    renderOrders();
    renderProjects();
    renderMaterials();
    renderContentForms();
    renderSettingsForm();
    showScreen("admin");
  }

  async function initAuth() {
    try {
      var status = await apiJson("/api/auth/status");
      if (!status.authenticated) {
        showScreen("login");
      } else {
        await loadDashboard();
      }
    } catch {
      showScreen("login");
    }
  }

  // تسجيل الدخول بالبريد الإلكتروني والرمز السري
  document.getElementById("login-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var errEl = document.getElementById("login-error");
    errEl.hidden = true;
    var email = (document.getElementById("login-email").value || "").trim();
    var password = document.getElementById("login-password").value;
    try {
      await apiJson("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password })
      });
      e.target.reset();
      await loadDashboard();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  // تسجيل الخروج والتحديث الحي
  var refreshTimer = null;
  function startAutoRefresh() {
    if (refreshTimer) window.clearInterval(refreshTimer);
    refreshTimer = window.setInterval(function () {
      if (adminShell.hidden) return;
      apiJson("/api/admin/bootstrap")
        .then(function (data) {
          state.stats = data.stats;
          state.orders = data.orders;
          renderStats();
          renderOrders();
        })
        .catch(function () {});
    }, 30000);
  }

  var togglePwdBtn = document.getElementById("toggle-pwd-btn");
  var loginPwdInput = document.getElementById("login-password");
  if (togglePwdBtn && loginPwdInput) {
    togglePwdBtn.addEventListener("click", function () {
      var show = loginPwdInput.type === "password";
      loginPwdInput.type = show ? "text" : "password";
      togglePwdBtn.textContent = show ? "إخفاء" : "إظهار";
    });
  }

  var refreshBtn = document.getElementById("refresh-admin-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", async function () {
      try {
        await loadDashboard();
        showToast("تم تحديث البيانات بنجاح.");
      } catch {
        // تم التعامل مع انتهاء الجلسة تلقائياً
      }
    });
  }

  document.getElementById("logout-btn").addEventListener("click", async function () {
    if (refreshTimer) window.clearInterval(refreshTimer);
    await apiJson("/api/auth/logout", { method: "POST" }).catch(function () {});
    showScreen("login");
  });

  startAutoRefresh();

  // التنقل بين التبويبات
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-tab");
      document.querySelectorAll(".tab-btn").forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      document.querySelectorAll(".tab-panel").forEach(function (panel) {
        panel.hidden = panel.id !== "tab-" + target;
      });
    });
  });

  // فلاتر الطلبات
  ["order-search", "order-type-filter", "order-status-filter", "order-service-filter"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", renderOrders);
    el.addEventListener("change", renderOrders);
  });

  // ضغط الصور تلقائياً قبل الرفع لتسريع التحميل
  async function compressImageBeforeUpload(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return file;
    try {
      var dataUrl = await new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () {
          resolve(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      var img = await new Promise(function (resolve, reject) {
        var el = new Image();
        el.onload = function () {
          resolve(el);
        };
        el.onerror = reject;
        el.src = dataUrl;
      });
      var maxDim = 1400;
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (file.size <= 120 * 1024 && w <= maxDim && h <= maxDim) return file;
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      var outType = file.type === "image/png" ? "image/png" : "image/webp";
      var blob = await new Promise(function (resolve) {
        canvas.toBlob(resolve, outType, 0.82);
      });
      if (file.type === "image/png" && (!blob || blob.size >= file.size)) {
        blob = await new Promise(function (resolve) {
          canvas.toBlob(resolve, "image/jpeg", 0.84);
        });
      }
      if (blob && blob.size > 0 && blob.size < file.size) {
        return blob;
      }
    } catch {
      // في حال تعذر الضغط نرفع الملف الأصلي
    }
    return file;
  }

  // إدارة مواد البناء (معرض صور متعدد، أنواع وقياسات، إخفاء/إظهار، حذف)
  var editingMatImages = [];
  var editingMatVariants = [];

  function renderMatGalleryEditor() {
    var box = document.getElementById("mat-gallery-editor");
    if (!box) return;
    if (!editingMatImages.length) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.innerHTML = editingMatImages
      .map(function (url, idx) {
        var isMain = idx === 0;
        return (
          '<div class="admin-gallery-tile">' +
          '<img src="' +
          escapeHtml(url) +
          '" alt="صورة ' +
          (idx + 1) +
          '">' +
          '<div class="admin-gallery-actions">' +
          (isMain
            ? '<span class="mat-pill">★ الرئيسية</span>'
            : '<button type="button" class="btn btn-outline btn-sm" data-gal-main="' + idx + '">رئيسية</button>') +
          '<button type="button" class="btn btn-outline btn-sm" data-gal-prev="' +
          idx +
          '"' +
          (idx === 0 ? " disabled" : "") +
          '>→</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-gal-next="' +
          idx +
          '"' +
          (idx === editingMatImages.length - 1 ? " disabled" : "") +
          '>←</button>' +
          '<button type="button" class="btn btn-danger btn-sm" data-gal-del="' +
          idx +
          '">حذف</button>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function syncVariantsFromDom() {
    var box = document.getElementById("mat-variants-editor");
    if (!box) return;
    editingMatVariants = Array.from(box.querySelectorAll(".admin-variant-row")).map(function (row) {
      return {
        label: row.querySelector(".var-label")?.value.trim() || "",
        price: row.querySelector(".var-price")?.value.trim() || "",
        unit: row.querySelector(".var-unit")?.value.trim() || "",
        in_stock: row.querySelector(".var-stock")?.value !== "0"
      };
    });
  }

  function renderMatVariantsEditor() {
    var box = document.getElementById("mat-variants-editor");
    if (!box) return;
    if (!editingMatVariants.length) {
      box.innerHTML = '<div class="empty-state" style="padding:10px;">لا توجد قياسات مضافة بعد (اختياري).</div>';
      return;
    }
    box.innerHTML = editingMatVariants
      .map(function (v, idx) {
        return (
          '<div class="admin-variant-row" data-var-idx="' +
          idx +
          '">' +
          '<input type="text" class="var-label" value="' +
          escapeHtml(v.label) +
          '" placeholder="القياس / النوع (مثال: 12 ملم (1/2 إنج))">' +
          '<input type="text" class="var-price" value="' +
          escapeHtml(v.price || "") +
          '" placeholder="السعر د.ع (اختياري)">' +
          '<input type="text" class="var-unit" value="' +
          escapeHtml(v.unit || "") +
          '" placeholder="الوحدة (اختياري)">' +
          '<select class="var-stock"><option value="1"' +
          (v.in_stock !== false ? " selected" : "") +
          '>متوفر</option><option value="0"' +
          (v.in_stock === false ? " selected" : "") +
          '>غير متوفر</option></select>' +
          '<button type="button" class="btn btn-danger btn-sm var-del-btn" data-var-del="' +
          idx +
          '">حذف</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function resetMaterialForm() {
    document.getElementById("mat-id").value = "";
    document.getElementById("mat-name").value = "";
    document.getElementById("mat-category").value = "";
    document.getElementById("mat-unit").value = "";
    document.getElementById("mat-price").value = "";
    document.getElementById("mat-stock").value = "1";
    document.getElementById("mat-visible").checked = true;
    var imgsInput = document.getElementById("mat-images-input");
    if (imgsInput) imgsInput.value = "";
    document.getElementById("mat-form-title").textContent = "إضافة مادة جديدة";
    document.getElementById("mat-cancel-edit").hidden = true;
    editingMatImages = [];
    editingMatVariants = [];
    renderMatGalleryEditor();
    renderMatVariantsEditor();
  }

  renderMatVariantsEditor();

  var matSearchAdmin = document.getElementById("admin-mat-search");
  if (matSearchAdmin) {
    matSearchAdmin.addEventListener("input", renderMaterials);
  }

  var matImgsInput = document.getElementById("mat-images-input");
  if (matImgsInput) {
    matImgsInput.addEventListener("change", async function (e) {
      var files = Array.from(e.target.files || []);
      if (!files.length) return;
      try {
        for (var i = 0; i < files.length; i += 1) {
          var compressed = await compressImageBeforeUpload(files[i]);
          var res = await fetch("/api/admin/upload?folder=materials", {
            method: "POST",
            headers: { "Content-Type": compressed.type || files[i].type || "application/octet-stream" },
            body: compressed
          });
          var data = await res.json();
          if (!res.ok) throw new Error(data.error || "فشل رفع صورة المادة.");
          editingMatImages.push(data.imageUrl);
        }
        renderMatGalleryEditor();
        showToast("تم رفع وضغط " + files.length + " صورة بنجاح.");
      } catch (err) {
        showToast(err.message, true);
      } finally {
        matImgsInput.value = "";
      }
    });
  }

  var matGalEditor = document.getElementById("mat-gallery-editor");
  if (matGalEditor) {
    matGalEditor.addEventListener("click", function (e) {
      var mainBtn = e.target.closest("[data-gal-main]");
      if (mainBtn) {
        var mIdx = Number(mainBtn.getAttribute("data-gal-main"));
        if (mIdx > 0 && mIdx < editingMatImages.length) {
          var chosen = editingMatImages.splice(mIdx, 1)[0];
          editingMatImages.unshift(chosen);
          renderMatGalleryEditor();
        }
        return;
      }
      var prevBtn = e.target.closest("[data-gal-prev]");
      if (prevBtn) {
        var pIdx = Number(prevBtn.getAttribute("data-gal-prev"));
        if (pIdx > 0) {
          var tmpP = editingMatImages[pIdx - 1];
          editingMatImages[pIdx - 1] = editingMatImages[pIdx];
          editingMatImages[pIdx] = tmpP;
          renderMatGalleryEditor();
        }
        return;
      }
      var nextBtn = e.target.closest("[data-gal-next]");
      if (nextBtn) {
        var nIdx = Number(nextBtn.getAttribute("data-gal-next"));
        if (nIdx < editingMatImages.length - 1) {
          var tmpN = editingMatImages[nIdx + 1];
          editingMatImages[nIdx + 1] = editingMatImages[nIdx];
          editingMatImages[nIdx] = tmpN;
          renderMatGalleryEditor();
        }
        return;
      }
      var delBtn = e.target.closest("[data-gal-del]");
      if (delBtn) {
        var dIdx = Number(delBtn.getAttribute("data-gal-del"));
        editingMatImages.splice(dIdx, 1);
        renderMatGalleryEditor();
      }
    });
  }

  var addMatVarBtn = document.getElementById("add-mat-variant-btn");
  if (addMatVarBtn) {
    addMatVarBtn.addEventListener("click", function () {
      syncVariantsFromDom();
      editingMatVariants.push({ label: "", price: "", unit: "", in_stock: true });
      renderMatVariantsEditor();
    });
  }

  var matVarEditor = document.getElementById("mat-variants-editor");
  if (matVarEditor) {
    matVarEditor.addEventListener("click", function (e) {
      var delBtn = e.target.closest("[data-var-del]");
      if (!delBtn) return;
      syncVariantsFromDom();
      editingMatVariants.splice(Number(delBtn.getAttribute("data-var-del")), 1);
      renderMatVariantsEditor();
    });
  }

  var matCancelEdit = document.getElementById("mat-cancel-edit");
  if (matCancelEdit) {
    matCancelEdit.addEventListener("click", resetMaterialForm);
  }

  var matForm = document.getElementById("material-form");
  if (matForm) {
    matForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      syncVariantsFromDom();
      var id = document.getElementById("mat-id").value;
      var payload = {
        name: document.getElementById("mat-name").value.trim(),
        category: document.getElementById("mat-category").value.trim(),
        unit: document.getElementById("mat-unit").value.trim(),
        price: document.getElementById("mat-price").value.trim(),
        inStock: document.getElementById("mat-stock").value === "1",
        isVisible: document.getElementById("mat-visible").checked,
        imageUrl: editingMatImages[0] || "",
        images: editingMatImages.slice(),
        variants: editingMatVariants.filter(function (v) {
          return v.label;
        })
      };
      try {
        var res = id
          ? await apiJson("/api/admin/materials/" + id, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            })
          : await apiJson("/api/admin/materials", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
        state.materials = res.materials;
        renderMaterials();
        resetMaterialForm();
        showToast(id ? "تم تحديث المادة وانعكست بالموقع." : "تمت إضافة المادة وانعكست بالموقع.");
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  var matListAdmin = document.getElementById("admin-materials-list");
  if (matListAdmin) {
    matListAdmin.addEventListener("click", async function (e) {
      var visBtn = e.target.closest(".mat-toggle-visible-btn");
      if (visBtn) {
        var vId = visBtn.getAttribute("data-id");
        var nextVis = visBtn.getAttribute("data-next") === "1";
        try {
          var vRes = await apiJson("/api/admin/materials/" + vId, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isVisible: nextVis })
          });
          state.materials = vRes.materials;
          renderMaterials();
          showToast(nextVis ? "تم إظهار المادة بالموقع." : "تم إخفاء المادة من الموقع.");
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      var stkBtn = e.target.closest(".mat-toggle-stock-btn");
      if (stkBtn) {
        var sId = stkBtn.getAttribute("data-id");
        var nextStk = stkBtn.getAttribute("data-next") === "1";
        try {
          var sRes = await apiJson("/api/admin/materials/" + sId, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inStock: nextStk })
          });
          state.materials = sRes.materials;
          renderMaterials();
          showToast(nextStk ? "تم تعيين المادة متوفرة." : "تم تعيين المادة غير متوفرة.");
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      var editBtn = e.target.closest(".mat-edit-btn");
      if (editBtn) {
        var mId = Number(editBtn.getAttribute("data-id"));
        var m = state.materials.find(function (item) {
          return item.id === mId;
        });
        if (!m) return;
        document.getElementById("mat-id").value = m.id;
        document.getElementById("mat-name").value = m.name;
        document.getElementById("mat-category").value = m.category;
        document.getElementById("mat-unit").value = m.unit;
        document.getElementById("mat-price").value = m.price || "";
        document.getElementById("mat-stock").value = m.in_stock !== 0 ? "1" : "0";
        document.getElementById("mat-visible").checked = m.is_visible !== 0;
        editingMatImages = Array.isArray(m.images) && m.images.length ? m.images.slice() : m.image_url ? [m.image_url] : [];
        editingMatVariants = Array.isArray(m.variants)
          ? m.variants.map(function (v) {
              return { label: v.label, price: v.price || "", unit: v.unit || "", in_stock: v.in_stock !== false };
            })
          : [];
        renderMatGalleryEditor();
        renderMatVariantsEditor();
        document.getElementById("mat-form-title").textContent = "تعديل المادة";
        document.getElementById("mat-cancel-edit").hidden = false;
        return;
      }

      var delBtn = e.target.closest(".mat-delete-btn");
      if (delBtn) {
        var dId = delBtn.getAttribute("data-id");
        try {
          var dRes = await apiJson("/api/admin/materials/" + dId, { method: "DELETE" });
          state.materials = dRes.materials;
          renderMaterials();
          showToast("تم حذف المادة.");
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });
  }

  // تغيير حالة الطلب أو حذفه
  document.getElementById("orders-container").addEventListener("change", async function (e) {
    if (!e.target.classList.contains("order-status-select")) return;
    var id = e.target.getAttribute("data-order-id");
    try {
      var res = await apiJson("/api/admin/orders/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: e.target.value })
      });
      state.stats = res.stats;
      state.orders = state.orders.map(function (o) {
        return o.id === Number(id) ? res.order : o;
      });
      renderStats();
      renderOrders();
      showToast("تم تحديث حالة الطلب بنجاح.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("orders-container").addEventListener("click", async function (e) {
    var noteBtn = e.target.closest(".order-save-note-btn");
    if (noteBtn) {
      var nId = noteBtn.getAttribute("data-order-id");
      var noteInput = document.querySelector('.order-note-input[data-note-id="' + nId + '"]');
      var noteVal = noteInput ? noteInput.value.trim() : "";
      try {
        var nRes = await apiJson("/api/admin/orders/" + nId, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adminNote: noteVal })
        });
        state.orders = state.orders.map(function (o) {
          return o.id === Number(nId) ? nRes.order : o;
        });
        showToast("تم حفظ الملاحظة الإدارية.");
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    var printBtn = e.target.closest(".order-print-btn");
    if (printBtn) {
      var pId = Number(printBtn.getAttribute("data-order-id"));
      var order = (state.orders || []).find(function (o) {
        return o.id === pId;
      });
      var voucher = document.getElementById("print-voucher");
      if (order && voucher) {
        var rowsHtml =
          order.order_type === "materials" && Array.isArray(order.items) && order.items.length
            ? order.items
                .map(function (it, idx) {
                  return (
                    "<tr><td>" +
                    (idx + 1) +
                    "</td><td>" +
                    escapeHtml(it.name) +
                    (it.variant ? " (" + escapeHtml(it.variant) + ")" : "") +
                    "</td><td>" +
                    escapeHtml(it.quantity) +
                    " " +
                    escapeHtml(it.unit) +
                    "</td><td>" +
                    (it.price ? escapeHtml(it.price) : "حسب الاتفاق") +
                    "</td></tr>"
                  );
                })
                .join("")
            : "<tr><td>1</td><td>" +
              escapeHtml(order.service) +
              "</td><td>—</td><td>حسب الاتفاق</td></tr>";

        voucher.innerHTML =
          '<div class="voucher-head">' +
          '<div class="voucher-brand">' +
          '<img src="/assets/logo.jpg" alt="شعار الشركة">' +
          "<div><h2>شركة النمر البصري للمقاولات والعقار (THE TIGER)</h2><p>كشف طلب رسمي · البصرة</p></div>" +
          "</div>" +
          "<div><strong>رقم الطلب: #" +
          order.id +
          "</strong><br><span>" +
          escapeHtml(formatDateBaghdad(order.created_at)) +
          "</span></div>" +
          "</div>" +
          "<p><strong>اسم الزبون:</strong> " +
          escapeHtml(order.name) +
          " &nbsp;|&nbsp; <strong>رقم الهاتف:</strong> <span dir='ltr'>" +
          escapeHtml(order.phone) +
          "</span> &nbsp;|&nbsp; <strong>المنطقة:</strong> " +
          escapeHtml(order.area) +
          "</p>" +
          '<table class="voucher-table"><thead><tr><th>#</th><th>البيان / المادة</th><th>الكمية / الوحدة</th><th>السعر</th></tr></thead><tbody>' +
          rowsHtml +
          "</tbody></table>" +
          (order.message ? "<p><strong>ملاحظة الزبون:</strong> " + escapeHtml(order.message) + "</p>" : "") +
          (order.admin_note ? "<p><strong>ملاحظة الإدارة:</strong> " + escapeHtml(order.admin_note) + "</p>" : "") +
          '<div class="voucher-sign"><span>توقيع المستلم</span><span>ختم الشركة</span></div>';
        window.print();
      }
      return;
    }

    var btn = e.target.closest(".order-delete-btn");
    if (!btn) return;
    var id = btn.getAttribute("data-order-id");
    try {
      var res = await apiJson("/api/admin/orders/" + id, { method: "DELETE" });
      state.stats = res.stats;
      state.orders = state.orders.filter(function (o) {
        return o.id !== Number(id);
      });
      renderStats();
      renderOrders();
      showToast("تم حذف الطلب.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // رفع صورة المشروع ومعاينتها
  function setProjectPreview(url) {
    var wrap = document.getElementById("project-preview-wrap");
    var img = document.getElementById("project-preview-img");
    document.getElementById("project-image-url").value = url || "";
    if (url) {
      img.src = url;
      wrap.hidden = false;
    } else {
      img.src = "";
      wrap.hidden = true;
    }
  }

  function resetProjectForm() {
    document.getElementById("project-id").value = "";
    document.getElementById("project-title").value = "";
    document.getElementById("project-area").value = "";
    document.getElementById("project-desc").value = "";
    document.getElementById("project-image-input").value = "";
    document.getElementById("project-form-title").textContent = "إضافة مشروع جديد";
    document.getElementById("project-cancel-edit").hidden = true;
    setProjectPreview("");
  }

  document.getElementById("project-image-input").addEventListener("change", async function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      var compressed = await compressImageBeforeUpload(file);
      var res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": compressed.type || file.type || "application/octet-stream" },
        body: compressed
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل رفع الصورة.");
      setProjectPreview(data.imageUrl);
      showToast("تم ضغط ورفع صورة المشروع بنجاح.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("project-clear-img").addEventListener("click", function () {
    document.getElementById("project-image-input").value = "";
    setProjectPreview("");
  });

  document.getElementById("project-cancel-edit").addEventListener("click", resetProjectForm);

  document.getElementById("project-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var id = document.getElementById("project-id").value;
    var payload = {
      title: document.getElementById("project-title").value.trim(),
      area: document.getElementById("project-area").value.trim(),
      description: document.getElementById("project-desc").value.trim(),
      imageUrl: document.getElementById("project-image-url").value.trim()
    };

    try {
      var res = id
        ? await apiJson("/api/admin/projects/" + id, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          })
        : await apiJson("/api/admin/projects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
      state.projects = res.projects;
      renderProjects();
      resetProjectForm();
      showToast(id ? "تم تحديث المشروع وانعكس في الموقع." : "تمت إضافة المشروع وانعكس في الموقع.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("admin-projects-list").addEventListener("click", async function (e) {
    var editBtn = e.target.closest(".project-edit-btn");
    if (editBtn) {
      var editId = Number(editBtn.getAttribute("data-id"));
      var p = state.projects.find(function (item) {
        return item.id === editId;
      });
      if (!p) return;
      document.getElementById("project-id").value = p.id;
      document.getElementById("project-title").value = p.title;
      document.getElementById("project-area").value = p.area;
      document.getElementById("project-desc").value = p.description || "";
      setProjectPreview(p.image_url || "");
      document.getElementById("project-form-title").textContent = "تعديل المشروع";
      document.getElementById("project-cancel-edit").hidden = false;
      return;
    }

    var delBtn = e.target.closest(".project-delete-btn");
    if (delBtn) {
      var delId = delBtn.getAttribute("data-id");
      try {
        var res = await apiJson("/api/admin/projects/" + delId, { method: "DELETE" });
        state.projects = res.projects;
        renderProjects();
        showToast("تم حذف المشروع.");
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  // حفظ شريط العرض
  document.getElementById("promo-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var res = await apiJson("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promo: {
            enabled: document.getElementById("promo-enabled").checked,
            badge: "عرض خاص",
            title: document.getElementById("promo-title").value.trim(),
            discount: document.getElementById("promo-discount").value.trim(),
            endDate: document.getElementById("promo-end-date").value.trim(),
            priceBefore: (document.getElementById("promo-price-before")?.value || "").trim(),
            priceAfter: (document.getElementById("promo-price-after")?.value || "").trim()
          }
        })
      });
      state.promo = res.promo;
      showToast("تم تحديث شريط العرض بالموقع.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // حفظ الخدمات
  document.getElementById("services-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var items = Array.from(document.querySelectorAll("#admin-services-list .editable-item")).map(
      function (row) {
        return {
          icon_key: row.getAttribute("data-icon-key") || "design",
          title: row.querySelector(".svc-title-input").value.trim(),
          description: row.querySelector(".svc-desc-input").value.trim()
        };
      }
    );
    try {
      var res = await apiJson("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services: items })
      });
      state.services = res.services;
      state.stats = res.stats;
      renderStats();
      renderOrderServiceFilter();
      showToast("تم حفظ نصوص الخدمات.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // الأسئلة الشائعة
  document.getElementById("add-faq-btn").addEventListener("click", function () {
    state.faqs.push({ question: "", answer: "" });
    renderFaqEditor();
  });

  document.getElementById("admin-faqs-list").addEventListener("click", function (e) {
    var btn = e.target.closest(".faq-remove-btn");
    if (!btn) return;
    var row = btn.closest(".editable-item");
    var idx = Number(row.getAttribute("data-faq-index"));
    state.faqs.splice(idx, 1);
    renderFaqEditor();
  });

  document.getElementById("faqs-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var items = Array.from(document.querySelectorAll("#admin-faqs-list .editable-item")).map(
      function (row) {
        return {
          question: row.querySelector(".faq-q-input").value.trim(),
          answer: row.querySelector(".faq-a-input").value.trim()
        };
      }
    );
    try {
      var res = await apiJson("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faqs: items })
      });
      state.faqs = res.faqs;
      renderFaqEditor();
      showToast("تم حفظ الأسئلة الشائعة.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // إعدادات الموقع
  document.getElementById("settings-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var res = await apiJson("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: document.getElementById("set-phone").value.trim(),
          whatsapp: document.getElementById("set-whatsapp").value.trim(),
          address: document.getElementById("set-address").value.trim(),
          workingHours: document.getElementById("set-hours").value.trim(),
          social: {
            facebook: document.getElementById("set-fb").value.trim(),
            instagram: document.getElementById("set-ig").value.trim(),
            tiktok: document.getElementById("set-tt").value.trim(),
            youtube: document.getElementById("set-yt").value.trim()
          }
        })
      });
      state.settings = res.settings;
      renderReadinessBanner();
      showToast("تم حفظ إعدادات الموقع وانعكست مباشرة بالموقع.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  var goSettingsBtn = document.getElementById("go-settings-btn");
  if (goSettingsBtn) {
    goSettingsBtn.addEventListener("click", function () {
      var tabBtn = document.querySelector('.tab-btn[data-tab="settings"]');
      if (tabBtn) tabBtn.click();
    });
  }

  var restoreBtn = document.getElementById("restore-backup-btn");
  if (restoreBtn) {
    restoreBtn.addEventListener("click", async function () {
      var fileInput = document.getElementById("restore-file-input");
      var file = fileInput && fileInput.files && fileInput.files[0];
      if (!file) {
        showToast("يرجى اختيار ملف نسخة احتياطية (JSON) أولاً.", true);
        return;
      }
      try {
        var text = await file.text();
        var parsed = JSON.parse(text);
        await apiJson("/api/admin/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed)
        });
        fileInput.value = "";
        await loadDashboard();
        showToast("تمت استعادة النسخة الاحتياطية بنجاح.");
      } catch (err) {
        showToast(err.message || "تعذر قراءة ملف النسخة الاحتياطية.", true);
      }
    });
  }

  initAuth();
})();
