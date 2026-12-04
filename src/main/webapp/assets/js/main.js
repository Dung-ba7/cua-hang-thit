// FreshFoodManagement - Frontend Storefront & Menu

const STORE_CATALOG = readStoreCatalog();

function readStoreCatalog() {
    const source = document.getElementById("store-catalog");
    if (!source) return [];
    try {
        const products = JSON.parse(source.textContent);
        if (!Array.isArray(products)) return [];
        const categories = { "thit-heo": "heo", "thit-bo": "bo", "thit-ga": "ga", "hai-san": "haisan" };
        return products.map((product) => ({
            ...product,
            id: String(product.productId),
            category: categories[product.categorySlug] || product.categorySlug,
            sub: product.categorySlug,
            pricePerKg: Number(product.unitPrice),
            unitLabel: product.unit,
            featured: true
        }));
    } catch {
        return [];
    }
}

function productWeights(product) {
    if (product.saleMode === "UNIT") return [{ grams: product.refWeightGram || 1, label: "1 " + product.unit }];
    const minimum = product.minWeightGram || product.weightStepGram || 1;
    const step = product.weightStepGram || 1;
    const choices = [minimum, product.refWeightGram || 500, 1000]
        .map((grams) => minimum + Math.max(0, Math.ceil((grams - minimum) / step)) * step);
    return [...new Set(choices)].map((grams) => ({ grams, label: grams === 1000 ? "1kg" : grams + "g" }));
}

const CART_KEY = "freshfood_cart_v1";

const menuState = {
    category: "all",
    saleMode: "all",
    subs: [],
    priceRange: "all",
    search: "",
    sort: "default"
};

document.addEventListener("DOMContentLoaded", () => {
    initCartModal();
    initProductDetailModal();
    initHomeFeatured();
    initMenuPage();
    renderCartUI();
});

function formatVnd(amount) {
    return Math.round(amount).toLocaleString("vi-VN") + "đ";
}

function calcTrayPrice(pricePerKg, grams) {
    return Math.round(pricePerKg * grams / 1000 * 100) / 100;
}

function cartItemLabel(item) {
    return item.saleMode === "UNIT" ? (item.unit || "đơn vị") : (item.grams === 1000 ? "1kg" : item.grams + "g");
}

function selectedPrice(product, grams) {
    return product.saleMode === "UNIT" ? product.pricePerKg : calcTrayPrice(product.pricePerKg, grams);
}

const CATEGORY_LABELS = {
    heo: "Thịt Heo",
    bo: "Thịt Bò",
    ga: "Thịt Gà",
    haisan: "Hải Sản"
};

function createProductCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    card.dataset.productId = product.id;

    const weights = productWeights(product);
    let selectedGrams = weights[0].grams;
    const defaultPrice = selectedPrice(product, selectedGrams);
    const catTheme = CATEGORY_LABELS[product.category] ? "theme-" + product.category : "theme-heo";
    const catLabel = CATEGORY_LABELS[product.category] || product.unitLabel || "Thực phẩm";

    card.innerHTML = `
        <div class="product-visual ${catTheme}">
            <div class="product-badges">
                <span class="cat-pill"></span>
                <span class="sku-pill"></span>
            </div>
            <div class="visual-center-tag"></div>
            <div class="mode-line"></div>
        </div>
        <div class="product-body">
            <div>
                <h3 class="product-title"></h3>
                <p class="product-meta"></p>
            </div>
            <div class="weight-pills">
                ${weights.map((w) => `
                    <button type="button"
                            class="weight-pill ${w.grams === selectedGrams ? "is-active" : ""}"
                            data-grams="${w.grams}"></button>
                `).join("")}
            </div>
            <div class="product-price-row">
                <span class="tray-price">${formatVnd(defaultPrice)}</span>
                <span class="kg-price"></span>
            </div>
            <div class="product-actions">
                <button type="button" class="btn-detail">Chi tiết</button>
                <button type="button" class="btn-add-cart">+ Thêm giỏ</button>
            </div>
        </div>
    `;

    card.querySelector(".cat-pill").textContent = catLabel;
    card.querySelector(".sku-pill").textContent = product.sku || ("#" + product.id);
    card.querySelector(".visual-center-tag").textContent = product.name;
    card.querySelector(".mode-line").textContent = product.saleMode === "UNIT" ? "Bán theo " + product.unit : "Đóng khay theo trọng lượng";
    card.querySelector(".product-title").textContent = product.name;
    card.querySelector(".product-meta").textContent = product.saleMode === "UNIT" ? "Bán theo đơn vị" : "Chọn khối lượng đặt mua";
    card.querySelector(".kg-price").textContent = formatVnd(product.pricePerKg) + "/" + product.unit;
    // UNIT labels come from the database and must never be interpreted as markup.
    card.querySelectorAll(".weight-pill").forEach((pill, index) => { pill.textContent = weights[index].label; });

    const priceEl = card.querySelector(".tray-price");
    card.querySelectorAll(".weight-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
            selectedGrams = Number(pill.dataset.grams);
            card.querySelectorAll(".weight-pill").forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            priceEl.textContent = formatVnd(selectedPrice(product, selectedGrams));
        });
    });

    card.querySelector(".btn-detail").addEventListener("click", () => {
        openProductDetailModal(product, selectedGrams);
    });
    card.querySelector(".product-visual").addEventListener("click", () => {
        openProductDetailModal(product, selectedGrams);
    });
    card.querySelector(".product-title").addEventListener("click", () => {
        openProductDetailModal(product, selectedGrams);
    });

    card.querySelector(".btn-add-cart").addEventListener("click", () => {
        addToCart(product, selectedGrams);
    });

    return card;
}

