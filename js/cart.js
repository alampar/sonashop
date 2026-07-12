/* ── Shop configuration — update these before going live ── */
const WHATSAPP_NUMBER         = "919910368924";
const UPI_ID                  = "parvezalampv2@okicici";
const SHOP_NAME               = "Sona Stationery & Gifts Corner";
const DELIVERY_CHARGE         = 20;  // ₹ charged when order is below threshold
const FREE_DELIVERY_THRESHOLD = 199; // free delivery at or above this amount
const MINIMUM_ORDER           = 0;   // set to e.g. 99 to enforce a minimum; 0 = disabled

// Slot end hour (24h) — if current hour ≥ cutoffHour the slot is for Tomorrow
const DELIVERY_SLOTS = [
    { label: "11AM – 1PM", icon: "&#128346;", cutoffHour: 13 },
    { label: "2PM – 3PM",  icon: "&#128337;", cutoffHour: 15 },
    { label: "8PM – 9PM",  icon: "&#128343;", cutoffHour: 21 },
];

let cart = []; // [{ product, qty }]

/* ── Cached DOM references ── */
const cartCountEl        = document.getElementById("cart-count");
const cartTotalEl        = document.getElementById("cart-total");
const cartItemsEl        = document.getElementById("cart-items");
const cartDeliveryNoteEl = document.getElementById("cart-delivery-note");
const minOrderNoticeEl   = document.getElementById("min-order-notice");
const checkoutBtnEl      = document.getElementById("checkout-btn");

/* ── Toast ── */
function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2500);
}

/* ── Cart persistence ── */
function saveCart() {
    localStorage.setItem("sona_cart",
        JSON.stringify(cart.map(item => ({ name: item.product.Name, qty: item.qty }))));
}

function restoreCart() {
    try {
        const saved = JSON.parse(localStorage.getItem("sona_cart") || "[]");
        saved.forEach(({ name, qty }) => {
            const product = allProducts.find(p => p.Name === name);
            if (!product) return;
            const stockLimit = product._stockLimit != null ? product._stockLimit : getStock(product);
            if (stockLimit === 0) return;
            cart.push({ product, qty: Math.min(qty, stockLimit === Infinity ? qty : stockLimit) });
        });
        if (cart.length) {
            renderCart();
            cart.forEach(item => {
                if (typeof renderCardQty === "function") renderCardQty(item.product._idx);
            });
        }
    } catch (e) {
        localStorage.removeItem("sona_cart");
    }
}

/* ── Stock helper ── */
// Returns Infinity when the Stock column is absent, so no restriction applies.
function getStock(product) {
    const s = parseInt(product.Stock);
    return isNaN(s) ? Infinity : s;
}

/* ── Delivery charge helper ── */
// Accepts a pre-computed subtotal to avoid a redundant cartTotal() call
function getDeliveryCharge(subtotal = cartTotal()) {
    return subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_CHARGE : 0;
}

/* ── Cart state ── */

function addToCart(product, showDrawer = true) {
    if (!product) { console.error("addToCart: product is undefined — check allProducts and data-idx"); return; }
    const stockLimit = product._stockLimit != null ? product._stockLimit : getStock(product);
    const existing = cart.find(item => item.product.Name === product.Name);
    if (existing) {
        if (existing.qty >= stockLimit) return;
        existing.qty++;
    } else {
        if (stockLimit === 0) return;
        cart.push({ product, qty: 1 });
    }
    saveCart();
    renderCart();
    if (typeof renderCardQty === "function") renderCardQty(product._idx);
    showToast(`\u2713 ${product.Name} added to cart`);
    if (showDrawer) openCart();
}

function removeFromCart(idx) {
    const productIdx = cart[idx] ? cart[idx].product._idx : -1;
    cart.splice(idx, 1);
    saveCart();
    renderCart();
    if (productIdx !== -1 && typeof renderCardQty === "function") renderCardQty(productIdx);
}

function updateQty(idx, delta) {
    const item = cart[idx];
    if (delta > 0 && item.qty >= (item.product._stockLimit != null ? item.product._stockLimit : getStock(item.product))) return;
    const productIdx = item.product._idx;
    item.qty += delta;
    if (item.qty <= 0) cart.splice(idx, 1);
    saveCart();
    renderCart();
    if (typeof renderCardQty === "function") renderCardQty(productIdx);
}

