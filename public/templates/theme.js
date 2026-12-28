// Follow the OS light or dark setting on the pattern pages, the same way
// _includes/header.html does on the sites.
(function () {
    var syncTheme = function () {
        var desired = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        if (document.documentElement.getAttribute('data-bs-theme') !== desired) {
            document.documentElement.setAttribute('data-bs-theme', desired);
        }
    };
    syncTheme();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
})();
