(() => {
  const config = window.HEROX_SUPABASE;
  if (!config || !config.url || !config.anonKey) return;

  const baseUrl = config.url.replace(/\/+$/, "");
  const headers = {
    apikey: config.anonKey,
    Authorization: `Bearer ${config.anonKey}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal"
  };

  const createId = () => {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const getSessionId = () => {
    try {
      let id = window.sessionStorage.getItem("herox_session_id");
      if (!id) {
        id = createId();
        window.sessionStorage.setItem("herox_session_id", id);
      }
      return id;
    } catch (error) {
      return createId();
    }
  };

  const insertRow = (table, payload) => {
    fetch(`${baseUrl}/rest/v1/${table}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  };

  const sessionId = getSessionId();

  const trackVisit = () => {
    try {
      if (window.sessionStorage.getItem("herox_visit_logged")) return;
      window.sessionStorage.setItem("herox_visit_logged", "1");
    } catch (error) {
      // Si sessionStorage no está disponible, se registra una vez por carga.
    }

    insertRow("site_visits", {
      path: (window.location.pathname || "/").slice(0, 240),
      referrer: (document.referrer || "").slice(0, 500) || null,
      session_id: sessionId
    });
  };

  const getServiceInfo = (link) => {
    const service = link.dataset.service;
    const category = link.dataset.category;
    if (service) {
      return {
        service: service.slice(0, 120),
        category: (category || "General").slice(0, 80)
      };
    }

    const label = (link.getAttribute("aria-label") || link.textContent || "")
      .replace(/\s+/g, " ")
      .trim();

    return {
      service: (label || "WhatsApp").slice(0, 120),
      category: (category || "General").slice(0, 80)
    };
  };

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const link = target.closest('a[href*="wa.me"]');
      if (!link) return;

      const info = getServiceInfo(link);
      insertRow("service_clicks", {
        service: info.service,
        category: info.category,
        session_id: sessionId
      });
    },
    true
  );

  trackVisit();
})();
