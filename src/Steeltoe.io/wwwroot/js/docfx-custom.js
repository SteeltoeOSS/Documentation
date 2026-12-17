// Version toggles shown above the TOC on documentation and API Browser pages (see version-switch.tmpl.partial).
// Switching versions opens the same page in the other version when it exists there. Otherwise it opens the closest
// parent page that does exist, falling back to the home page of that version (the link's href).
(function () {
  const toggles = document.getElementById("version-toggles");
  if (!toggles) {
    return;
  }

  // For example: /docs/v3/configuration/index.html or /api/v4/Steeltoe.Common.ApplicationInstanceInfo.html
  const match = /^\/(docs|api)\/v(\d+)(\/.*)?$/i.exec(window.location.pathname);
  const area = match ? match[1].toLowerCase() : null;
  const currentVersion = match ? match[2] : null;
  const pagePath = match && match[3] ? match[3] : "/";

  const isApiBrowserPage = area === "api";
  document.getElementById("api-docs-toggle").hidden = isApiBrowserPage;
  document.getElementById("api-browser-toggle").hidden = !isApiBrowserPage;

  for (const link of toggles.querySelectorAll("a[data-version]")) {
    const version = link.dataset.version;
    const isActive = version === currentVersion;

    link.classList.add(isActive ? "btn-primary" : "btn-outline-primary");
    if (isActive) {
      link.setAttribute("aria-current", "page");

      // Keep the version when moving between the documentation and the API Browser through the navigation bar.
      const navbarPath = link.closest("#api-docs-toggle") ? "/docs" : "/api";
      document.querySelector(`#navbar a.dropdown-item[href="${navbarPath}"]`)?.setAttribute("href", link.getAttribute("href"));
    }

    link.addEventListener("click", async event => {
      // Leave modified clicks (open in new tab, and so on) and clicks on the current version alone.
      if (!match || isActive || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }

      event.preventDefault();
      toggles.setAttribute("aria-busy", "true");
      window.location.href = await findPageInVersion(version, link.href);
    });
  }

  // Returns the pages to try in the other version, most specific first.
  function getCandidates(version) {
    const basePath = `/${area}/v${version}/`;
    const candidates = [];

    if (isApiBrowserPage) {
      // API pages are named after the fully qualified type, such as Steeltoe.Common.ApplicationInstanceInfo.html.
      // When the type doesn't exist in the other version, try its containing type and namespaces.
      const name = pagePath.replace(/^\//, "").replace(/\.html$/i, "");
      const parts = name ? name.split(".") : [];

      for (let length = parts.length; length > 0; length--) {
        candidates.push(basePath + parts.slice(0, length).join(".") + ".html");
      }
    } else {
      // Documentation pages are grouped in folders per component, such as configuration/index.html.
      // When the page doesn't exist in the other version, try the index page of each parent folder.
      const segments = pagePath.split("/").filter(segment => segment);

      if (segments.length > 0) {
        candidates.push(basePath + segments.join("/"));
      }

      for (let length = segments.length - 1; length > 0; length--) {
        candidates.push(basePath + segments.slice(0, length).join("/") + "/index.html");
      }
    }

    return [...new Set(candidates)];
  }

  async function findPageInVersion(version, fallbackUrl) {
    const candidates = getCandidates(version);

    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate, { method: "HEAD" });

        if (response.ok) {
          // Keep the anchor only when the same page exists, so that a section or member stays in view.
          return candidate === candidates[0] ? candidate + window.location.hash : candidate;
        }

        if (response.status !== 404) {
          break;
        }
      } catch {
        break;
      }
    }

    return fallbackUrl;
  }
})();
