(function () {
  "use strict";

  var state = {
    stats: null,
    orders: [],
    projects: [],
    services: [],
    faqs: [],
    promo: null,
    settings: null
  };

  var authLoading = document.getElementById("auth-loading");
  var setupScreen = document.getElementById("setup-screen");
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
    setupScreen.hidden = screenName !== "setup";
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

  function normalizeCustomerWhatsApp(phone, customerName, serviceName) {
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
    var query = (document.getElementById("order-search").value || "").trim().toLowerCase();
    var statusFilter = document.getElementById("order-status-filter").value;
    var serviceFilter = document.getElementById("order-service-filter").value;

    var filtered = (state.orders || []).filter(function (o) {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (serviceFilter !== "all" && o.service !== serviceFilter) return false;
      if (query) {
        var hay = (o.name + " " + o.phone + " " + o.area + " " + o.service + " " + o.message).toLowerCase();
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
        var waHref = normalizeCustomerWhatsApp(o.phone, o.name, o.service);
        var msgHtml = o.message
          ? "<div><strong>الرسالة:</strong> " + escapeHtml(o.message) + "</div>"
          : "";
        return (
          '<article class="order-card" data-order-id="' +
          o.id +
          '">' +
          '<div class="order-card__head">' +
          "<strong>" +
          escapeHtml(o.name) +
          "</strong>" +
          '<span class="status-badge status-badge--' +
          escapeHtml(o.status) +
          '">' +
          statusLabelAr(o.status) +
          "</span>" +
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
          msgHtml +
          "<div><strong>التاريخ:</strong> " +
          escapeHtml(formatDateBaghdad(o.created_at)) +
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
    document.getElementById("promo-end-date").value = promo.endDate || "5/1";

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

  async function loadDashboard() {
    var data = await apiJson("/api/admin/bootstrap");
    state.stats = data.stats;
    state.orders = data.orders;
    state.projects = data.projects;
    state.services = data.services;
    state.faqs = data.faqs;
    state.promo = data.promo;
    state.settings = data.settings;

    renderStats();
    renderOrderServiceFilter();
    renderOrders();
    renderProjects();
    renderContentForms();
    renderSettingsForm();
    showScreen("admin");
  }

  async function initAuth() {
    try {
      var status = await apiJson("/api/auth/status");
      if (status.setupRequired) {
        showScreen("setup");
      } else if (!status.authenticated) {
        showScreen("login");
      } else {
        await loadDashboard();
      }
    } catch {
      showScreen("login");
    }
  }

  // إعداد كلمة السر لأول مرة
  document.getElementById("setup-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var errEl = document.getElementById("setup-error");
    errEl.hidden = true;
    var password = document.getElementById("setup-password").value;
    var confirmPassword = document.getElementById("setup-confirm").value;
    try {
      await apiJson("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password, confirmPassword: confirmPassword })
      });
      e.target.reset();
      await loadDashboard();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  // تسجيل الدخول
  document.getElementById("login-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var errEl = document.getElementById("login-error");
    errEl.hidden = true;
    var password = document.getElementById("login-password").value;
    try {
      await apiJson("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password })
      });
      e.target.reset();
      await loadDashboard();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  // تسجيل الخروج
  document.getElementById("logout-btn").addEventListener("click", async function () {
    await apiJson("/api/auth/logout", { method: "POST" }).catch(function () {});
    showScreen("login");
  });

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
  ["order-search", "order-status-filter", "order-service-filter"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", renderOrders);
    document.getElementById(id).addEventListener("change", renderOrders);
  });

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
      var res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل رفع الصورة.");
      setProjectPreview(data.imageUrl);
      showToast("تم رفع الصورة بنجاح.");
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
            endDate: document.getElementById("promo-end-date").value.trim()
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

  // تغيير كلمة السر
  document.getElementById("password-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      await apiJson("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: document.getElementById("pwd-current").value,
          newPassword: document.getElementById("pwd-new").value,
          confirmPassword: document.getElementById("pwd-confirm").value
        })
      });
      e.target.reset();
      showToast("تم تحديث كلمة السر بنجاح.");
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
