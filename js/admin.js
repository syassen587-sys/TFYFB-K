/**
 * ==========================================================================
 * AY SE — Owner Admin Panel Controller (admin.html)
 * ==========================================================================
 * يتيح للمالك إنشاء كلمة مرور أدمن خاصة به، ثم تعديل رقم الموبايل،
 * اللينكات، صور وأسعار المنتجات، الأقسام، والهوية مباشرة من الموقع.
 */

(function (global) {
  "use strict";

  var ADMIN_PASS_KEY = "ayse_admin_pass_hash_v1";
  var ADMIN_SESSION_KEY = "ayse_admin_session_v1";
  var DATA = global.AYSE_DATA;

  function hashSecret(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return "ayse_" + (h >>> 0).toString(16);
  }

  function isAdminLoggedIn() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1" && Boolean(localStorage.getItem(ADMIN_PASS_KEY));
    } catch (e) {
      return false;
    }
  }

  function initAdminPage() {
    var root = document.getElementById("admin-page-root");
    if (!root) return;

    var UI = global.AYSE_UI;
    var setupGate = document.getElementById("admin-setup-gate");
    var loginGate = document.getElementById("admin-login-gate");
    var workspace = document.getElementById("admin-workspace");
    var setupForm = document.getElementById("admin-setup-form");
    var loginForm = document.getElementById("admin-login-form");
    var logoutBtn = document.getElementById("admin-logout-btn");
    var statusEl = document.getElementById("admin-override-status");

    function updateGateVisibility() {
      var savedHash = "";
      try {
        savedHash = localStorage.getItem(ADMIN_PASS_KEY) || "";
      } catch (e) {
        savedHash = "";
      }

      if (!savedHash) {
        setupGate.hidden = false;
        loginGate.hidden = true;
        workspace.hidden = true;
      } else if (!isAdminLoggedIn()) {
        setupGate.hidden = true;
        loginGate.hidden = false;
        workspace.hidden = true;
      } else {
        setupGate.hidden = true;
        loginGate.hidden = true;
        workspace.hidden = false;
        updateStatusPill();
      }
    }

    function updateStatusPill() {
      if (!statusEl) return;
      statusEl.textContent = DATA.hasActiveOverrides()
        ? "وضع الأدمن نشط — تعديلاتك محفوظة ومطبقة على الموقع"
        : "وضع الأدمن نشط";
    }

    function setFieldErr(input, msg) {
      var wrap = input.closest(".form-field");
      var err = wrap ? wrap.querySelector(".form-error") : null;
      if (wrap) wrap.classList.toggle("has-error", Boolean(msg));
      if (err) err.textContent = msg || "";
    }

    setupForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var p1 = document.getElementById("admin-setup-pass");
      var p2 = document.getElementById("admin-setup-confirm");
      var v1 = p1.value.trim();
      var v2 = p2.value.trim();

      setFieldErr(p1, "");
      setFieldErr(p2, "");

      if (v1.length < 4) {
        setFieldErr(p1, "كلمة المرور يجب أن تكون 4 أحرف أو أرقام على الأقل.");
        return;
      }
      if (v1 !== v2) {
        setFieldErr(p2, "كلمتا المرور غير متطابقتين.");
        return;
      }

      localStorage.setItem(ADMIN_PASS_KEY, hashSecret(v1));
      sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      setupForm.reset();
      updateGateVisibility();
      if (UI.initAdminFloatingBar) UI.initAdminFloatingBar();
      UI.showToast("تم إنشاء حساب الأدمن بنجاح! أهلاً بك.", "success");
    });

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = document.getElementById("admin-login-pass");
      var val = input.value.trim();
      var saved = localStorage.getItem(ADMIN_PASS_KEY) || "";

      if (hashSecret(val) === saved) {
        setFieldErr(input, "");
        sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
        loginForm.reset();
        updateGateVisibility();
        if (UI.initAdminFloatingBar) UI.initAdminFloatingBar();
        UI.showToast("تم تسجيل دخول الأدمن بنجاح.", "success");
      } else {
        setFieldErr(input, "كلمة المرور غير صحيحة.");
      }
    });

    logoutBtn.addEventListener("click", function () {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      updateGateVisibility();
      if (UI.initAdminFloatingBar) UI.initAdminFloatingBar();
      UI.showToast("تم تسجيل الخروج من وضع الأدمن.", "info");
    });

    /**
     * ضغط وتحويل الصورة المختارة من الجهاز لحفظها فوراً داخل المتصفح
     */
    function processImageFile(file, maxDimension) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type.startsWith("image/")) {
          reject(new Error("يرجى اختيار ملف صورة صالح."));
          return;
        }
        var reader = new FileReader();
        reader.onload = function (ev) {
          var img = new Image();
          img.onload = function () {
            var maxSide = maxDimension || 720;
            var w = img.width;
            var h = img.height;
            if (w > maxSide || h > maxSide) {
              if (w >= h) {
                h = Math.round((h * maxSide) / w);
                w = maxSide;
              } else {
                w = Math.round((w * maxSide) / h);
                h = maxSide;
              }
            }
            var canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            var ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, w, h);
            var outType = file.type === "image/png" ? "image/png" : "image/jpeg";
            var quality = outType === "image/jpeg" ? 0.82 : undefined;
            resolve(canvas.toDataURL(outType, quality));
          };
          img.onerror = function () { reject(new Error("تعذر قراءة الصورة.")); };
          img.src = ev.target.result;
        };
        reader.onerror = function () { reject(new Error("تعذر تحميل الملف.")); };
        reader.readAsDataURL(file);
      });
    }

    function bindImageUploader(fileInputId, pathInputId, previewImgId, maxDim) {
      var fileInput = document.getElementById(fileInputId);
      var pathInput = document.getElementById(pathInputId);
      var previewImg = document.getElementById(previewImgId);
      if (!fileInput || !pathInput || !previewImg) return;

      pathInput.addEventListener("input", function () {
        var val = pathInput.value.trim();
        if (val) previewImg.src = val;
      });

      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        processImageFile(file, maxDim).then(function (dataUrl) {
          pathInput.value = dataUrl;
          previewImg.src = dataUrl;
          UI.showToast("تم تجهيز الصورة — اضغط حفظ لتطبيقها.", "info");
        }).catch(function (err) {
          UI.showToast(err.message || "تعذر معالجة الصورة.", "error");
        });
      });
    }

    // Tabs switching
    var tabButtons = document.querySelectorAll("[data-admin-tab]");
    var tabPanels = document.querySelectorAll("[data-admin-panel]");
    tabButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-admin-tab");
        tabButtons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        tabPanels.forEach(function (panel) {
          panel.hidden = panel.getAttribute("data-admin-panel") !== target;
        });
      });
    });

    // ----------------------------------------------------------------------
    // 1. Contact & Links Form
    // ----------------------------------------------------------------------
    var contactForm = document.getElementById("admin-contact-form");
    var cfgWhatsappNum = document.getElementById("cfg-whatsapp-num");
    var cfgWhatsappChannel = document.getElementById("cfg-whatsapp-channel");
    var cfgYoutubeUrl = document.getElementById("cfg-youtube-url");
    var cfgInstagramUrl = document.getElementById("cfg-instagram-url");
    var cfgFacebookUrl = document.getElementById("cfg-facebook-url");
    var cfgTiktokUrl = document.getElementById("cfg-tiktok-url");

    function populateContactForm() {
      var cfg = DATA.SITE_CONFIG;
      cfgWhatsappNum.value = cfg.whatsappNumber || "";
      cfgWhatsappChannel.value = cfg.whatsappChannelUrl || "";
      cfgYoutubeUrl.value = cfg.youtubeUrl || "";
      cfgInstagramUrl.value = cfg.instagramUrl || "";
      cfgFacebookUrl.value = cfg.facebookUrl || "";
      cfgTiktokUrl.value = cfg.tiktokUrl || "";
    }

    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var nextConfig = Object.assign({}, DATA.SITE_CONFIG, {
        whatsappNumber: cfgWhatsappNum.value.trim(),
        whatsappChannelUrl: cfgWhatsappChannel.value.trim(),
        youtubeUrl: cfgYoutubeUrl.value.trim(),
        instagramUrl: cfgInstagramUrl.value.trim(),
        facebookUrl: cfgFacebookUrl.value.trim(),
        tiktokUrl: cfgTiktokUrl.value.trim()
      });

      DATA.saveOverrides(nextConfig, DATA.CATEGORIES, DATA.PRODUCTS);
      if (UI.applyDynamicBranding) UI.applyDynamicBranding();
      updateStatusPill();
      UI.showToast("تم حفظ رقم الموبايل واللينكات بنجاح وتفعيلها في الموقع.", "success");
    });

    // ----------------------------------------------------------------------
    // 2. Inline Fast Product Editor + Full Add/Edit Product Form
    // ----------------------------------------------------------------------
    var prodForm = document.getElementById("admin-product-form");
    var prodFormTitle = document.getElementById("admin-product-form-title");
    var prodEditId = document.getElementById("prod-edit-id");
    var prodName = document.getElementById("prod-name");
    var prodCategory = document.getElementById("prod-category");
    var prodPrice = document.getElementById("prod-price");
    var prodDesc = document.getElementById("prod-desc");
    var prodImgPath = document.getElementById("prod-image-path");
    var prodImgPreview = document.getElementById("prod-image-preview");
    var prodFeatured = document.getElementById("prod-featured");
    var prodInStock = document.getElementById("prod-instock");
    var prodSubmitBtn = document.getElementById("prod-submit-btn");
    var prodCancelBtn = document.getElementById("prod-cancel-edit-btn");
    var prodListEl = document.getElementById("admin-products-list");
    var prodCountEl = document.getElementById("admin-products-count");

    bindImageUploader("prod-image-file", "prod-image-path", "prod-image-preview", 680);

    function syncProductCategorySelect() {
      var prev = prodCategory.value;
      prodCategory.innerHTML = DATA.CATEGORIES.map(function (c) {
        return '<option value="' + UI.escapeHtml(c.id) + '">' + UI.escapeHtml(c.name) + "</option>";
      }).join("");
      if (prev && DATA.getCategoryById(prev)) {
        prodCategory.value = prev;
      }
    }

    function resetProductForm() {
      prodEditId.value = "";
      prodForm.reset();
      prodImgPath.value = "images/logo.png";
      prodImgPreview.src = "images/logo.png";
      prodInStock.checked = true;
      prodFeatured.checked = false;
      prodFormTitle.textContent = "إضافة منتج جديد (أو تعديل كامل)";
      prodSubmitBtn.textContent = "إضافة المنتج";
      prodCancelBtn.hidden = true;
    }

    function renderAdminProductsList() {
      prodCountEl.textContent = DATA.PRODUCTS.length + " منتج";
      prodListEl.innerHTML = DATA.PRODUCTS.map(function (p) {
        var cat = DATA.getCategoryById(p.category);
        return (
          '<article class="admin-inline-row" data-inline-row="' + UI.escapeHtml(p.id) + '">' +
            '<div class="admin-inline-media">' +
              '<img src="' + UI.escapeHtml(p.image) + '" alt="' + UI.escapeHtml(p.name) + '" class="admin-list-thumb">' +
              '<label class="btn btn-outline btn-sm" style="cursor:pointer;">' +
                "تغيير الصورة" +
                '<input type="file" accept="image/*" data-inline-img="' + UI.escapeHtml(p.id) + '" hidden>' +
              "</label>" +
            "</div>" +
            '<div class="admin-inline-fields">' +
              '<div class="form-field">' +
                '<label class="control-label">اسم المنتج (' + UI.escapeHtml(cat ? cat.name : p.category) + ")</label>" +
                '<input type="text" class="form-control" data-inline-name="' + UI.escapeHtml(p.id) + '" value="' + UI.escapeHtml(p.name) + '">' +
              "</div>" +
              '<div class="form-field">' +
                '<label class="control-label">السعر (ج.م)</label>' +
                '<input type="number" min="1" step="1" class="form-control" data-inline-price="' + UI.escapeHtml(p.id) + '" value="' + Number(p.price) + '">' +
              "</div>" +
            "</div>" +
            '<div class="admin-inline-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-inline-save="' + UI.escapeHtml(p.id) + '">حفظ</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit-product="' + UI.escapeHtml(p.id) + '">تعديل كامل</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-delete-product="' + UI.escapeHtml(p.id) + '">حذف</button>' +
            "</div>" +
          "</article>"
        );
      }).join("");
    }

    prodListEl.addEventListener("change", function (event) {
      var fileInput = event.target.closest("[data-inline-img]");
      if (!fileInput) return;
      var pid = fileInput.getAttribute("data-inline-img");
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;

      processImageFile(file, 680).then(function (dataUrl) {
        var nextProducts = DATA.PRODUCTS.map(function (item) {
          if (item.id === pid) {
            return Object.assign({}, item, { image: dataUrl });
          }
          return item;
        });
        DATA.saveOverrides(DATA.SITE_CONFIG, DATA.CATEGORIES, nextProducts);
        updateStatusPill();
        renderAdminProductsList();
        UI.showToast("تم تغيير صورة المنتج وحفظها فوراً.", "success");
      }).catch(function (err) {
        UI.showToast(err.message || "تعذر تغيير الصورة.", "error");
      });
    });

    prodListEl.addEventListener("click", function (event) {
      var saveBtn = event.target.closest("[data-inline-save]");
      if (saveBtn) {
        var id = saveBtn.getAttribute("data-inline-save");
        var row = saveBtn.closest("[data-inline-row]");
        var nameInput = row.querySelector('[data-inline-name="' + id + '"]');
        var priceInput = row.querySelector('[data-inline-price="' + id + '"]');
        var newName = nameInput.value.trim();
        var newPrice = Number(priceInput.value);

        if (!newName || !newPrice || newPrice <= 0) {
          UI.showToast("يرجى كتابة اسم وسعر صحيحين للمنتج.", "error");
          return;
        }

        var next = DATA.PRODUCTS.map(function (item) {
          if (item.id === id) {
            return Object.assign({}, item, { name: newName, price: newPrice });
          }
          return item;
        });

        DATA.saveOverrides(DATA.SITE_CONFIG, DATA.CATEGORIES, next);
        updateStatusPill();
        renderAdminProductsList();
        UI.showToast("تم حفظ الاسم والسعر الجديدين.", "success");
        return;
      }

      var editBtn = event.target.closest("[data-edit-product]");
      if (editBtn) {
        var editId = editBtn.getAttribute("data-edit-product");
        var p = DATA.getProductById(editId);
        if (!p) return;
        prodEditId.value = p.id;
        prodName.value = p.name;
        syncProductCategorySelect();
        prodCategory.value = p.category;
        prodPrice.value = String(p.price);
        prodDesc.value = p.description;
        prodImgPath.value = p.image;
        prodImgPreview.src = p.image;
        prodFeatured.checked = Boolean(p.featured);
        prodInStock.checked = p.inStock !== false;
        prodFormTitle.textContent = "تعديل كامل للمنتج: " + p.name;
        prodSubmitBtn.textContent = "حفظ التعديلات";
        prodCancelBtn.hidden = false;
        prodForm.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      var delBtn = event.target.closest("[data-delete-product]");
      if (delBtn) {
        var delId = delBtn.getAttribute("data-delete-product");
        var nextList = DATA.PRODUCTS.filter(function (i) { return i.id !== delId; });
        DATA.saveOverrides(DATA.SITE_CONFIG, DATA.CATEGORIES, nextList);
        updateStatusPill();
        renderAdminProductsList();
        if (prodEditId.value === delId) resetProductForm();
        UI.showToast("تم حذف المنتج.", "info");
      }
    });

    prodForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameVal = prodName.value.trim();
      var priceVal = Number(prodPrice.value);
      var descVal = prodDesc.value.trim();
      if (!nameVal || !priceVal || priceVal <= 0 || !descVal) {
        UI.showToast("يرجى إدخال اسم المنتج والسعر والوصف بشكل صحيح.", "error");
        return;
      }

      var nextProducts = DATA.PRODUCTS.slice();
      var editingId = prodEditId.value.trim();
      var payload = {
        id: editingId || ("ayse-prod-" + Date.now()),
        name: nameVal,
        category: prodCategory.value || (DATA.CATEGORIES[0] && DATA.CATEGORIES[0].id) || "apparel",
        price: priceVal,
        description: descVal,
        image: prodImgPath.value.trim() || "images/logo.png",
        featured: prodFeatured.checked,
        inStock: prodInStock.checked
      };

      if (editingId) {
        nextProducts = nextProducts.map(function (item) {
          return item.id === editingId ? payload : item;
        });
      } else {
        nextProducts.unshift(payload);
      }

      try {
        DATA.saveOverrides(DATA.SITE_CONFIG, DATA.CATEGORIES, nextProducts);
        updateStatusPill();
        renderAdminProductsList();
        resetProductForm();
        UI.showToast(editingId ? "تم تحديث المنتج بنجاح." : "تمت إضافة المنتج الجديد للمتجر.", "success");
      } catch (e) {
        UI.showToast("تعذر حفظ المنتج (جرب صورة أصغر حجماً).", "error");
      }
    });

    prodCancelBtn.addEventListener("click", resetProductForm);

    // ----------------------------------------------------------------------
    // 3. Brand Settings & Categories
    // ----------------------------------------------------------------------
    var settingsForm = document.getElementById("admin-settings-form");
    var cfgBrandName = document.getElementById("cfg-brand-name");
    var cfgOwnerName = document.getElementById("cfg-owner-name");
    var cfgOwnerEn = document.getElementById("cfg-owner-en");
    var cfgHeroBadge = document.getElementById("cfg-hero-badge");
    var cfgHeroTitle = document.getElementById("cfg-hero-title");
    var cfgHeroBrandLine = document.getElementById("cfg-hero-brand-line");
    var cfgHeroDesc = document.getElementById("cfg-hero-desc");
    var cfgLogoPath = document.getElementById("cfg-logo-path");
    var cfgLogoPreview = document.getElementById("cfg-logo-preview");
    var cfgProfilePath = document.getElementById("cfg-profile-path");
    var cfgProfilePreview = document.getElementById("cfg-profile-preview");

    function populateBrandForm() {
      var cfg = DATA.SITE_CONFIG;
      cfgBrandName.value = cfg.brandName || "";
      cfgOwnerName.value = cfg.ownerName || "";
      cfgOwnerEn.value = cfg.ownerNameEn || "";
      cfgHeroBadge.value = cfg.heroBadge || "";
      cfgHeroTitle.value = cfg.heroTitle || "";
      cfgHeroBrandLine.value = cfg.heroBrandLine || "";
      cfgHeroDesc.value = cfg.heroDescription || "";
      cfgLogoPath.value = cfg.logoPath || "images/logo.png";
      cfgLogoPreview.src = cfg.logoPath || "images/logo.png";
      cfgProfilePath.value = cfg.profileImagePath || "images/profile.jpg";
      cfgProfilePreview.src = cfg.profileImagePath || "images/profile.jpg";
    }

    bindImageUploader("cfg-logo-file", "cfg-logo-path", "cfg-logo-preview", 420);
    bindImageUploader("cfg-profile-file", "cfg-profile-path", "cfg-profile-preview", 820);

    settingsForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var nextConfig = Object.assign({}, DATA.SITE_CONFIG, {
        brandName: cfgBrandName.value.trim() || "AY SE",
        ownerName: cfgOwnerName.value.trim() || "سيف سامح حسني",
        ownerNameEn: cfgOwnerEn.value.trim(),
        heroBadge: cfgHeroBadge.value.trim(),
        heroTitle: cfgHeroTitle.value.trim() || "سيف سامح حسني",
        heroBrandLine: cfgHeroBrandLine.value.trim(),
        heroDescription: cfgHeroDesc.value.trim(),
        logoPath: cfgLogoPath.value.trim() || "images/logo.png",
        profileImagePath: cfgProfilePath.value.trim() || "images/profile.jpg"
      });

      try {
        DATA.saveOverrides(nextConfig, DATA.CATEGORIES, DATA.PRODUCTS);
        if (UI.applyDynamicBranding) UI.applyDynamicBranding();
        updateStatusPill();
        UI.showToast("تم حفظ الهوية والصور الرئيسية بنجاح.", "success");
      } catch (e) {
        UI.showToast("تعذر الحفظ (جرب صورة أصغر حجماً).", "error");
      }
    });

    // Categories CRUD
    var catForm = document.getElementById("admin-category-form");
    var catFormTitle = document.getElementById("admin-cat-form-title");
    var catEditId = document.getElementById("cat-edit-id");
    var catName = document.getElementById("cat-name");
    var catDesc = document.getElementById("cat-desc");
    var catImgPath = document.getElementById("cat-image-path");
    var catImgPreview = document.getElementById("cat-image-preview");
    var catSubmitBtn = document.getElementById("cat-submit-btn");
    var catCancelBtn = document.getElementById("cat-cancel-edit-btn");
    var catListEl = document.getElementById("admin-categories-list");
    var catCountEl = document.getElementById("admin-categories-count");

    bindImageUploader("cat-image-file", "cat-image-path", "cat-image-preview", 680);

    function resetCategoryForm() {
      catEditId.value = "";
      catForm.reset();
      catImgPath.value = "images/logo.png";
      catImgPreview.src = "images/logo.png";
      catFormTitle.textContent = "إضافة قسم جديد";
      catSubmitBtn.textContent = "إضافة القسم";
      catCancelBtn.hidden = true;
    }

    function renderAdminCategoriesList() {
      catCountEl.textContent = String(DATA.CATEGORIES.length);
      catListEl.innerHTML = DATA.CATEGORIES.map(function (c) {
        var count = DATA.getProductsByCategory(c.id).length;
        return (
          '<article class="admin-list-item">' +
            '<img src="' + UI.escapeHtml(c.image) + '" alt="' + UI.escapeHtml(c.name) + '" class="admin-list-thumb">' +
            '<div class="admin-list-meta">' +
              "<h3>" + UI.escapeHtml(c.name) + "</h3>" +
              "<p>" + count + " منتجات</p>" +
            "</div>" +
            '<div class="admin-list-actions">' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit-cat="' + UI.escapeHtml(c.id) + '">تعديل</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-delete-cat="' + UI.escapeHtml(c.id) + '">حذف</button>' +
            "</div>" +
          "</article>"
        );
      }).join("");
    }

    catForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameVal = catName.value.trim();
      var descVal = catDesc.value.trim();
      if (!nameVal || !descVal) {
        UI.showToast("يرجى إدخال اسم القسم والوصف.", "error");
        return;
      }

      var nextCats = DATA.CATEGORIES.slice();
      var editingId = catEditId.value.trim();
      var payload = {
        id: editingId || ("cat-" + Date.now()),
        name: nameVal,
        description: descVal,
        image: catImgPath.value.trim() || "images/logo.png"
      };

      if (editingId) {
        nextCats = nextCats.map(function (c) { return c.id === editingId ? payload : c; });
      } else {
        nextCats.push(payload);
      }

      DATA.saveOverrides(DATA.SITE_CONFIG, nextCats, DATA.PRODUCTS);
      updateStatusPill();
      renderAdminCategoriesList();
      syncProductCategorySelect();
      resetCategoryForm();
      UI.showToast(editingId ? "تم تحديث القسم بنجاح." : "تمت إضافة القسم الجديد.", "success");
    });

    catCancelBtn.addEventListener("click", resetCategoryForm);

    catListEl.addEventListener("click", function (event) {
      var editBtn = event.target.closest("[data-edit-cat]");
      if (editBtn) {
        var id = editBtn.getAttribute("data-edit-cat");
        var c = DATA.getCategoryById(id);
        if (!c) return;
        catEditId.value = c.id;
        catName.value = c.name;
        catDesc.value = c.description;
        catImgPath.value = c.image;
        catImgPreview.src = c.image;
        catFormTitle.textContent = "تعديل قسم: " + c.name;
        catSubmitBtn.textContent = "حفظ التعديل";
        catCancelBtn.hidden = false;
        catForm.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      var delBtn = event.target.closest("[data-delete-cat]");
      if (delBtn) {
        var delId = delBtn.getAttribute("data-delete-cat");
        if (DATA.CATEGORIES.length <= 1) {
          UI.showToast("يجب أن يحتوي المتجر على قسم واحد على الأقل.", "error");
          return;
        }
        if (DATA.getProductsByCategory(delId).length > 0) {
          UI.showToast("لا يمكن حذف قسم يحتوي على منتجات حالياً.", "error");
          return;
        }
        var nextCats = DATA.CATEGORIES.filter(function (c) { return c.id !== delId; });
        DATA.saveOverrides(DATA.SITE_CONFIG, nextCats, DATA.PRODUCTS);
        updateStatusPill();
        renderAdminCategoriesList();
        syncProductCategorySelect();
        UI.showToast("تم حذف القسم.", "info");
      }
    });

    // ----------------------------------------------------------------------
    // 4. Security & Export/Import
    // ----------------------------------------------------------------------
    var setPinForm = document.getElementById("admin-set-pin-form");
    var newPinInput = document.getElementById("admin-new-pin");
    var newPinConfirm = document.getElementById("admin-new-pin-confirm");

    setPinForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var v1 = newPinInput.value.trim();
      var v2 = newPinConfirm.value.trim();
      if (v1.length < 4) {
        UI.showToast("كلمة المرور يجب أن تكون 4 أحرف أو أرقام على الأقل.", "error");
        return;
      }
      if (v1 !== v2) {
        UI.showToast("كلمتا المرور غير متطابقتين.", "error");
        return;
      }
      localStorage.setItem(ADMIN_PASS_KEY, hashSecret(v1));
      setPinForm.reset();
      UI.showToast("تم تحديث كلمة مرور الأدمن بنجاح.", "success");
    });

    function downloadTextFile(filename, content, mimeType) {
      var blob = new Blob([content], { type: mimeType });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    document.getElementById("admin-download-js-btn").addEventListener("click", function () {
      downloadTextFile("products.js", DATA.generateProductsJsSource(), "application/javascript;charset=utf-8");
      UI.showToast("تم تنزيل ملف products.js المحدث.", "success");
    });

    document.getElementById("admin-export-json-btn").addEventListener("click", function () {
      var backup = JSON.stringify({
        siteConfig: DATA.SITE_CONFIG,
        categories: DATA.CATEGORIES,
        products: DATA.PRODUCTS
      }, null, 2);
      downloadTextFile("ayse-backup.json", backup, "application/json;charset=utf-8");
      UI.showToast("تم حفظ النسخة الاحتياطية.", "success");
    });

    document.getElementById("admin-import-json-input").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var parsed = JSON.parse(ev.target.result);
          if (!parsed.siteConfig || !Array.isArray(parsed.categories) || !Array.isArray(parsed.products)) {
            throw new Error("invalid");
          }
          DATA.saveOverrides(parsed.siteConfig, parsed.categories, parsed.products);
          if (UI.applyDynamicBranding) UI.applyDynamicBranding();
          populateContactForm();
          populateBrandForm();
          syncProductCategorySelect();
          renderAdminProductsList();
          renderAdminCategoriesList();
          updateStatusPill();
          UI.showToast("تم استرجاع النسخة الاحتياطية بنجاح.", "success");
        } catch (e) {
          UI.showToast("ملف النسخة الاحتياطية غير صالح.", "error");
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("admin-reset-all-btn").addEventListener("click", function () {
      DATA.resetOverrides();
      if (UI.applyDynamicBranding) UI.applyDynamicBranding();
      populateContactForm();
      populateBrandForm();
      syncProductCategorySelect();
      renderAdminProductsList();
      renderAdminCategoriesList();
      updateStatusPill();
      UI.showToast("تمت استعادة الإعدادات الافتراضية.", "info");
    });

    updateGateVisibility();
    populateContactForm();
    populateBrandForm();
    syncProductCategorySelect();
    renderAdminProductsList();
    renderAdminCategoriesList();
  }

  document.addEventListener("DOMContentLoaded", initAdminPage);
})(window);