function initHomeFeatured() {
    const homeGrid = document.getElementById("homeFeaturedGrid");
    if (!homeGrid) return;

    homeGrid.innerHTML = "";
    STORE_CATALOG.filter((p) => p.featured).slice(0, 4).forEach((p) => {
        homeGrid.appendChild(createProductCard(p));
    });
}

function initMenuPage() {
    const grid = document.getElementById("menuProductGrid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    const urlCat = params.get("category");
    if (urlCat && ["all", "heo", "bo", "ga", "haisan"].includes(urlCat)) {
        menuState.category = urlCat;
    }

    const tabs = document.querySelectorAll("#menuCategoryTabs .tab-btn");
    const searchInput = document.getElementById("menuSearchInput");
    const sortSelect = document.getElementById("menuSortSelect");
    const resetBtn = document.getElementById("resetFiltersBtn");
    const subtypeInputs = document.querySelectorAll('input[name="sub"]');
    const hasSubtypes = Array.from(subtypeInputs).some((input) => STORE_CATALOG.some((product) => product.sub === input.value));
    subtypeInputs.forEach((input) => { input.disabled = !hasSubtypes; });
    const subtypeNote = document.getElementById("seafoodFilterNote");
    if (subtypeNote) subtypeNote.hidden = hasSubtypes;

    function syncTabs() {
        tabs.forEach((t) => t.classList.toggle("is-active", t.dataset.category === menuState.category));
    }

    tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            menuState.category = tab.dataset.category;
            syncTabs();
            renderMenuGrid();
        });
    });

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            menuState.search = searchInput.value.trim().toLowerCase();
            renderMenuGrid();
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener("change", () => {
            menuState.sort = sortSelect.value;
            renderMenuGrid();
        });
    }

    document.querySelectorAll('input[name="sub"]').forEach((cb) => {
        cb.addEventListener("change", () => {
            menuState.subs = Array.from(document.querySelectorAll('input[name="sub"]:checked')).map((el) => el.value);
            renderMenuGrid();
        });
    });

    document.querySelectorAll('input[name="saleMode"]').forEach((radio) => {
        radio.addEventListener("change", () => {
            menuState.saleMode = radio.value;
            renderMenuGrid();
        });
    });

    document.querySelectorAll('input[name="priceRange"]').forEach((radio) => {
        radio.addEventListener("change", () => {
            menuState.priceRange = radio.value;
            renderMenuGrid();
        });
    });

    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            menuState.category = "all";
            menuState.saleMode = "all";
            menuState.subs = [];
            menuState.priceRange = "all";
            menuState.search = "";
            menuState.sort = "default";

            document.querySelectorAll('input[name="sub"]').forEach((cb) => { cb.checked = false; });
            const allMode = document.querySelector('input[name="saleMode"][value="all"]');
            if (allMode) allMode.checked = true;
            const allPrice = document.querySelector('input[name="priceRange"][value="all"]');
            if (allPrice) allPrice.checked = true;
            if (searchInput) searchInput.value = "";
            if (sortSelect) sortSelect.value = "default";

            syncTabs();
            renderMenuGrid();
        });
    }

    syncTabs();
    renderMenuGrid();
}