function cartTotal() {
    return cart.reduce((sum, item) => sum + (item.product._price ?? (parseFloat(item.product.Price) || 0)) * item.qty, 0);
}

/* ── Render ── */

function renderCartCount() {
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    cartCountEl.textContent = count;
    cartCountEl.hidden = count === 0;
}

function renderCart() {
    renderCartCount();
    if (cart.length === 0) {
        cartItemsEl.innerHTML = `<p class="cart-empty">Your cart is empty.</p>`;
        cartTotalEl.textContent = "0";
        cartDeliveryNoteEl.textContent = "";
        return;
    }
    cartItemsEl.innerHTML = cart.map((item, idx) => {
        const stockLimit = item.product._stockLimit ?? getStock(item.product);
        const atMax = stockLimit !== Infinity && item.qty >= stockLimit;
        return `
        <div class="cart-item">
            <img src="${item.product._imgURL || convertDriveURL(item.product.ImageURL)}" alt="${item.product.Name}">
            <div class="cart-item-info">
                <p class="cart-item-name">${item.product.Name}</p>
                <div class="qty-controls">
                    <button class="qty-btn" data-idx="${idx}" data-delta="-1">&#8722;</button>
                    <span class="qty-value">${item.qty}</span>
                    <button class="qty-btn" data-idx="${idx}" data-delta="1"${atMax ? " disabled" : ""}>+</button>
                </div>
                ${atMax ? `<p class="stock-warn">Max stock reached</p>` : ""}
                <p class="cart-item-price">&#8377;${((item.product._price ?? parseFloat(item.product.Price)) * item.qty).toFixed(2)}</p>
            </div>
            <button class="remove-btn" data-idx="${idx}" aria-label="Remove">&#10005;</button>
        </div>`;
    }).join("");
    const subtotal  = cartTotal();
    cartTotalEl.textContent = subtotal.toFixed(2);
    const remaining = FREE_DELIVERY_THRESHOLD - subtotal;
    if (remaining > 0) {
        cartDeliveryNoteEl.textContent = `\u20b9${remaining.toFixed(0)} more for free delivery`;
        cartDeliveryNoteEl.className = "cart-delivery-note";
    } else {
        cartDeliveryNoteEl.textContent = "\u2713 Free delivery!";
        cartDeliveryNoteEl.className = "cart-delivery-note free";
    }
    if (MINIMUM_ORDER > 0 && subtotal < MINIMUM_ORDER) {
        minOrderNoticeEl.textContent = `Minimum order \u20b9${MINIMUM_ORDER}. Add \u20b9${(MINIMUM_ORDER - subtotal).toFixed(0)} more.`;
        minOrderNoticeEl.hidden = false;
        checkoutBtnEl.disabled = true;
    } else {
        minOrderNoticeEl.hidden = true;
        checkoutBtnEl.disabled = false;
    }
}

function renderCheckoutSummary() {
    const subtotal = cartTotal();
    const delivery = getDeliveryCharge(subtotal);
    const total    = subtotal + delivery;
    const deliveryRow = delivery > 0
        ? `<div class="summary-row delivery-charge-row">
               <span>&#128666; Delivery Charge</span>
               <span>&#8377;${delivery.toFixed(2)}</span>
           </div>`
        : `<div class="summary-row free-delivery-row">
               <span>&#128666; Delivery</span>
               <span class="free-tag">FREE</span>
           </div>`;
    document.getElementById("checkout-summary").innerHTML =
        cart.map(item => `
            <div class="summary-row">
                <span>${item.product.Name} &times; ${item.qty}</span>
                <span>&#8377;${((item.product._price ?? (parseFloat(item.product.Price) || 0)) * item.qty).toFixed(2)}</span>
            </div>
        `).join("") + `
        <div class="summary-row subtotal-row">
            <span>Subtotal</span>
            <span>&#8377;${subtotal.toFixed(2)}</span>
        </div>` +
        deliveryRow + `
        <div class="summary-row summary-total">
            <span>Total Payable</span>
            <span>&#8377;${total.toFixed(2)}</span>
        </div>`;
}

/* ── Phase 4: WhatsApp & UPI helpers ── */

