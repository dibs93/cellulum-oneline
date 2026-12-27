/**
 * onEline — Hostname-Safe Google AdSense Loader
 *
 * SETUP:
 * 1. Keep root domain `cellulum.in` approved in Google AdSense (with root ads.txt).
 * 2. Do NOT add a blank/duplicate ads.txt to `oneline.cellulum.in`.
 * 3. Create responsive Display Ad units in AdSense UI and paste the numeric
 *    data-ad-slot IDs into AD_SLOTS below (leaving a slot blank keeps its
 *    container cleanly hidden with no empty wireframe box).
 */
(function () {
  const ALLOWED_HOSTS = ["oneline.cellulum.in"];
  const AD_CLIENT = "ca-pub-4994243447898228";
  const ENABLE_AUTO_ADS_SCRIPT = true; // Loads AdSense script on production host only

  // Replace empty strings with your real numeric AdSense data-ad-slot IDs:
  const AD_SLOTS = {
    "home-below-cards": "",
    "resizer-below-tool": "",
    "pdf-toolkit-below-tool": "",
    "gst-below-tool": "",
    "article-bottom": ""
  };

  const host = window.location.hostname;
  const isProd = ALLOWED_HOSTS.includes(host);

  const slotContainers = document.querySelectorAll(".ad-slot[data-slot-key]");
  let hasManualUnit = false;

  slotContainers.forEach((container) => {
    const key = container.getAttribute("data-slot-key");
    const slotId = (AD_SLOTS[key] || "").trim();

    if (!isProd || !slotId) {
      // Keep UI clean with zero empty ad boxes on preview URLs or before slots are configured
      container.hidden = true;
      return;
    }

    const body = container.querySelector(".ad-body");
    if (!body) return;
    body.innerHTML = "";

    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.setAttribute("data-ad-client", AD_CLIENT);
    ins.setAttribute("data-ad-slot", slotId);
    ins.setAttribute("data-ad-format", "auto");
    ins.setAttribute("data-full-width-responsive", "true");
    body.appendChild(ins);
    container.hidden = false;
    hasManualUnit = true;
  });

  if (!isProd || (!hasManualUnit && !ENABLE_AUTO_ADS_SCRIPT)) return;

  // Load Google AdSense asynchronously once per page
  if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
    const s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(AD_CLIENT)}`;
    document.head.appendChild(s);
  }

  // Push each active manual unit
  if (hasManualUnit) {
    window.adsbygoogle = window.adsbygoogle || [];
    slotContainers.forEach((c) => {
      if (!c.hidden && c.querySelector("ins.adsbygoogle")) {
        try {
          window.adsbygoogle.push({});
        } catch (_) {}
      }
    });
  }
})();