function renderMenuGrid() {
    const grid = document.getElementById("menuProductGrid");
    const countEl = document.getElementById("menuResultCount");
    const emptyEl = document.getElementById("menuEmptyState");
    if (!grid) return;

    let items = STORE_CATALOG.filter((p) => {
        if (menuState.category !== "all" && p.category !== menuState.category) return false;
        if (menuState.saleMode !== "all" && p.saleMode !== menuState.saleMode) return false;
        if (menuState.subs.length > 0 && !menuState.subs.includes(p.sub)) return false;
        if (menuState.priceRange === "under150" && p.pricePerKg >= 150000) return false;
        if (menuState.priceRange === "150to250" && (p.pricePerKg < 150000 || p.pricePerKg > 250000)) return false;
        if (menuState.priceRange === "over250" && p.pricePerKg <= 250000) return false;
        if (menuState.search && !p.name.toLowerCase().includes(menuState.search)) return false;
        return true;
    });

    if (menuState.sort === "price-asc") {
        items.sort((a, b) => a.pricePerKg - b.pricePerKg);
    } else if (menuState.sort === "price-desc") {
        items.sort((a, b) => b.pricePerKg - a.pricePerKg);
    }

    grid.innerHTML = "";
    items.forEach((p) => grid.appendChild(createProductCard(p)));

    if (countEl) countEl.textContent = items.length + " sản phẩm";
    if (emptyEl) {
        if (items.length === 0) emptyEl.removeAttribute("hidden");
        else emptyEl.setAttribute("hidden", "");
    }
}

function initProductDetailModal() {
    const modal = document.getElementById("productDetailModal");
    const closeBtn = document.getElementById("closeDetailModalBtn");
    if (!modal) return;
    if (closeBtn) closeBtn.addEventListener("click", () => modal.setAttribute("hidden", ""));
    modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.setAttribute("hidden", "");
    });
}

function openProductDetailModal(product, grams) {
    const modal = document.getElementById("productDetailModal");
    if (!modal) return;

    const weights = productWeights(product);
    const selGrams = grams || weights[0].grams;
    const label = product.saleMode === "UNIT" ? "1 " + product.unit : (selGrams === 1000 ? "1kg" : selGrams + "g");

    document.getElementById("detailModalCategory").textContent = (CATEGORY_LABELS[product.category] || "THỰC PHẨM").toUpperCase();
    document.getElementById("detailModalName").textContent = product.name;
    document.getElementById("detailModalSku").textContent = product.sku || ("#" + product.id);
    document.getElementById("detailModalMode").textContent = product.saleMode === "UNIT" ? "Theo đơn vị (" + product.unit + ")" : "Theo trọng lượng (gram)";
    document.getElementById("detailModalUnitPrice").textContent = formatVnd(product.pricePerKg) + " / " + product.unit;
    document.getElementById("detailModalStatus").textContent = product.sellStatus || "Đang mở bán";
    document.getElementById("detailModalPreviewPrice").textContent = formatVnd(selectedPrice(product, selGrams)) + " (" + label + ")";

    const addBtn = document.getElementById("detailModalAddBtn");
    addBtn.onclick = () => {
        addToCart(product, selGrams);
        modal.setAttribute("hidden", "");
    };
    modal.removeAttribute("hidden");
}

/* Cart Modal */
function getCart() {
    try {
        const cart = JSON.parse(localStorage.getItem(CART_KEY)) || [];
        return Array.isArray(cart) ? cart.filter(isValidCartItem) : [];
    } catch {
        return [];
    }
}

function isValidCartItem(item) {
    return item && typeof item.id === "string" && typeof item.name === "string"
        && item.name.trim().length > 0 && Number.isSafeInteger(item.grams) && item.grams > 0
        && Number.isSafeInteger(item.qty) && item.qty > 0
        && Number.isFinite(item.trayPrice) && item.trayPrice >= 0
        && Number.isSafeInteger(Math.round(item.trayPrice * item.qty * 100));
}

function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    document.dispatchEvent(new Event("freshfood:cart-updated"));
}

