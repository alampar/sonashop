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
        const { _idx: idx, _stock: stock, _imgURL, _status } = product;
        const inactive   = _status === "inactive";
        const outOfStock = inactive || (!isNaN(stock) && stock === 0);
        const lowStock   = !inactive && !isNaN(stock) && stock > 0 && stock <= 5;
        return `
        <div class="card">
            <img src="${_imgURL}" alt="${product.Name}" loading="lazy">
            <div class="card-body">
                <h3>${product.Name}</h3>
                <p class="description">${product.Description || ""}</p>
                <p class="price">&#8377;${product.Price}</p>
                ${lowStock ? `<p class="stock-badge">Only ${stock} left!</p>` : ""}
                <button class="add-to-cart-btn" data-idx="${idx}"${outOfStock ? " disabled" : ""}>
                    ${outOfStock ? "Out of Stock" : "Add to Cart"}
                </button>
            </div>
        </div>`;
    }).join("");
}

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

function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function preprocessProducts(products) {
    products.forEach((p, i) => {
        p._idx    = i;
        p._status = getActiveStatus(p);
        p._stock  = parseInt(p.Stock);
        p._imgURL = convertDriveURL(p.ImageURL);
        p._search = ((p.Name || "") + " " + (p.Description || "")).toLowerCase();
    });
}

document.getElementById("search").addEventListener("input", debounce(applyFilters, 200));

let firstLoad = true;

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
            firstLoad = false;
            preprocessProducts(products);
            allProducts = products;
            const displayable = products.filter(p => p._status !== "none");
            renderCategories(displayable);
            applyFilters();
        })
        .catch(error => console.error(error));
}

loadProducts();
setInterval(loadProducts, 5 * 60 * 1000); // refresh every 5 minutes