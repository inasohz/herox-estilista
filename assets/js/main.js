(() => {
  const root = document.documentElement;
  root.classList.add("js");

  const header = document.querySelector(".site-header");
  const nav = document.getElementById("site-nav");
  const navToggle = document.querySelector(".nav-toggle");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  const squeezeSections = Array.from(
    document.querySelectorAll(".hero, main > .section, .site-footer")
  );
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  let squeezeFrame = null;

  const resetSqueeze = () => {
    squeezeSections.forEach((section) => {
      section.style.removeProperty("transform");
      section.style.removeProperty("border-radius");
    });
  };

  const applySqueeze = () => {
    squeezeFrame = null;

    if (reduceMotion.matches) {
      resetSqueeze();
      return;
    }

    const viewportHeight = window.innerHeight;

    squeezeSections.forEach((section) => {
      const rect = section.getBoundingClientRect();
      const span = Math.min(rect.height, viewportHeight);
      if (span <= 0) return;

      const exitRange = span * 0.75;
      const enterRange = span * 0.35;
      const exitProgress = clamp01((viewportHeight - rect.bottom) / exitRange);
      const enterProgress = clamp01(
        (rect.top - (viewportHeight - enterRange)) / enterRange
      );
      const progress = Math.max(exitProgress, enterProgress);

      if (progress <= 0.001) {
        section.style.removeProperty("transform");
        section.style.removeProperty("border-radius");
        return;
      }

      const scale = 1 - 0.06 * progress;
      section.style.transform = `scale(${scale.toFixed(4)})`;
      section.style.borderRadius = `${(28 * progress).toFixed(1)}px`;
    });
  };

  const requestSqueeze = () => {
    if (squeezeFrame !== null) return;
    squeezeFrame = window.requestAnimationFrame(applySqueeze);
  };

  window.addEventListener("scroll", requestSqueeze, { passive: true });
  window.addEventListener("resize", requestSqueeze);

  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", requestSqueeze);
  } else if (typeof reduceMotion.addListener === "function") {
    reduceMotion.addListener(requestSqueeze);
  }

  requestSqueeze();

  const setNav = (open) => {
    if (!nav || !navToggle) return;
    nav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Cerrar menú de navegación" : "Abrir menú de navegación");
    document.body.classList.toggle("nav-open", open);
  };

  if (nav && navToggle) {
    navToggle.addEventListener("click", () => {
      setNav(!nav.classList.contains("is-open"));
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setNav(false));
    });

    document.addEventListener("click", (event) => {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || navToggle.contains(event.target)) return;
      setNav(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !nav.classList.contains("is-open")) return;
      setNav(false);
      navToggle.focus();
    });

    const desktopQuery = window.matchMedia("(min-width: 901px)");
    const closeOnDesktop = (event) => {
      if (event.matches) setNav(false);
    };

    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", closeOnDesktop);
    } else if (typeof desktopQuery.addListener === "function") {
      desktopQuery.addListener(closeOnDesktop);
    }
  }

  const revealElements = document.querySelectorAll("[data-reveal]");

  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealElements.forEach((element) => element.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    revealElements.forEach((element) => revealObserver.observe(element));

    const handleMotionPreference = (event) => {
      if (!event.matches) return;
      revealElements.forEach((element) => element.classList.add("is-visible"));
      revealObserver.disconnect();
    };

    if (typeof reduceMotion.addEventListener === "function") {
      reduceMotion.addEventListener("change", handleMotionPreference);
    } else if (typeof reduceMotion.addListener === "function") {
      reduceMotion.addListener(handleMotionPreference);
    }
  }

  const serviceTabs = Array.from(document.querySelectorAll("[data-service-tab]"));
  const servicePanels = Array.from(document.querySelectorAll("[data-service-panel]"));

  if (serviceTabs.length && servicePanels.length) {
    const activateService = (name, focusTab) => {
      serviceTabs.forEach((tab) => {
        const active = tab.dataset.serviceTab === name;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active && focusTab) tab.focus();
      });

      servicePanels.forEach((panel) => {
        const active = panel.dataset.servicePanel === name;
        panel.classList.toggle("is-open", active);
        panel.setAttribute("aria-hidden", String(!active));
        panel.inert = !active;
      });
    };

    serviceTabs.forEach((tab, index) => {
      tab.addEventListener("click", () => activateService(tab.dataset.serviceTab));

      tab.addEventListener("keydown", (event) => {
        const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
        if (!keys.includes(event.key)) return;
        event.preventDefault();

        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % serviceTabs.length;
        if (event.key === "ArrowLeft") nextIndex = (index - 1 + serviceTabs.length) % serviceTabs.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = serviceTabs.length - 1;

        activateService(serviceTabs[nextIndex].dataset.serviceTab, true);
      });
    });

    const initialTab =
      serviceTabs.find((tab) => tab.classList.contains("is-active")) || serviceTabs[0];
    activateService(initialTab.dataset.serviceTab);
  }

  const hairScheme = document.querySelector("[data-hair-scheme]");

  if (hairScheme) {
    const hairBody = hairScheme.querySelector("[data-hair-body]");
    const hairHandle = hairScheme.querySelector("[data-hair-handle]");
    const hairSegments = Array.from(hairScheme.querySelectorAll("[data-hair-line]"));
    const hairMarks = Array.from(hairScheme.querySelectorAll("[data-hair-tag]"));
    const hairLabel = hairScheme.querySelector("[data-hair-label]");

    const hairLengthInfo = {
      corto: { name: "Corto", desc: "Hasta la nuca" },
      medio: { name: "Medio", desc: "Un poco más abajo de los hombros" },
      largo: { name: "Largo", desc: "Un poco más abajo de la tira del sostén" },
      "extra-largo": { name: "Extra Largo", desc: "Hasta la cadera o más abajo" }
    };

    const hairBounds = hairSegments.map((segment) => ({
      key: segment.dataset.hairLine,
      from: parseFloat(segment.style.getPropertyValue("--from")) || 0,
      to: parseFloat(segment.style.getPropertyValue("--to")) || 100
    }));

    const minHair = hairBounds.length ? hairBounds[0].from : 4;
    const maxHair = hairBounds.length ? hairBounds[hairBounds.length - 1].to : 100;
    let currentHairPos = 28;

    const updateHairLength = (position) => {
      if (!hairBounds.length) return;
      currentHairPos = Math.min(maxHair, Math.max(minHair, position));

      const active =
        hairBounds.find((bound) => currentHairPos < bound.to) || hairBounds[hairBounds.length - 1];
      const info = hairLengthInfo[active.key] || { name: active.key, desc: "" };

      if (hairHandle) {
        hairHandle.style.setProperty("--pos", `${currentHairPos.toFixed(2)}%`);
        hairHandle.setAttribute("aria-valuenow", String(Math.round(currentHairPos)));
        hairHandle.setAttribute("aria-valuetext", `${info.name}, ${info.desc}`);
      }

      hairSegments.forEach((segment) => {
        segment.classList.toggle("is-active", segment.dataset.hairLine === active.key);
      });

      hairMarks.forEach((mark) => {
        mark.classList.toggle("is-active", mark.dataset.hairTag === active.key);
      });

      if (hairLabel) {
        hairLabel.textContent = `Largo seleccionado: ${info.name} · ${info.desc}`;
      }

      hairScheme.dataset.hairLength = active.key;
    };

    if (hairBody && hairHandle) {
      const positionFromPointer = (event) => {
        const rect = hairBody.getBoundingClientRect();
        if (!rect.height) return currentHairPos;
        return ((event.clientY - rect.top) / rect.height) * 100;
      };

      let activePointer = null;

      hairBody.addEventListener("pointerdown", (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        activePointer = event.pointerId;
        hairScheme.classList.add("is-dragging");
        if (typeof hairBody.setPointerCapture === "function") {
          hairBody.setPointerCapture(event.pointerId);
        }
        hairHandle.focus({ preventScroll: true });
        updateHairLength(positionFromPointer(event));
        event.preventDefault();
      });

      hairBody.addEventListener("pointermove", (event) => {
        if (event.pointerId !== activePointer) return;
        updateHairLength(positionFromPointer(event));
      });

      const stopHairDrag = (event) => {
        if (event.pointerId !== activePointer) return;
        activePointer = null;
        hairScheme.classList.remove("is-dragging");
      };

      hairBody.addEventListener("pointerup", stopHairDrag);
      hairBody.addEventListener("pointercancel", stopHairDrag);

      hairHandle.addEventListener("keydown", (event) => {
        const step = event.shiftKey ? 10 : 2;
        let next = currentHairPos;
        if (event.key === "ArrowUp" || event.key === "ArrowRight") next -= step;
        else if (event.key === "ArrowDown" || event.key === "ArrowLeft") next += step;
        else if (event.key === "Home") next = minHair;
        else if (event.key === "End") next = maxHair;
        else return;
        event.preventDefault();
        updateHairLength(next);
      });
    }

    updateHairLength(currentHairPos);
  }

  const heroSection = document.querySelector(".hero");
  const whatsappFab = document.querySelector(".fab--wa");

  if (heroSection && whatsappFab) {
    if ("IntersectionObserver" in window) {
      const fabObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            whatsappFab.classList.toggle("is-visible", !entry.isIntersecting);
          });
        },
        { threshold: 0 }
      );

      fabObserver.observe(heroSection);
    } else {
      whatsappFab.classList.add("is-visible");
    }
  }

  const dialog = document.getElementById("location-dialog");
  const openers = document.querySelectorAll("[data-open-location]");
  let lastTrigger = null;

  if (dialog && typeof dialog.showModal === "function") {
    const mapFrame = dialog.querySelector("iframe[data-src]");

    const openLocation = (trigger) => {
      setNav(false);
      lastTrigger = trigger || document.activeElement;

      if (mapFrame && !mapFrame.getAttribute("src")) {
        mapFrame.setAttribute("src", mapFrame.dataset.src);
      }

      document.body.classList.add("modal-open");
      if (!dialog.open) dialog.showModal();
    };

    openers.forEach((opener) => {
      opener.addEventListener("click", () => openLocation(opener));
    });

    dialog.querySelectorAll("[data-close-location]").forEach((closer) => {
      closer.addEventListener("click", () => dialog.close());
    });

    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const outside =
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom;
      if (outside) dialog.close();
    });

    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    });
  }

  document.querySelectorAll("[data-year]").forEach((element) => {
    element.textContent = String(new Date().getFullYear());
  });
})();
