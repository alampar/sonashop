const API_URL = "https://script.google.com/macros/s/AKfycbyPnaxKh8dclKxH32TF2VUjVxyxxSdC23V_cmOP41ZHn_BAHEh7rIPpyrxY5IhN8Jug/exec";

let allProducts = [];
let activeCategory = "All";

function convertDriveURL(url) {
    if (!url) return "";

    const fileMatch = url.match(/\/d\/([\w-]+)/);
    if (fileMatch) return `https://lh3.googleusercontent.com/d/${fileMatch[1]}`;

    const idMatch = url.match(/[?&]id=([\w-]+)/);
    if (idMatch) return `https://lh3.googleusercontent.com/d/${idMatch[1]}`;

    return url;
}

function getActiveStatus(product) {
    const val = String(product.Active ?? "").trim().toUpperCase();
    if (val === "NONE") return "none";       // explicitly hidden — don't render
    if (val === "FALSE") return "inactive";  // show card but Out of Stock
    return "active";                         // TRUE, or missing/blank → show normally
}

function renderProducts(products) {
    const container = document.getElementById("products");
    const countEl   = document.getElementById("product-count");
    if (countEl) countEl.textContent = products.length
        ? `${products.length} product${products.length !== 1 ? "s" : ""}`
        : "";
    if (products.length === 0) {
        container.innerHTML = `<p class="no-results">No products found.</p>`;
        return;
    }
    container.innerHTML = products.map(product => {
        const { _idx: idx, _stock: stock, _imgs: imgs, _status } = product;
        const inactive   = _status === "inactive";
        const outOfStock = inactive || (!isNaN(stock) && stock === 0);
        const lowStock   = !inactive && !isNaN(stock) && stock > 0 && stock <= 5;
        const imageHTML = imgs.length > 1
            ? `<div class="carousel">
                ${imgs.map((src, i) => `<img src="${src}" class="carousel-img${i === 0 ? " active" : ""}" alt="${product.Name}" loading="lazy">`).join("")}
                <div class="carousel-dots">
                    ${imgs.map((_, i) => `<button class="dot${i === 0 ? " active" : ""}" data-card-idx="${idx}" data-slide="${i}" aria-label="Image ${i + 1}"></button>`).join("")}
                </div>
               </div>`
            : `<img src="${imgs[0] || ""}" alt="${product.Name}" loading="lazy">`;
        return `
        <div class="card">
            ${imageHTML}
            <div class="card-body">
                <h3>${product.Name}</h3>
                <p class="description">${product.Description || ""}</p>
                <p class="price">&#8377;${product.Price}</p>
                ${lowStock ? `<p class="stock-badge">Only ${stock} left!</p>` : ""}
                <div class="card-qty" data-idx="${idx}">${buildCardQtyHTML(idx, product, outOfStock)}</div>
            </div>
        </div>`;
    }).join("");
}

/* ── Inline card qty helpers ── */

function buildCardQtyHTML(idx, product, outOfStock) {
    if (outOfStock) return `<button class="add-to-cart-btn" disabled>Out of Stock</button>`;
    const cartItem   = typeof cart !== "undefined" ? cart.find(i => i.product.Name === product.Name) : null;
    const qty        = cartItem ? cartItem.qty : 0;
    const stockLimit = product._stockLimit != null ? product._stockLimit : Infinity;
    const atMax      = stockLimit !== Infinity && qty >= stockLimit;
    if (qty > 0) return `
        <div class="card-qty-controls">
            <button class="card-qty-btn card-qty-minus" data-idx="${idx}">&#8722;</button>
            <span class="card-qty-value">${qty}</span>
            <button class="card-qty-btn card-qty-plus" data-idx="${idx}"${atMax ? " disabled" : ""}>+</button>
        </div>`;
    return `<button class="add-to-cart-btn" data-idx="${idx}">Add to Cart</button>`;
}

function renderCardQty(productIdx) {
    const container = document.querySelector(`.card-qty[data-idx="${productIdx}"]`);
    if (!container) return;
    const product = allProducts[productIdx];
    if (!product) return;
    const inactive   = product._status === "inactive";
    const outOfStock = inactive || (!isNaN(product._stock) && product._stock === 0);
    container.innerHTML = buildCardQtyHTML(productIdx, product, outOfStock);
}

// Inline card qty event delegation
document.getElementById("products").addEventListener("click", e => {
    const plusBtn  = e.target.closest(".card-qty-plus");
    const minusBtn = e.target.closest(".card-qty-minus");
    if (!plusBtn && !minusBtn) return;
    const idx     = parseInt((plusBtn || minusBtn).dataset.idx);
    const product = allProducts[idx];
    if (!product) return;
    const cartIdx = cart.findIndex(item => item.product.Name === product.Name);
    if (plusBtn) {
        if (cartIdx !== -1) updateQty(cartIdx, 1);
        else addToCart(product, false); // add silently — no drawer
    } else {
        if (cartIdx !== -1) updateQty(cartIdx, -1);
    }
});

