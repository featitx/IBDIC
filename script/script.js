const navbar = document.getElementById("mainNav");
const menuToggle = document.getElementById("menuToggle");
const dropdownTriggers = document.querySelectorAll(".dropdown-trigger");

/* MOBILE MENU */
menuToggle.addEventListener("click", function (e) {
    e.stopPropagation();
    navbar.classList.toggle("active");
});

/* DROPDOWNS */
dropdownTriggers.forEach(trigger => {
    trigger.addEventListener("click", function (e) {
        e.stopPropagation();

        const currentDropdown = this.querySelector(".dropdown");

        document.querySelectorAll(".dropdown").forEach(drop => {
            if (drop !== currentDropdown) {
                drop.classList.remove("show");
            }
        });

        currentDropdown.classList.toggle("show");
    });
});

/* CLOSE OUTSIDE */
document.addEventListener("click", function () {
    document.querySelectorAll(".dropdown").forEach(drop => {
        drop.classList.remove("show");
    });

    navbar.classList.remove("active");
});