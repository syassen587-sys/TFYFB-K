/**
 * ==========================================================================
 * AY SE — Product Reservation System (reservation.html)
 * ==========================================================================
 */

(function (global) {
  "use strict";

  var DATA = global.AYSE_DATA;

  function initReservationPage() {
    var root = document.getElementById("reservation-page-root");
    if (!root) return;

    var UI = global.AYSE_UI;
    var productsContainer = document.getElementById("reservation-products-grid");
    var selectedCountEl = document.getElementById("res-selected-count");
    var totalPriceEl = document.getElementById("res-total-price");
    var selectionErrorEl = document.getElementById("res-selection-error");
    var formEl = document.getElementById("reservation-form");
    var summarySection = document.getElementById("reservation-summary-section");
    var messagePreviewEl = document.getElementById("res-message-preview");
    var sendWaBtn = document.getElementById("res-send-whatsapp-btn");
    var copyBtn = document.getElementById("res-copy-btn");
    var waConfigWarning = document.getElementById("res-wa-config-warning");

    // خريطة المنتجات المختارة: { productId: quantity }
    var selectedMap = {};

    // تحديد المنتج المرسل في الرابط إن وجد (?product=...)
    var params = new URLSearchParams(window.location.search);
    var preselectedId = params.get("product");
    if (preselectedId && DATA.getProductById(preselectedId)) {
      selectedMap[preselectedId] = 1;
    }

    var latestGeneratedMessage = "";

    function getSelectedItems() {
      return Object.keys(selectedMap)
        .filter(function (id) {
          return selectedMap[id] > 0 && DATA.getProductById(id);
        })
        .map(function (id) {
          return {
            product: DATA.getProductById(id),
            quantity: selectedMap[id]
          };
        });
    }

    function updateSummaryTotals() {
      var items = getSelectedItems();
      var totalUnits = items.reduce(function (sum, item) {
        return sum + item.quantity;
      }, 0);
      var totalAmount = items.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);

      if (selectedCountEl) {
        selectedCountEl.textContent = items.length + " منتج (" + totalUnits + " قطعة)";
      }
      if (totalPriceEl) {
        totalPriceEl.textContent = DATA.formatPrice(totalAmount);
      }
      if (selectionErrorEl && items.length > 0) {
        selectionErrorEl.hidden = true;
      }
    }

    function renderSelectableProducts() {
      productsContainer.innerHTML = DATA.PRODUCTS.map(function (product) {
        var qty = selectedMap[product.id] || 0;
        var isSelected = qty > 0;
        return (
          '<article class="res-product-card' + (isSelected ? " is-selected" : "") + '" data-res-card="' + UI.escapeHtml(product.id) + '">' +
            '<div class="res-product-top">' +
              '<img class="res-product-img" src="' + UI.escapeHtml(product.image) + '" alt="' + UI.escapeHtml(product.name) + '" decoding="async">' +
              '<div class="res-product-meta">' +
                "<h3>" + UI.escapeHtml(product.name) + "</h3>" +
                '<div class="res-product-price">' + DATA.formatPrice(product.price) + "</div>" +
              "</div>" +
            "</div>" +
            '<div class="res-product-bottom">' +
              '<label class="res-toggle-label">' +
                '<input type="checkbox" class="res-checkbox" data-res-toggle="' + UI.escapeHtml(product.id) + '"' + (isSelected ? " checked" : "") + ">" +
                "<span>" + (isSelected ? "مختار للحجز" : "اختر للحجز") + "</span>" +
              "</label>" +
              '<div class="qty-control" role="group" aria-label="كمية الحجز">' +
                '<button type="button" class="qty-btn" data-res-dec="' + UI.escapeHtml(product.id) + '"' + (!isSelected ? " disabled" : "") + ' aria-label="تقليل الكمية">−</button>' +
                '<span class="qty-value">' + (isSelected ? qty : 0) + "</span>" +
                '<button type="button" class="qty-btn" data-res-inc="' + UI.escapeHtml(product.id) + '" aria-label="زيادة الكمية">+</button>' +
              "</div>" +
            "</div>" +
          "</article>"
        );
      }).join("");

      updateSummaryTotals();
    }

    productsContainer.addEventListener("change", function (event) {
      var checkbox = event.target.closest("[data-res-toggle]");
      if (!checkbox) return;
      var productId = checkbox.getAttribute("data-res-toggle");

      if (checkbox.checked) {
        selectedMap[productId] = selectedMap[productId] || 1;
      } else {
        delete selectedMap[productId];
      }
      renderSelectableProducts();
    });

    productsContainer.addEventListener("click", function (event) {
      var incBtn = event.target.closest("[data-res-inc]");
      if (incBtn) {
        var idInc = incBtn.getAttribute("data-res-inc");
        selectedMap[idInc] = Math.min(99, (selectedMap[idInc] || 0) + 1);
        renderSelectableProducts();
        return;
      }

      var decBtn = event.target.closest("[data-res-dec]");
      if (decBtn) {
        var idDec = decBtn.getAttribute("data-res-dec");
        var currentQty = selectedMap[idDec] || 0;
        if (currentQty <= 1) {
          delete selectedMap[idDec];
        } else {
          selectedMap[idDec] = currentQty - 1;
        }
        renderSelectableProducts();
      }
    });

    function buildReservationMessage(customer, items) {
      var total = items.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);

      var lines = [
        "طلب حجز منتجات جديد — متجر " + DATA.SITE_CONFIG.brandName,
        "===============================",
        "بيانات العميل:",
        "• الاسم الكامل: " + customer.name,
        "• رقم الهاتف: " + customer.phone,
        "• العنوان: " + customer.address,
        "• ملاحظات: " + (customer.notes || "لا توجد ملاحظات إضافية"),
        "",
        "المنتجات المحجوزة:"
      ];

      items.forEach(function (item, index) {
        var lineSubtotal = item.product.price * item.quantity;
        lines.push(
          (index + 1) + ") " + item.product.name +
          " × " + item.quantity +
          " (سعر القطعة: " + DATA.formatPrice(item.product.price) +
          " | الإجمالي: " + DATA.formatPrice(lineSubtotal) + ")"
        );
      });

      lines.push("");
      lines.push("إجمالي قيمة الحجز: " + DATA.formatPrice(total));
      lines.push("===============================");
      lines.push("تم تجهيز هذا الحجز عبر الموقع الرسمي لـ AY SE.");

      return lines.join("\n");
    }

    formEl.addEventListener("submit", function (event) {
      event.preventDefault();

      var selectedItems = getSelectedItems();
      if (!selectedItems.length) {
        if (selectionErrorEl) selectionErrorEl.hidden = false;
        UI.showToast("يرجى اختيار منتج واحد على الأقل لإتمام الحجز.", "error");
        productsContainer.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      var validation = UI.validateCustomerFields({
        name: "res-name",
        phone: "res-phone",
        address: "res-address",
        notes: "res-notes"
      });

      if (!validation.isValid) {
        UI.showToast("يرجى مراجعة بيانات الحجز المطلوبة.", "error");
        return;
      }

      latestGeneratedMessage = buildReservationMessage(validation.values, selectedItems);
      messagePreviewEl.textContent = latestGeneratedMessage;
      summarySection.hidden = false;

      if (waConfigWarning) {
        waConfigWarning.hidden = UI.isWhatsAppConfigured();
      }

      summarySection.scrollIntoView({ behavior: "smooth", block: "nearest" });
      UI.showToast("تم تجهيز ملخص الحجز، يمكنك إرساله الآن عبر واتساب.", "success");
    });

    if (sendWaBtn) {
      sendWaBtn.addEventListener("click", function () {
        if (!latestGeneratedMessage) return;

        if (!UI.isWhatsAppConfigured()) {
          if (waConfigWarning) waConfigWarning.hidden = false;
          UI.showToast("لم يتم تعيين رقم الواتساب بعد في js/products.js. يمكنك نسخ تفاصيل الحجز الآن.", "error");
          return;
        }

        var url = UI.buildWhatsAppUrl(latestGeneratedMessage);
        window.open(url, "_blank", "noopener,noreferrer");
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (!latestGeneratedMessage) return;
        UI.copyTextToClipboard(latestGeneratedMessage).then(function (copied) {
          if (copied) {
            UI.showToast("تم نسخ تفاصيل الحجز بنجاح.", "success");
          } else {
            UI.showToast("تعذر النسخ التلقائي، يمكنك تحديد النص ونسخه يدوياً.", "error");
          }
        });
      });
    }

    renderSelectableProducts();
  }

  document.addEventListener("DOMContentLoaded", initReservationPage);
})(window);
