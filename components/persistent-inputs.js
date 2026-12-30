class PersistentInputs extends HTMLElement {
  static NAME = "persistent-inputs";

  /** Interval for detecting programmatic input changes (milliseconds). */
  static SYNC_INTERVAL = 500;

  static EVENTS = {
    /** Fired when the inputs have been restored from localStorage */
    RESTORED: "restored",
  };

  static ATTRS = {
    /** The key used to store the data in localStorage */
    STORAGE_KEY: "storage-key",
    /** Whether the component is disabled */
    DISABLED: "disabled",
  };

  static get observedAttributes() {
    return Object.freeze(Object.values(PersistentInputs.ATTRS));
  }

  constructor() {
    super();

    this.storageKey = PersistentInputs.NAME;
    this.observer = null;
    this.loadHandler = null;
    this.syncInterval = null;
    /** @type {string | null} */
    this.lastSaved = null;
    this.restored = false;
    this.active = false;

    this.handleInput = this.handleInput.bind(this);
    this.handleChange = this.handleChange.bind(this);
    this.restore = this.restore.bind(this);
  }

  connectedCallback() {
    this.storageKey =
      this.getAttribute(PersistentInputs.ATTRS.STORAGE_KEY) ||
      PersistentInputs.NAME;

    this.start();
  }

  disconnectedCallback() {
    this.stop();
  }

  /**
   * @param {string} name
   * @param {any} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this.isConnected) return;

    if (name === PersistentInputs.ATTRS.STORAGE_KEY) {
      this.stop();

      this.storageKey = newValue || PersistentInputs.NAME;

      this.restored = false;
      this.lastSaved = null;

      this.start();
      return;
    }

    if (name === PersistentInputs.ATTRS.DISABLED) {
      if (newValue !== null) {
        this.stop();
      } else {
        this.start();
      }
    }
  }

  start() {
    if (this.active || this.hasAttribute(PersistentInputs.ATTRS.DISABLED)) {
      return;
    }

    this.active = true;

    // Capture events across the entire document.
    document.addEventListener("input", this.handleInput, true);
    document.addEventListener("change", this.handleChange, true);

    // Watch for dynamically added input elements.
    this.observer = new MutationObserver(() => {
      if (this.restored) {
        this.restoreNewInputs();
      }
    });

    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // Periodically detect programmatic value changes.
    this.syncInterval = setInterval(() => {
      this.save();
    }, PersistentInputs.SYNC_INTERVAL);

    // Restore only after the page has completely loaded.
    if (this.restored) {
      this.restoreNewInputs();
      return;
    }

    if (document.readyState === "complete") {
      this.restore();
    } else {
      this.loadHandler = () => {
        this.loadHandler = null;
        this.restore();
      };

      window.addEventListener("load", this.loadHandler, {
        once: true,
      });
    }
  }

  stop() {
    this.active = false;

    document.removeEventListener("input", this.handleInput, true);
    document.removeEventListener("change", this.handleChange, true);

    this.observer?.disconnect();
    this.observer = null;

    if (this.syncInterval !== null) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    if (this.loadHandler) {
      window.removeEventListener("load", this.loadHandler);
      this.loadHandler = null;
    }
  }

  /** @returns {Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>} */
  getInputs() {
    return Array.from(document.querySelectorAll("input, textarea, select"))
      .filter(
        (element) =>
          element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement,
      )
      .filter((element) => {
        // File inputs cannot have their values restored.
        return !(element.type === "file");
      });
  }

  /**
   * Generate a stable identifier for a radio group.
   * Radio groups are scoped to their form owner.
   * @param {HTMLInputElement} element
   */
  getRadioGroupIdentifier(element) {
    const form = element.form;

    let formId = "document";

    if (form) {
      if (!form.id && !form.dataset.persistFormId) {
        form.dataset.persistFormId = "generated-" + crypto.randomUUID();
      }

      formId = form.id
        ? `id:${form.id}`
        : `custom:${form.dataset.persistFormId}`;
    }

    return `radio:${formId}:${element.name}`;
  }

  /**
   * @param {HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement} element
   */
  getIdentifier(element) {
    // Prefer explicit persistence identifiers.
    if (element.hasAttribute("data-persist-id")) {
      return `custom:${element.dataset.persistId}`;
    }

    // Radio buttons share one identifier per group.
    if (
      element instanceof HTMLInputElement &&
      element.type === "radio" &&
      element.name
    ) {
      return this.getRadioGroupIdentifier(element);
    }

    if (element.id) return `id:${element.id}`;

    if (element.name) {
      const elements = this.getInputs().filter(
        (el) =>
          el.name === element.name &&
          el.tagName === element.tagName &&
          !(el instanceof HTMLInputElement && el.type === "radio"),
      );

      if (elements.length === 1) {
        return `name:${element.name}`;
      }

      return `name:${element.name}:${elements.indexOf(element)}`;
    }

    // Assign a stable identifier to otherwise anonymous inputs.
    if (!element.dataset.persistId) {
      element.dataset.persistId = "generated-" + crypto.randomUUID();
    }

    return `custom:${element.dataset.persistId}`;
  }

  /**
   * @param {HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement} element
   */
  getValue(element) {
    if (element instanceof HTMLInputElement) {
      if (element.type === "checkbox" || element.type === "radio") {
        return element.checked;
      }
    }

    if (element instanceof HTMLSelectElement && element.multiple) {
      return Array.from(element.selectedOptions).map((option) => option.value);
    }

    return element.value;
  }

  /**
   * @param {HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement} element
   * @param {string | string[] | boolean | null} value
   */
  setValue(element, value) {
    if (element instanceof HTMLInputElement) {
      if (element.type === "checkbox") {
        element.checked = Boolean(value);
        return;
      }

      if (element.type === "radio") {
        element.checked = element.value === value;
        return;
      }
    }

    if (element instanceof HTMLSelectElement && element.multiple) {
      const selected = new Set(Array.isArray(value) ? value : []);

      Array.from(element.options).forEach((option) => {
        option.selected = selected.has(option.value);
      });

      return;
    }

    element.value = `${value ?? ""}`;
  }

  /**
   * Generate a serializable snapshot of all current inputs.
   */
  getData() {
    /** @type {Record<string, string[] | string | boolean | null>} */
    const data = Object.create(null);

    this.getInputs().forEach((element) => {
      const key = this.getIdentifier(element);

      if (
        element instanceof HTMLInputElement &&
        element.type === "radio" &&
        element.name
      ) {
        // Store the selected value once per radio group.
        if (!(key in data) || element.checked) {
          data[key] = element.checked ? element.value : (data[key] ?? null);
        }

        return;
      }

      data[key] = this.getValue(element);
    });

    return data;
  }

  /**
   * Serialize current input values.
   */
  serialize() {
    return JSON.stringify(this.getData());
  }

  save() {
    if (!this.restored || !this.active) return;

    try {
      const serialized = this.serialize();

      // Avoid unnecessary localStorage writes.
      if (serialized === this.lastSaved) return;

      localStorage.setItem(this.storageKey, serialized);

      this.lastSaved = serialized;
    } catch (error) {
      console.error(`${PersistentInputs.NAME}: Save failed`, error);
    }
  }

  restore() {
    if (this.restored || !this.active) return;

    try {
      const stored = localStorage.getItem(this.storageKey);
      const parsed = stored ? JSON.parse(stored) : {};

      const data =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? parsed
          : {};

      this.getInputs().forEach((element) => {
        const key = this.getIdentifier(element);

        if (Object.prototype.hasOwnProperty.call(data, key)) {
          this.setValue(element, data[key]);
        }

        // Mark even elements without stored values as processed.
        element.dataset.persistRestored = this.storageKey;
      });

      this.restored = true;
      this.lastSaved = this.serialize();

      this.dispatchEvent(
        new CustomEvent(PersistentInputs.EVENTS.RESTORED, {
          bubbles: true,
          detail: { count: this.getInputs().length },
        }),
      );
    } catch (error) {
      console.error(`${PersistentInputs.NAME}: Restore failed`, error);
      this.restored = true;
      this.lastSaved = null;
    }
  }

  restoreNewInputs() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      const parsed = stored ? JSON.parse(stored) : {};

      const data =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? parsed
          : {};

      this.getInputs().forEach((element) => {
        if (element.dataset.persistRestored === this.storageKey) {
          return;
        }

        const key = this.getIdentifier(element);

        if (Object.prototype.hasOwnProperty.call(data, key)) {
          this.setValue(element, data[key]);
        }

        element.dataset.persistRestored = this.storageKey;
      });
    } catch (error) {
      console.error(`${PersistentInputs.NAME}: Dynamic restore failed`, error);
    }
  }

  handleInput() {
    this.save();
  }

  handleChange() {
    this.save();
  }

  clear() {
    localStorage.removeItem(this.storageKey);

    // Prevent the synchronization interval from recreating cleared data.
    this.lastSaved = this.serialize();
  }
}

// Define the custom element.
customElements.define(PersistentInputs.NAME, PersistentInputs);