function buildWhatsAppURL(name, phone, address, paymentMethod, total, delivery, slot) {
    const lines = cart.map(item => {
        const id = item.product.ProductID ? `[${item.product.ProductID}] ` : "";
        return `  \u2022 ${id}${item.product.Name} \u00d7 ${item.qty} \u2014 \u20b9${((item.product._price ?? (parseFloat(item.product.Price) || 0)) * item.qty).toFixed(2)}`;
    }).join("\n");
    const paymentLine  = paymentMethod === "upi"
        ? "\ud83d\udcb3 Payment: UPI / GPay"
        : "\ud83d\udcb5 Payment: Cash on Delivery";
    const deliveryLine = delivery > 0
        ? `\n\ud83d\ude9a Delivery Charge: \u20b9${delivery.toFixed(2)}`
        : "\n\ud83d\ude9a Delivery: FREE";
    const message =
`\ud83d\uded2 New Order \u2014 ${SHOP_NAME}

\ud83d\udc64 Name: ${name}
\ud83d\udcde Phone: ${phone}
\ud83d\udccd Address: ${address}

\ud83d\udce6 Items:
${lines}
${deliveryLine}
\ud83d\udcb0 Total: \u20b9${total.toFixed(2)}
${paymentLine}
\u23f0 Delivery Slot: ${slot}

Please confirm my order. Thank you!`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

function buildUPIURL(amount, customerName) {
    const params = new URLSearchParams({
        pa: UPI_ID,
        pn: SHOP_NAME,
        am: amount.toFixed(2),
        cu: "INR",
        tn: `Order from ${customerName}`
    });
    return `upi://pay?${params.toString()}`;
}

/* ── Stock update ── */

function updateStockInSheet(orderItems) {
    if (!orderItems.length) return;
    const updates = orderItems.map(item => ({ name: item.product.Name, qty: item.qty }));
    const url = `${API_URL}?action=updateStock&updates=${encodeURIComponent(JSON.stringify(updates))}`;
    fetch(url)
        .then(r => r.json())
        .then(res => {
            if (!res.success) console.warn("Stock update issue:", res.error);
            else {
                // Reflect deducted stock in memory so cards update immediately
                orderItems.forEach(item => {
                    const p = productMap.get(item.product.Name) || allProducts.find(q => q.Name === item.product.Name);
                    if (p && p.Stock !== undefined) {
                        p.Stock       = Math.max(0, (parseInt(p.Stock) || 0) - item.qty);
                        p._stock      = p.Stock;
                        p._stockLimit = p.Stock; // keep all computed fields in sync
                    }
                });
                applyFilters(); // re-render cards with updated stock
            }
        })
        .catch(err => console.warn("Stock update failed:", err));
}

/* ── Drawer / modal open-close ── */

// Opens a URL in a new tab without triggering pop-up blockers
function openURL(url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function renderSlots() {
    const currentHour = new Date().getHours();
    document.getElementById("slot-options").innerHTML = DELIVERY_SLOTS.map((slot, i) => {
        const tomorrow = currentHour >= slot.cutoffHour;
        const dayLabel = tomorrow ? "Tomorrow" : "Today";
        const value    = `${dayLabel}, ${slot.label}`;
        return `
            <label class="payment-opt">
                <input type="radio" name="slot" value="${value}">
                <span>${slot.icon}
                    <small class="slot-day ${tomorrow ? "slot-tomorrow" : "slot-today"}">${dayLabel}</small>
                    <br>${slot.label}
                </span>
            </label>`;
    }).join("");
}

function openCart() {
    document.getElementById("cart-drawer").classList.add("open");
    document.getElementById("cart-overlay").classList.add("show");
}

function closeCart() {
    document.getElementById("cart-drawer").classList.remove("open");
    document.getElementById("cart-overlay").classList.remove("show");
}

function openCheckout() {
    if (cart.length === 0) return;
    closeCart();
    renderCheckoutSummary();
    renderSlots();
    document.getElementById("checkout-form").hidden = false;
    document.getElementById("order-success").hidden = true;
    document.getElementById("checkout-modal").classList.add("open");
    document.getElementById("checkout-overlay").classList.add("show");
    // Scroll to top so summary is always visible on mobile
    requestAnimationFrame(() => {
        document.getElementById("checkout-modal").scrollTop = 0;
    });
}

function closeCheckout() {
    document.getElementById("checkout-modal").classList.remove("open");
    document.getElementById("checkout-overlay").classList.remove("show");
}

/* ── Event listeners ── */

// Cart drawer controls
document.getElementById("cart-btn").addEventListener("click", openCart);
document.getElementById("cart-close").addEventListener("click", closeCart);
document.getElementById("cart-overlay").addEventListener("click", closeCart);
document.getElementById("checkout-btn").addEventListener("click", openCheckout);

// Cart item qty / remove (event delegation)
document.getElementById("cart-items").addEventListener("click", e => {
    const qtyBtn = e.target.closest(".qty-btn");
    const removeBtn = e.target.closest(".remove-btn");
    if (qtyBtn) updateQty(parseInt(qtyBtn.dataset.idx), parseInt(qtyBtn.dataset.delta));
    if (removeBtn) removeFromCart(parseInt(removeBtn.dataset.idx));
});

// Checkout modal controls
document.getElementById("checkout-overlay").addEventListener("click", closeCheckout);
document.getElementById("checkout-back").addEventListener("click", () => {
    closeCheckout();
    openCart();
});
document.getElementById("continue-shopping").addEventListener("click", closeCheckout);

// Auto-open WhatsApp when customer confirms UPI payment
document.getElementById("paid-btn").addEventListener("click", () => {
    const waURL = document.getElementById("paid-btn").dataset.wa;
    openURL(waURL); // open WhatsApp automatically
    document.getElementById("paid-btn").hidden      = true;
    document.getElementById("success-icon").innerHTML    = "&#9989;";
    document.getElementById("success-title").textContent = "Order Confirmed!";
    document.getElementById("success-msg").textContent   = "Your order has been sent to WhatsApp. We\u2019ll confirm your delivery slot and details shortly.";
});

// Checkout form submit
document.getElementById("checkout-form").addEventListener("submit", e => {
    e.preventDefault();

    // Custom slot validation
    const slotChecked = document.querySelector('input[name="slot"]:checked');
    if (!slotChecked) {
        showToast("\u26a0\ufe0f Please select a delivery slot");
        document.getElementById("slot-options").scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }
    const name          = document.getElementById("cust-name").value.trim();
    const phone         = document.getElementById("cust-phone").value.trim();
    const address       = document.getElementById("cust-address").value.trim();
    const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
    const slot          = slotChecked.value;
    const subtotal      = cartTotal();
    const delivery      = getDeliveryCharge(subtotal); // pass subtotal — avoids second cartTotal() call
    const finalTotal    = subtotal + delivery;
    const isCOD         = paymentMethod === "cod";
    const whatsappURL   = buildWhatsAppURL(name, phone, address, paymentMethod, finalTotal, delivery, slot);

    // Snapshot cart before clearing
    const orderSnapshot = cart.map(item => ({ product: item.product, qty: item.qty }));
    cart = [];
    localStorage.removeItem("sona_cart");
    renderCart();
    updateStockInSheet(orderSnapshot);

    // Switch to success view
    document.getElementById("checkout-form").hidden = true;
    document.getElementById("order-success").hidden = false;

    if (isCOD) {
        openURL(whatsappURL); // WhatsApp opens immediately for COD
        document.getElementById("success-icon").innerHTML    = "&#9989;";
        document.getElementById("success-title").textContent = "Order Confirmed!";
        document.getElementById("success-msg").textContent   = "Your order has been sent to WhatsApp. We\u2019ll confirm your delivery slot and details shortly.";
        document.getElementById("paid-btn").hidden      = true;
        document.getElementById("whatsapp-link").hidden = true; // already auto-opened
    } else {
        openURL(buildUPIURL(finalTotal, name)); // UPI payment opens immediately
        document.getElementById("success-icon").innerHTML    = "&#128179;";
        document.getElementById("success-title").textContent = "Complete Your Payment";
        document.getElementById("success-msg").textContent   = "Complete the UPI payment, then tap the button below to confirm your order.";
        document.getElementById("whatsapp-link").href   = whatsappURL;
        document.getElementById("whatsapp-link").hidden = true;
        document.getElementById("paid-btn").hidden      = false; // shown first
        document.getElementById("paid-btn").dataset.wa  = whatsappURL; // store for auto-open
    }
});

// Add-to-cart delegation on product grid (initial Add to Cart tap — no drawer)
document.getElementById("products").addEventListener("click", e => {
    const btn = e.target.closest(".add-to-cart-btn");
    if (!btn) return;
    addToCart(allProducts[parseInt(btn.dataset.idx)], false);
});

// Set WhatsApp float button link
const _waFloat = document.getElementById("wa-float");
if (_waFloat) _waFloat.href = `https://wa.me/${WHATSAPP_NUMBER}`;

// Initialise cart display
renderCart();