function applyFilters() {
    const query = document.getElementById("search").value.trim().toLowerCase();
    const filtered = allProducts.filter(p => {
        if (p._status === "none") return false;
        const matchesCategory = activeCategory === "All" || (p.Category || "Uncategorised") === activeCategory;
        const matchesSearch = !query || p._search.includes(query);
        return matchesCategory && matchesSearch;
    });
    renderProducts(filtered);
}

function renderCategories(products) {
    const categoriesSet = new Set(products.map(p => p.Category || "Uncategorised"));
    const categories = ["All", ...categoriesSet];
    const container = document.getElementById("categories");
    container.innerHTML = categories.map(cat => `
        <button class="cat-btn${cat === "All" ? " active" : ""}" data-cat="${cat}">${cat}</button>
    `).join("");
}

// Single delegated listener — not re-attached on every product refresh
document.getElementById("categories").addEventListener("click", e => {
    const btn = e.target.closest(".cat-btn");
    if (!btn) return;
    document.getElementById("categories").querySelectorAll(".cat-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.cat;
    applyFilters();
});
// Carousel dot navigation
document.getElementById("products").addEventListener("click", e => {
    const dot = e.target.closest(".dot");
    if (!dot) return;
    const slide    = parseInt(dot.dataset.slide);
    const carousel = dot.closest(".carousel");
    carousel.querySelectorAll(".carousel-img").forEach((img, i) => img.classList.toggle("active", i === slide));
    carousel.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("active", i === slide));
});
function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function preprocessProducts(products) {
    products.forEach((p, i) => {
        p._idx        = i;
        p._status     = getActiveStatus(p);
        p._stock      = parseInt(p.Stock);
        p._stockLimit = isNaN(p._stock) ? Infinity : p._stock; // avoids parseInt on every render
        p._price      = parseFloat(p.Price) || 0;              // avoids parseFloat on every total
        // Collect ImageURL1, ImageURL2, ... (up to 5). Falls back to legacy ImageURL.
        const rawImgs = [];
        for (let n = 1; n <= 5; n++) { if (p[`ImageURL${n}`]) rawImgs.push(p[`ImageURL${n}`]); }
        if (!rawImgs.length && p.ImageURL) rawImgs.push(p.ImageURL);
        p._images = rawImgs.map(convertDriveURL).filter(Boolean);
        if (!p._images.length) p._images = [""];
        p._imgs   = p._images.filter(Boolean); // pre-filtered — avoids filter on every render
        p._imgURL = p._images[0];
        p._search = ((p.Name || "") + " " + (p.Description || "")).toLowerCase();
    });
}

document.getElementById("search").addEventListener("input", debounce(applyFilters, 200));

let firstLoad       = true;
let lastFingerprint = "";
let productMap      = new Map(); // Name → product object, for O(1) stock lookups

function showSkeleton() {
    document.getElementById("products").innerHTML = Array(6).fill(`
        <div class="card">
            <div class="skel skel-img"></div>
            <div class="card-body">
                <div class="skel skel-title"></div>
                <div class="skel skel-text"></div>
                <div class="skel skel-price"></div>
                <div class="skel skel-btn"></div>
            </div>
        </div>`).join("");
}

function loadProducts() {
    if (firstLoad) showSkeleton();
    fetch(API_URL)
        .then(response => response.json())
        .then(products => {
            const fp      = products.map(p => `${p.Name}|${p.Price}|${p.Stock}|${p.Active}`).join(";");
            const isFirst = firstLoad;
            firstLoad     = false;
            if (!isFirst && fp === lastFingerprint) return; // data unchanged — skip full re-render
            lastFingerprint = fp;
            preprocessProducts(products);
            allProducts = products;
            productMap  = new Map(products.map(p => [p.Name, p]));
            const displayable = products.filter(p => p._status !== "none");
            renderCategories(displayable);
            applyFilters();
            if (isFirst) restoreCart();
        })
        .catch(error => console.error(error));
}

loadProducts();
setInterval(loadProducts, 5 * 60 * 1000); // refresh every 5 minutes

/* ── Lightbox ── */
document.getElementById("products").addEventListener("click", e => {
    const img = e.target.closest(".carousel-img.active, .card > img");
    if (!img || !img.src) return;
    document.getElementById("lightbox-img").src = img.src;
    document.getElementById("lightbox").classList.add("open");
});

document.getElementById("lightbox").addEventListener("click", () =>
    document.getElementById("lightbox").classList.remove("open"));

document.getElementById("lightbox-close").addEventListener("click", e => {
    e.stopPropagation();
    document.getElementById("lightbox").classList.remove("open");
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") document.getElementById("lightbox").classList.remove("open");
});

/* ── Back to top ── */
const backTopBtn = document.getElementById("back-top");
if (backTopBtn) {
    window.addEventListener("scroll", () =>
        backTopBtn.classList.toggle("show", window.scrollY > 300), { passive: true });
    backTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}