function addToCart(product, grams) {
    const cart = getCart();
    const trayPrice = selectedPrice(product, grams);
    const existing = cart.find((i) => i.id === product.id && i.grams === grams);
    if (existing) existing.qty += 1;
    else cart.push({ id: product.id, name: product.name, grams, trayPrice, qty: 1,
        saleMode: product.saleMode, unit: product.unit });
    saveCart(cart);
    renderCartUI();
}

function initCartModal() {
    const openBtn = document.getElementById("headerCartBtn");
    const modal = document.getElementById("cartModal");
    const closeBtn = document.getElementById("closeCartModalBtn");
    const clearBtn = document.getElementById("clearCartBtn");
    const checkoutBtn = document.getElementById("checkoutStubBtn");

    if (openBtn && modal) {
        openBtn.addEventListener("click", (e) => {
            e.preventDefault();
            modal.removeAttribute("hidden");
        });
    }
    if (closeBtn && modal) {
        closeBtn.addEventListener("click", () => modal.setAttribute("hidden", ""));
    }
    if (modal) {
        modal.addEventListener("click", (e) => {
            if (e.target === modal) modal.setAttribute("hidden", "");
        });
    }
    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            saveCart([]);
            renderCartUI();
        });
    }
    if (checkoutBtn) {
        checkoutBtn.addEventListener("click", () => {
            if (getCart().length === 0) return;
            window.location.assign(checkoutBtn.dataset.checkoutUrl);
        });
    }
}

function renderCartUI() {
    const cart = getCart();
    const totalQty = cart.reduce((s, i) => s + i.qty, 0);
    const totalAmount = cart.reduce((s, i) => s + i.trayPrice * i.qty, 0);

    const countEl = document.getElementById("headerCartCount");
    const totalEl = document.getElementById("cartModalTotal");
    const itemsEl = document.getElementById("cartModalItems");

    if (countEl) countEl.textContent = String(totalQty);
    if (totalEl) totalEl.textContent = formatVnd(totalAmount);
    if (!itemsEl) return;

    if (cart.length === 0) {
        itemsEl.innerHTML = `<p class="empty-state">Giỏ hàng đang trống.</p>`;
        return;
    }

    itemsEl.innerHTML = "";
    cart.forEach((item, idx) => {
        const row = document.createElement("div");
        row.className = "cart-item";
        const weightLabel = cartItemLabel(item);
        row.innerHTML = `
            <div class="cart-item-info">
                <strong></strong>
                <span>${formatVnd(item.trayPrice)} / khay</span>
            </div>
            <div class="cart-item-controls">
                <button type="button" class="qty-btn minus">-</button>
                <span>${item.qty}</span>
                <button type="button" class="qty-btn plus">+</button>
            </div>
        `;
        row.querySelector("strong").textContent = `${item.name} (${weightLabel})`;
        row.querySelector(".minus").addEventListener("click", () => {
            if (item.qty > 1) cart[idx].qty -= 1;
            else cart.splice(idx, 1);
            saveCart(cart);
            renderCartUI();
        });
        row.querySelector(".plus").addEventListener("click", () => {
            cart[idx].qty += 1;
            saveCart(cart);
            renderCartUI();
        });
        itemsEl.appendChild(row);
    });
}

// Team Auth & Profile scripts
document.addEventListener("DOMContentLoaded", () => {
    initPasswordToggles();
    initChangePasswordValidation();
    initForgotPasswordValidation();
    initResetPasswordValidation();
});

function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll(".toggle-password");
    toggleButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.getAttribute("data-target");
            const input = document.getElementById(targetId);
            if (!input) {
                return;
            }
            const isHidden = input.type === "password";
            input.type = isHidden ? "text" : "password";
            button.setAttribute("aria-pressed", String(isHidden));
        });
    });
}

function bindValidatedForm(form, inputs, validators, onInputChange) {
    inputs.forEach((input) => {
        input.addEventListener("input", () => {
            setFieldError(input, "");
            if (onInputChange) {
                onInputChange(input);
            }
        });
        input.addEventListener("blur", () => {
            setFieldError(input, validators[input.id]());
        });
    });

    form.addEventListener("submit", (event) => {
        let hasError = false;
        inputs.forEach((input) => {
            const message = validators[input.id]();
            setFieldError(input, message);
            if (message) {
                hasError = true;
            }
        });

        if (hasError) {
            event.preventDefault();
        }
    });
}

