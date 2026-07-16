/* ── Admin configuration ── */
const ADMIN_PIN = "1234"; // Change this before going live

let adminUnlocked = false;

/* ── Render ── */

function renderAdminPanel() {
    const all        = allProducts;
    const active     = all.filter(p => p._status === "active");
    const outOfStock = active.filter(p => !isNaN(p._stock) && p._stock === 0);
    const lowStock   = active.filter(p => !isNaN(p._stock) && p._stock > 0 && p._stock <= 5);
    const hidden     = all.filter(p => p._status === "none");

    document.getElementById("admin-stats").innerHTML = `
        <div class="stat-card">
            <span class="stat-num">${all.length}</span>
            <span class="stat-label">Total</span>
        </div>
        <div class="stat-card stat-green">
            <span class="stat-num">${active.length}</span>
            <span class="stat-label">Active</span>
        </div>
        <div class="stat-card stat-orange">
            <span class="stat-num">${lowStock.length}</span>
            <span class="stat-label">Low Stock</span>
        </div>
        <div class="stat-card stat-red">
            <span class="stat-num">${outOfStock.length}</span>
            <span class="stat-label">Out of Stock</span>
        </div>
        <div class="stat-card stat-gray">
            <span class="stat-num">${hidden.length}</span>
            <span class="stat-label">Hidden</span>
        </div>
    `;

    document.getElementById("admin-table-body").innerHTML = all.map(p => {
        const stockVal  = isNaN(p._stock) ? "\u2014" : p._stock;
        const statusCls = p._status === "active"   ? "badge-green"
                        : p._status === "inactive" ? "badge-red" : "badge-gray";
        const statusTxt = p._status === "active"   ? "Active"
                        : p._status === "inactive" ? "Inactive" : "Hidden";
        const stockCls  = !isNaN(p._stock) && p._stock === 0 ? "stock-zero"
                        : !isNaN(p._stock) && p._stock <= 5  ? "stock-low" : "";
        return `<tr>
            <td>${p.ProductID || "\u2014"}</td>
            <td><strong>${p.Name}</strong></td>
            <td>${p.Category || "\u2014"}</td>
            <td>&#8377;${p.Price}</td>
            <td class="${stockCls}">${stockVal}</td>
            <td><span class="badge ${statusCls}">${statusTxt}</span></td>
        </tr>`;
    }).join("");
}

/* ── Open / close ── */

function renderSlotControls() {
    const disabled = JSON.parse(localStorage.getItem("sona_disabled_slots") || "[]");
    document.getElementById("admin-slot-controls").innerHTML = DELIVERY_SLOTS.map((slot, i) =>
        `<div class="admin-toggle-row">
            <div class="admin-toggle-info">
                <span class="admin-toggle-label">${slot.icon} ${slot.label}</span>
                <span class="admin-toggle-desc">Disable this slot</span>
            </div>
            <label class="toggle-switch">
                <input type="checkbox" class="ctrl-slot-toggle" data-idx="${i}"${disabled.includes(i) ? " checked" : ""}>
                <span class="toggle-slider"></span>
            </label>
        </div>`
    ).join("");
}

function openAdminPanel() {
    renderAdminPanel();
    renderSlotControls();
    // Sync control toggles with current stored state
    document.getElementById("ctrl-shop-closed").checked  = localStorage.getItem("sona_shop_closed") === "1";
    document.getElementById("ctrl-delivery-off").checked = localStorage.getItem("sona_delivery_disabled") === "1";
    document.getElementById("admin-panel").classList.add("open");
    document.getElementById("admin-overlay").classList.add("show");
}

function closeAdminPanel() {
    document.getElementById("admin-panel").classList.remove("open");
    document.getElementById("admin-overlay").classList.remove("show");
}

function openPINModal() {
    document.getElementById("pin-input").value = "";
    document.getElementById("pin-error").hidden = true;
    document.getElementById("pin-modal").classList.add("open");
    document.getElementById("pin-overlay").classList.add("show");
    setTimeout(() => document.getElementById("pin-input").focus(), 50);
}

function closePINModal() {
    document.getElementById("pin-modal").classList.remove("open");
    document.getElementById("pin-overlay").classList.remove("show");
}

function submitPIN() {
    if (document.getElementById("pin-input").value === ADMIN_PIN) {
        adminUnlocked = true;
        closePINModal();
        openAdminPanel();
    } else {
        document.getElementById("pin-error").hidden = false;
        document.getElementById("pin-input").value = "";
        document.getElementById("pin-input").focus();
    }
}

/* ── Event listeners ── */

document.getElementById("admin-link").addEventListener("click", e => {
    e.preventDefault();
    adminUnlocked ? openAdminPanel() : openPINModal();
});

document.getElementById("pin-submit").addEventListener("click", submitPIN);
document.getElementById("pin-cancel").addEventListener("click", closePINModal);
document.getElementById("pin-overlay").addEventListener("click", closePINModal);
document.getElementById("pin-input").addEventListener("keydown", e => {
    if (e.key === "Enter") submitPIN();
});

document.getElementById("admin-close").addEventListener("click", closeAdminPanel);
document.getElementById("admin-overlay").addEventListener("click", closeAdminPanel);
document.getElementById("admin-refresh").addEventListener("click", () => {
    loadProducts();
    // Re-render panel once data has loaded
    setTimeout(renderAdminPanel, 1500);
});

// Shop control toggles
document.getElementById("ctrl-shop-closed").addEventListener("change", e => {
    localStorage.setItem("sona_shop_closed", e.target.checked ? "1" : "0");
    applyShopSettings();
});
document.getElementById("ctrl-delivery-off").addEventListener("change", e => {
    localStorage.setItem("sona_delivery_disabled", e.target.checked ? "1" : "0");
    applyShopSettings();
});

// Slot toggle event delegation (rows are dynamically rendered)
document.getElementById("admin-slot-controls").addEventListener("change", e => {
    const cb = e.target.closest(".ctrl-slot-toggle");
    if (!cb) return;
    const idx      = parseInt(cb.dataset.idx);
    let disabled   = JSON.parse(localStorage.getItem("sona_disabled_slots") || "[]");
    disabled       = cb.checked ? [...new Set([...disabled, idx])] : disabled.filter(i => i !== idx);
    localStorage.setItem("sona_disabled_slots", JSON.stringify(disabled));
});
