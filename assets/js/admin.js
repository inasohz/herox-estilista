(() => {
  const config = window.HEROX_SUPABASE;
  const STORAGE_KEY = "herox_admin_session";

  const loginView = document.getElementById("admin-login");
  const dashboardView = document.getElementById("admin-dashboard");
  const loginForm = document.getElementById("admin-login-form");
  const userInput = document.getElementById("admin-user");
  const passwordInput = document.getElementById("admin-password");
  const loginError = document.getElementById("admin-login-error");
  const loginSubmit = document.getElementById("admin-login-submit");
  const logoutButton = document.getElementById("admin-logout");
  const refreshButton = document.getElementById("admin-refresh");
  const updatedLabel = document.getElementById("admin-updated");
  const dashboardError = document.getElementById("admin-dashboard-error");
  const filterButtons = Array.from(document.querySelectorAll(".admin-filter"));
  const servicesBody = document.getElementById("admin-services-body");
  const servicesTable = document.getElementById("admin-services-table");
  const servicesEmpty = document.getElementById("admin-services-empty");

  const statElements = {
    total: document.getElementById("visits-total"),
    today: document.getElementById("visits-today"),
    last7: document.getElementById("visits-7d"),
    last30: document.getElementById("visits-30d")
  };

  if (!config || !config.url || !config.anonKey) {
    if (loginError) {
      loginError.textContent = "Falta configurar Supabase en assets/js/supabase-config.js.";
      loginError.hidden = false;
    }
    return;
  }

  const baseUrl = config.url.replace(/\/+$/, "");
  const apiKey = config.anonKey;
  let activeRange = "today";
  let loading = false;
  let servicesRequestId = 0;

  class UnauthorizedError extends Error {}

  const showLogin = (message) => {
    dashboardView.hidden = true;
    loginView.hidden = false;
    if (message) {
      loginError.textContent = message;
      loginError.hidden = false;
    } else {
      loginError.hidden = true;
    }
    if (userInput) userInput.focus();
  };

  const showDashboard = () => {
    loginView.hidden = true;
    dashboardView.hidden = false;
    loginError.hidden = true;
  };

  const readSession = () => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  };

  const saveSession = (session) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (error) {
      // Si no hay sessionStorage, la sesión se mantiene solo en memoria.
    }
  };

  const clearSession = () => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      // Nada que limpiar.
    }
  };

  const sessionFromTokenResponse = (data) => ({
    access_token: data.access_token,
    refresh_token: data.refresh_token || null,
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000
  });

  const loginRequest = async (username, password) => {
    if (username.trim().toLowerCase() !== String(config.adminUsername).toLowerCase()) {
      throw new Error("invalid_credentials");
    }

    let response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: config.adminEmail,
          password
        })
      });
    } catch (error) {
      throw new Error("network");
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) {
      throw new Error("invalid_credentials");
    }

    return sessionFromTokenResponse(data);
  };

  const refreshRequest = async (refreshToken) => {
    if (!refreshToken) throw new UnauthorizedError("missing_refresh_token");

    let response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh_token: refreshToken })
      });
    } catch (error) {
      throw new Error("network");
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) {
      throw new UnauthorizedError("refresh_failed");
    }

    const session = sessionFromTokenResponse(data);
    saveSession(session);
    return session;
  };

  let currentSession = readSession();

  const getValidToken = async () => {
    if (!currentSession) throw new UnauthorizedError("no_session");

    const expiresSoon = !currentSession.expires_at || Date.now() > currentSession.expires_at - 60000;
    if (!expiresSoon) return currentSession.access_token;

    currentSession = await refreshRequest(currentSession.refresh_token);
    return currentSession.access_token;
  };

  const authorizedPost = async (path, body) => {
    const token = await getValidToken();
    let response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body || {})
      });
    } catch (error) {
      throw new Error("network");
    }

    if (response.status === 401) throw new UnauthorizedError("unauthorized");
    if (!response.ok) throw new Error("request_failed");
    return response.json();
  };

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("es-CL");

  const setUpdatedLabel = () => {
    if (!updatedLabel) return;
    const formatter = new Intl.DateTimeFormat("es-CL", {
      dateStyle: "short",
      timeStyle: "short"
    });
    updatedLabel.textContent = `Actualizado: ${formatter.format(new Date())}`;
  };

  const renderSummary = (summary) => {
    if (!summary) return;
    statElements.total.textContent = formatNumber(summary.total);
    statElements.today.textContent = formatNumber(summary.today);
    statElements.last7.textContent = formatNumber(summary.last_7_days);
    statElements.last30.textContent = formatNumber(summary.last_30_days);
  };

  const renderServices = (rows) => {
    const data = Array.isArray(rows) ? rows.slice() : [];
    servicesBody.replaceChildren();

    if (!data.length) {
      servicesTable.hidden = true;
      servicesEmpty.hidden = false;
      return;
    }

    servicesEmpty.hidden = true;
    servicesTable.hidden = false;

    const totalClicks = data.reduce((sum, row) => sum + Number(row.clicks || 0), 0);
    const maxClicks = Math.max(...data.map((row) => Number(row.clicks || 0)), 1);

    data.forEach((row, index) => {
      const clicks = Number(row.clicks || 0);
      const share = totalClicks > 0 ? (clicks / totalClicks) * 100 : 0;
      const barWidth = (clicks / maxClicks) * 100;

      const tr = document.createElement("tr");

      const rank = document.createElement("td");
      rank.className = "admin-table__rank";
      rank.textContent = String(index + 1).padStart(2, "0");

      const service = document.createElement("td");
      service.className = "admin-table__service";
      service.textContent = row.service || "Sin nombre";

      const category = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "admin-table__category";
      badge.textContent = row.category || "General";
      category.appendChild(badge);

      const count = document.createElement("td");
      count.className = "admin-table__num admin-table__clicks";
      count.textContent = formatNumber(clicks);

      const shareCell = document.createElement("td");
      const shareWrap = document.createElement("div");
      shareWrap.className = "admin-share";

      const track = document.createElement("span");
      track.className = "admin-share__track";
      const fill = document.createElement("span");
      fill.className = "admin-share__fill";
      fill.style.width = `${Math.max(3, barWidth).toFixed(1)}%`;
      track.appendChild(fill);

      const pct = document.createElement("span");
      pct.className = "admin-share__pct";
      pct.textContent = `${share.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`;

      shareWrap.append(track, pct);
      shareCell.appendChild(shareWrap);

      tr.append(rank, service, category, count, shareCell);
      servicesBody.appendChild(tr);
    });
  };

  const loadServices = async () => {
    const requestId = ++servicesRequestId;
    const rows = await authorizedPost("/rest/v1/rpc/admin_service_clicks", {
      p_range: activeRange
    });
    if (requestId !== servicesRequestId) return;
    renderServices(rows);
  };

  const loadAll = async () => {
    if (loading) return;
    loading = true;
    if (refreshButton) refreshButton.disabled = true;
    if (dashboardError) dashboardError.hidden = true;

    try {
      const [summary] = await Promise.all([
        authorizedPost("/rest/v1/rpc/admin_visits_summary", {}),
        loadServices()
      ]);
      renderSummary(summary);
      setUpdatedLabel();
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        clearSession();
        currentSession = null;
        showLogin("Tu sesión expiró. Ingresa nuevamente.");
        return;
      }
      if (dashboardError) {
        dashboardError.textContent =
          error.message === "network"
            ? "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo."
            : "No se pudieron cargar las estadísticas. Intenta nuevamente.";
        dashboardError.hidden = false;
      }
    } finally {
      loading = false;
      if (refreshButton) refreshButton.disabled = false;
    }
  };

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      loginError.hidden = true;

      const username = userInput.value.trim();
      const password = passwordInput.value;
      if (!username || !password) {
        loginError.textContent = "Ingresa tu usuario y contraseña.";
        loginError.hidden = false;
        return;
      }

      loginSubmit.disabled = true;
      loginSubmit.textContent = "Ingresando…";

      try {
        const session = await loginRequest(username, password);
        currentSession = session;
        saveSession(session);
        passwordInput.value = "";
        showDashboard();
        await loadAll();
      } catch (error) {
        if (error.message === "network") {
          loginError.textContent = "No se pudo conectar con el servidor. Intenta nuevamente.";
        } else {
          loginError.textContent = "Usuario o contraseña incorrectos.";
        }
        loginError.hidden = false;
      } finally {
        loginSubmit.disabled = false;
        loginSubmit.textContent = "Ingresar";
      }
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      if (currentSession && currentSession.access_token) {
        try {
          await fetch(`${baseUrl}/auth/v1/logout`, {
            method: "POST",
            headers: {
              apikey: apiKey,
              Authorization: `Bearer ${currentSession.access_token}`
            }
          });
        } catch (error) {
          // La sesión local se limpia igualmente.
        }
      }
      clearSession();
      currentSession = null;
      servicesBody.replaceChildren();
      if (dashboardError) dashboardError.hidden = true;
      showLogin();
    });
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => loadAll());
  }

  if (filterButtons.length) {
    filterButtons.forEach((button) => {
      button.addEventListener("click", async () => {
        if (loading || button.dataset.range === activeRange) return;
        activeRange = button.dataset.range;
        filterButtons.forEach((item) => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });

        if (dashboardError) dashboardError.hidden = true;
        try {
          await loadServices();
          setUpdatedLabel();
        } catch (error) {
          if (error instanceof UnauthorizedError) {
            clearSession();
            currentSession = null;
            showLogin("Tu sesión expiró. Ingresa nuevamente.");
            return;
          }
          if (dashboardError) {
            dashboardError.textContent = "No se pudieron cargar los servicios consultados.";
            dashboardError.hidden = false;
          }
        }
      });
    });
  }

  if (currentSession) {
    showDashboard();
    loadAll();
  } else {
    showLogin();
  }
})();
