/**
 * ==========================================================================
 * AY SE — Checkout & WhatsApp Order Submission (checkout.html)
 * ==========================================================================
 */

(function (global) {
  "use strict";

  var DATA = global.AYSE_DATA;

  function initCheckoutPage() {
    var root = document.getElementById("checkout-page-root");
    if (!root) return;

    var UI = global.AYSE_UI;
    var CART = global.AYSE_CART;

    var emptyStateEl = document.getElementById("checkout-empty-state");
    var layoutEl = document.getElementById("checkout-layout");
    var itemsListEl = document.getElementById("checkout-items-list");
    var totalCountEl = document.getElementById("checkout-total-count");
    var totalAmountEl = document.getElementById("checkout-total-amount");
    var formEl = document.getElementById("checkout-form");
    var summarySection = document.getElementById("checkout-summary-section");
    var previewEl = document.getElementById("checkout-message-preview");
    var sendWaBtn = document.getElementById("checkout-send-whatsapp-btn");
    var copyBtn = document.getElementById("checkout-copy-btn");
    var clearAfterBtn = document.getElementById("checkout-clear-cart-btn");
    var waConfigWarning = document.getElementById("checkout-wa-config-warning");

    var latestOrderMessage = "";

    function renderCheckoutItems() {
      var items = CART.getCart();

      if (!items.length) {
        if (emptyStateEl) emptyStateEl.hidden = false;
        if (layoutEl) layoutEl.hidden = true;
        return;
      }

      if (emptyStateEl) emptyStateEl.hidden = true;
      if (layoutEl) layoutEl.hidden = false;

      itemsListEl.innerHTML = items.map(function (entry) {
        var p = entry.product;
        var lineTotal = p.price * entry.quantity;
        return (
          '<div class="checkout-item-row">' +
            '<div class="checkout-item-left">' +
              '<img src="' + UI.escapeHtml(p.image) + '" alt="' + UI.escapeHtml(p.name) + '">' +
              "<div>" +
                '<div class="checkout-item-name">' + UI.escapeHtml(p.name) + "</div>" +
                '<div class="checkout-item-meta">الكمية: ' + entry.quantity + " × " + DATA.formatPrice(p.price) + "</div>" +
              "</div>" +
            "</div>" +
            '<div class="checkout-item-total">' + DATA.formatPrice(lineTotal) + "</div>" +
          "</div>"
        );
      }).join("");

      if (totalCountEl) {
        totalCountEl.textContent = CART.getCartCount() + " قطعة";
      }
      if (totalAmountEl) {
        totalAmountEl.textContent = DATA.formatPrice(CART.getCartSubtotal());
      }
    }

    function buildCheckoutMessage(customer, items) {
      var grandTotal = items.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);

      var lines = [
        "طلب شراء جديد — متجر " + DATA.SITE_CONFIG.brandName,
        "===============================",
        "بيانات العميل:",
        "• الاسم الكامل: " + customer.name,
        "• رقم الهاتف: " + customer.phone,
        "• عنوان التوصيل: " + customer.address,
        "• ملاحظات الطلب: " + (customer.notes || "لا توجد ملاحظات"),
        "",
        "تفاصيل المنتجات:"
      ];

      items.forEach(function (item, idx) {
        var lineTotal = item.product.price * item.quantity;
        lines.push(
          (idx + 1) + ") " + item.product.name +
          " | الكمية: " + item.quantity +
          " | سعر القطعة: " + DATA.formatPrice(item.product.price) +
          " | الإجمالي: " + DATA.formatPrice(lineTotal)
        );
      });

      lines.push("");
      lines.push("المبلغ الإجمالي المطلوب: " + DATA.formatPrice(grandTotal));
      lines.push("===============================");
      lines.push("تم إنشاء الطلب من عربة التسوق على موقع AY SE.");

      return lines.join("\n");
    }

    formEl.addEventListener("submit", function (event) {
      event.preventDefault();

      var items = CART.getCart();
      if (!items.length) {
        renderCheckoutItems();
        UI.showToast("عربة التسوق فارغة حالياً.", "error");
        return;
      }

      var validation = UI.validateCustomerFields({
        name: "checkout-name",
        phone: "checkout-phone",
        address: "checkout-address",
        notes: "checkout-notes"
      });

      if (!validation.isValid) {
        UI.showToast("يرجى إكمال بيانات التوصيل المطلوبة بشكل صحيح.", "error");
        return;
      }

      latestOrderMessage = buildCheckoutMessage(validation.values, items);
      previewEl.textContent = latestOrderMessage;
      summarySection.hidden = false;

      if (waConfigWarning) {
        waConfigWarning.hidden = UI.isWhatsAppConfigured();
      }

      summarySection.scrollIntoView({ behavior: "smooth", block: "nearest" });
      UI.showToast("تم تجهيز رسالة الطلب، اضغط إرسال عبر واتساب لإتمام التأكيد.", "success");
    });

    if (sendWaBtn) {
      sendWaBtn.addEventListener("click", function () {
        if (!latestOrderMessage) return;

        if (!UI.isWhatsAppConfigured()) {
          if (waConfigWarning) waConfigWarning.hidden = false;
          UI.showToast("يرجى إضافة رقم الواتساب في js/products.js لتفعيل الإرسال المباشر.", "error");
          return;
        }

        var url = UI.buildWhatsAppUrl(latestOrderMessage);
        window.open(url, "_blank", "noopener,noreferrer");
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (!latestOrderMessage) return;
        UI.copyTextToClipboard(latestOrderMessage).then(function (ok) {
          if (ok) {
            UI.showToast("تم نسخ نص الطلب بنجاح.", "success");
          } else {
            UI.showToast("تعذر النسخ التلقائي، يرجى نسخ النص يدوياً.", "error");
          }
        });
      });
    }

    if (clearAfterBtn) {
      clearAfterBtn.addEventListener("click", function () {
        CART.clearCart();
        renderCheckoutItems();
        UI.showToast("تم تفريغ عربة التسوق بنجاح.", "info");
      });
    }

    renderCheckoutItems();
  }

  document.addEventListener("DOMContentLoaded", initCheckoutPage);
})(window);
