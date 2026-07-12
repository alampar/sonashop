/* ── Shop configuration — update these before going live ── */
const WHATSAPP_NUMBER = "919910368924"; // WhatsApp number with country code, no + or spaces
const UPI_ID          = "parvezalampv2@okicici"; // Your UPI ID
const SHOP_NAME       = "Sona Stationery & Gifts";

let cart = []; // [{ product, qty }]

/* ── Cached DOM references ── */
const cartCountEl = document.getElementById("cart-count");
const cartTotalEl = document.getElementById("cart-total");
const cartItemsEl = document.getElementById("cart-items");

/* ── Stock helper ── */
// Returns Infinity when the Stock column is absent, so no restriction applies.
function getStock(product) {
    const s = parseInt(product.Stock);
    return isNaN(s) ? Infinity : s;
}

/* ── Cart state ── */

function addToCart(product) {
    const stock = getStock(product);
    const existing = cart.find(item => item.product.Name === product.Name);
    if (existing) {
        if (existing.qty >= stock) return; // already at stock limit
        existing.qty++;
    } else {
        if (stock === 0) return; // out of stock
        cart.push({ product, qty: 1 });
    }
    renderCart();
    openCart();
}

function removeFromCart(idx) {
    cart.splice(idx, 1);
    renderCart();
}

function updateQty(idx, delta) {
    if (delta > 0 && cart[idx].qty >= getStock(cart[idx].product)) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    renderCart();
}

function cartTotal() {
    return cart.reduce((sum, item) => sum + (parseFloat(item.product.Price) || 0) * item.qty, 0);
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
        return;
    }
    cartItemsEl.innerHTML = cart.map((item, idx) => {
        const stock = getStock(item.product);
        const atMax = stock !== Infinity && item.qty >= stock;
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
                <p class="cart-item-price">&#8377;${(parseFloat(item.product.Price) * item.qty).toFixed(2)}</p>
            </div>
            <button class="remove-btn" data-idx="${idx}" aria-label="Remove">&#10005;</button>
        </div>`;
    }).join("");
    cartTotalEl.textContent = cartTotal().toFixed(2);
}

function renderCheckoutSummary() {
    document.getElementById("checkout-summary").innerHTML =
        cart.map(item => `
            <div class="summary-row">
                <span>${item.product.Name} &times; ${item.qty}</span>
                <span>&#8377;${(parseFloat(item.product.Price) * item.qty).toFixed(2)}</span>
            </div>
        `).join("") + `
        <div class="summary-row summary-total">
            <span>Total</span>
            <span>&#8377;${cartTotal().toFixed(2)}</span>
        </div>`;
}

/* ── Phase 4: WhatsApp & UPI helpers ── */

function buildWhatsAppURL(name, phone, address, paymentMethod, total) {
    const lines = cart.map(item =>
        `  \u2022 ${item.product.Name} \u00d7 ${item.qty} \u2014 \u20b9${(parseFloat(item.product.Price) * item.qty).toFixed(2)}`
    ).join("\n");
    const paymentLine = paymentMethod === "upi"
        ? "\ud83d\udcb3 Payment: UPI / GPay"
        : "\ud83d\udcb5 Payment: Cash on Delivery";
    const message =
`\ud83d\uded2 New Order \u2014 ${SHOP_NAME}

\ud83d\udc64 Name: ${name}
\ud83d\udcde Phone: ${phone}
\ud83d\udccd Address: ${address}

\ud83d\udce6 Items:
${lines}

\ud83d\udcb0 Total: \u20b9${total.toFixed(2)}
${paymentLine}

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
                    const p = allProducts.find(p => p.Name === item.product.Name);
                    if (p && p.Stock !== undefined) {
                        p.Stock = Math.max(0, (parseInt(p.Stock) || 0) - item.qty);
                        p._stock = p.Stock; // keep pre-computed field in sync
                    }
                });
                applyFilters(); // re-render cards with updated stock
            }
        })
        .catch(err => console.warn("Stock update failed:", err));
}

/* ── Drawer / modal open-close ── */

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
    const hour = new Date().getHours();
    document.getElementById("hours-notice").hidden = !(hour >= 21 || hour < 9);
    document.getElementById("checkout-form").hidden = false;
    document.getElementById("order-success").hidden = true;
    document.getElementById("checkout-modal").classList.add("open");
    document.getElementById("checkout-overlay").classList.add("show");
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

// Checkout form submit
document.getElementById("checkout-form").addEventListener("submit", e => {
    e.preventDefault();
    const name          = document.getElementById("cust-name").value.trim();
    const phone         = document.getElementById("cust-phone").value.trim();
    const address       = document.getElementById("cust-address").value.trim();
    const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
    const total         = cartTotal();
    const isCOD         = paymentMethod === "cod";

    // Build URLs while cart still has items
    document.getElementById("whatsapp-link").href = buildWhatsAppURL(name, phone, address, paymentMethod, total);

    const upiLink = document.getElementById("upi-link");
    const codNote = document.getElementById("cod-note");
    const successMsg = document.getElementById("success-msg");

    if (isCOD) {
        upiLink.hidden = true;
        codNote.hidden = false;
        successMsg.textContent = "Send your order on WhatsApp. Pay cash on delivery.";
    } else {
        upiLink.hidden = false;
        upiLink.innerHTML = `&#128179; Pay &#8377;${total.toFixed(2)} via UPI / GPay`;
        upiLink.href = buildUPIURL(total, name);
        codNote.hidden = true;
        successMsg.textContent = "Send your order on WhatsApp and complete the payment below.";
    }

    // Snapshot cart before clearing, then update sheet stock
    const orderSnapshot = cart.map(item => ({ product: item.product, qty: item.qty }));

    cart = [];
    renderCart();
    updateStockInSheet(orderSnapshot);
    document.getElementById("checkout-form").hidden = true;
    document.getElementById("order-success").hidden = false;
});

// Add-to-cart delegation on product grid
document.getElementById("products").addEventListener("click", e => {
    const btn = e.target.closest(".add-to-cart-btn");
    if (!btn) return;
    addToCart(allProducts[parseInt(btn.dataset.idx)]);
});

// Initialise cart display
renderCart();
