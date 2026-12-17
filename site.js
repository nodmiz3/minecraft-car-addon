const languageButton = document.getElementById("language-toggle");

function setLanguage(language) {
    const activeLanguage = language === "en" ? "en" : "ja";
    document.documentElement.lang = activeLanguage;

    for (const element of document.querySelectorAll("[data-lang]")) {
        element.hidden = element.dataset.lang !== activeLanguage;
    }

    languageButton.textContent = activeLanguage === "ja" ? "EN" : "日本語";
    languageButton.setAttribute(
        "aria-label",
        activeLanguage === "ja" ? "Switch to English" : "日本語に切り替え"
    );
    localStorage.setItem("car-addon-language", activeLanguage);
}

languageButton.addEventListener("click", () => {
    setLanguage(document.documentElement.lang === "ja" ? "en" : "ja");
});

setLanguage(localStorage.getItem("car-addon-language"));
