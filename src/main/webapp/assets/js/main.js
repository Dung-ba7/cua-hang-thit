// FreshFoodManagement - Frontend scripts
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