function initChangePasswordValidation() {
    const form = document.getElementById("changePasswordForm");
    if (!form) {
        return;
    }

    const currentInput = document.getElementById("currentPassword");
    const newInput = document.getElementById("newPassword");
    const confirmInput = document.getElementById("confirmPassword");

    const validators = {
        currentPassword: () => currentInput.value.trim() ? "" : "Vui lòng nhập mật khẩu hiện tại.",
        newPassword: () => validateNewPassword(newInput.value, currentInput.value),
        confirmPassword: () => validateConfirmPassword(confirmInput.value, newInput.value)
    };

    bindValidatedForm(form, [currentInput, newInput, confirmInput], validators, (input) => {
        if (input === newInput && confirmInput.value) {
            setFieldError(confirmInput, validators.confirmPassword());
        }
    });
}

function initForgotPasswordValidation() {
    const form = document.getElementById("forgotPasswordForm");
    if (!form) {
        return;
    }

    const emailInput = document.getElementById("email");
    const validators = {
        email: () => validateEmail(emailInput.value)
    };

    bindValidatedForm(form, [emailInput], validators);
}

function initResetPasswordValidation() {
    const form = document.getElementById("resetPasswordForm");
    if (!form) {
        return;
    }

    const newInput = document.getElementById("newPassword");
    const confirmInput = document.getElementById("confirmPassword");

    const validators = {
        newPassword: () => validateNewPassword(newInput.value),
        confirmPassword: () => validateConfirmPassword(confirmInput.value, newInput.value)
    };

    bindValidatedForm(form, [newInput, confirmInput], validators, (input) => {
        if (input === newInput && confirmInput.value) {
            setFieldError(confirmInput, validators.confirmPassword());
        }
    });
}

function validateEmail(rawEmail) {
    const email = rawEmail.trim();
    if (!email) {
        return "Vui lòng nhập email đã đăng ký.";
    }
    if (email.length > 100) {
        return "Email tối đa 100 ký tự.";
    }
    const pattern = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
    if (!pattern.test(email)) {
        return "Vui lòng nhập email hợp lệ.";
    }
    return "";
}

function validateConfirmPassword(confirmPassword, newPassword) {
    if (!confirmPassword) {
        return "Vui lòng xác nhận mật khẩu mới.";
    }
    if (confirmPassword !== newPassword) {
        return "Mật khẩu xác nhận không khớp.";
    }
    return "";
}

function validateNewPassword(newPassword, currentPassword) {
    if (!newPassword) {
        return "Vui lòng nhập mật khẩu mới.";
    }
    if (newPassword.length < 8) {
        return "Mật khẩu mới phải có tối thiểu 8 ký tự.";
    }
    if (!/[A-Z]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 chữ hoa.";
    }
    if (!/[0-9]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 chữ số.";
    }
    if (!/[^A-Za-z0-9\s]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 ký tự đặc biệt.";
    }
    if (currentPassword && newPassword === currentPassword) {
        return "Mật khẩu mới phải khác mật khẩu hiện tại.";
    }
    return "";
}

function setFieldError(input, message) {
    const errorEl = document.getElementById(input.id + "Error");
    if (errorEl) {
        errorEl.textContent = message;
    }
    input.classList.toggle("is-invalid", Boolean(message));
}

(function () {
    if (window.__profileModalBound) return;
    window.__profileModalBound = true;

    function openModal(modalId) {
        var modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        var firstInput = modal.querySelector("input");
        if (firstInput) firstInput.focus();
    }

    function closeModal(modalId) {
        var modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
    }

    document.addEventListener("click", function (event) {
        var openBtn = event.target.closest("[data-open-modal]");
        if (openBtn) {
            openModal(openBtn.getAttribute("data-open-modal"));
            return;
        }
        var closeBtn = event.target.closest("[data-close-modal]");
        if (closeBtn) {
            closeModal(closeBtn.getAttribute("data-close-modal"));
            return;
        }
        if (event.target.classList && event.target.classList.contains("profile-modal-backdrop")) {
            closeModal(event.target.id);
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            document.querySelectorAll(".profile-modal-backdrop.is-open").forEach(function (modal) {
                closeModal(modal.id);
            });
        }
    });
})();
