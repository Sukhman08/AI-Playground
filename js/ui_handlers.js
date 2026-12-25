// js/ui_handlers.js
// Contains UI manipulation functions, event handlers, and UI state management.

const SEND_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>';
const STOP_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>';

const UiHandlers = {
    elements: {},
    config: {},
    settingsManager: {},
    apiService: {},

    clickedTooltip: null,
    hoveredTooltip: null,
    _currentProviderModelList: [],
    _lastModelStatusMessage: '',
    _isFetchingModels: false,
    _modelFetchRequestId: 0,
    _conversationHistory: [],
    _activeAbortController: null,
    _onBeforeProviderSwitch: null,
    _warnedDomPurifyMissing: false,

    init: function(uiElements, appConfig, settingsMgr, apiSvc) {
        this.elements = uiElements;
        this.config = appConfig;
        this.settingsManager = settingsMgr;
        this.apiService = apiSvc;
        this._conversationHistory = [];
        this._activeAbortController = null;
        this.initTheme();
        this.initApiParamsToggles();
        this.initStreamToggle();
        if (!this.elements.messageDisplayArea) {
            console.warn("messageDisplayArea not found during UiHandlers init. Chat functions may fail.");
        }
    },

    // --- Security / Hashing / Sanitization Helpers ---
    _hashForCacheKey: function(value) {
        // Non-reversible 53-bit cyrb53 hash so raw API keys never appear in sessionStorage keys.
        const str = String(value || '');
        let h1 = 0xdeadbeef ^ str.length;
        let h2 = 0x41c6ce57 ^ str.length;
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
        h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
        h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
    },

    _buildModelCacheKey: function(provider, apiUrl, apiKey) {
        const digest = this._hashForCacheKey(`${provider}\0${apiUrl || ''}\0${apiKey || ''}`);
        return `modelsCache_${provider}_${digest}`;
    },

    _escapeHtml: function(text) {
        return String(text ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    _sanitizeHtml: function(html) {
        if (typeof DOMPurify !== 'undefined' && typeof DOMPurify.sanitize === 'function') {
            return DOMPurify.sanitize(html, {
                USE_PROFILES: { html: true },
                FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
                FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur']
            });
        }
        return null;
    },

    // --- Theme & Dialogs ---
    setTheme: function(theme) {
        document.body.classList.remove('light-mode', 'dark-mode');
        const sunIcon = this.elements.themeToggleButton?.querySelector('.icon-sun');
        const moonIcon = this.elements.themeToggleButton?.querySelector('.icon-moon');
        if (theme === 'light') {
            document.body.classList.add('light-mode');
            if (sunIcon) sunIcon.style.display = 'none';
            if (moonIcon) moonIcon.style.display = 'inline-block';
        } else {
            document.body.classList.add('dark-mode');
            if (sunIcon) sunIcon.style.display = 'inline-block';
            if (moonIcon) moonIcon.style.display = 'none';
        }
        localStorage.setItem('theme', theme);
    },

    initTheme: function() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            this.setTheme(savedTheme);
        } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
            this.setTheme('light');
        } else {
            this.setTheme('dark');
        }
    },

    openSettingsDialog: function() {
        if (this.elements.settingsDialog) this.elements.settingsDialog.classList.add('active');
    },

    closeSettingsDialog: function() {
        if (this.elements.settingsDialog) this.elements.settingsDialog.classList.remove('active');
    },

    handleTabSwitch: function(clickedLink) {
        if (!clickedLink) return;
        const tabId = clickedLink.dataset.tab;
        this.elements.tabLinks?.forEach(l => l.classList.remove('active'));
        this.elements.tabContents?.forEach(c => c.classList.remove('active'));
        clickedLink.classList.add('active');
        const activeContent = document.getElementById(tabId);
        if (activeContent) activeContent.classList.add('active');
    },

    // --- Provider & Parameter Visibility ---
    toggleApiUrlField: function(providerValue) {
        if (!this.elements.apiUrlGroup) return;
        const providerUsesApiUrl = Boolean(
            this.config.DEFAULT_SETTINGS?.apiSettings?.[providerValue] &&
            Object.prototype.hasOwnProperty.call(this.config.DEFAULT_SETTINGS.apiSettings[providerValue], 'apiUrl')
        );
        this.elements.apiUrlGroup.style.display = providerUsesApiUrl ? 'block' : 'none';
    },

    updateParamSupportForProvider: function(providerValue) {
        const supportedMap = this.config.PROVIDER_SUPPORTED_PARAMS || window.PROVIDER_SUPPORTED_PARAMS || {};
        const allParams = Object.keys(this.config.DEFAULT_SETTINGS?.apiParameters || {});
        const supported = supportedMap[providerValue] || allParams;
        const unsupportedLabels = [];

        if (this.elements.apiParamsTab) {
            allParams.forEach(paramId => {
                const isSupported = supported.includes(paramId);
                const row = this.elements.apiParamsTab.querySelector(`.parameter-control[data-param-id="${paramId}"]`);
                const inputEl = this.elements.apiParamsTab.querySelector(`#${paramId}`);
                const toggleEl = this.elements.apiParamsTab.querySelector(`#enable-${paramId}`);

                if (row) {
                    row.classList.toggle('param-unsupported', !isSupported);
                    if (!isSupported) {
                        const labelEl = row.querySelector('label');
                        if (labelEl) unsupportedLabels.push(labelEl.textContent.replace(/:$/, '').trim());
                    }
                }
                if (toggleEl) {
                    if (!isSupported) {
                        toggleEl.dataset.unsupported = 'true';
                        toggleEl.disabled = true;
                        if (inputEl) inputEl.disabled = true;
                    } else {
                        delete toggleEl.dataset.unsupported;
                        toggleEl.disabled = false;
                        if (inputEl) inputEl.disabled = !toggleEl.checked;
                    }
                }
            });
        }

        const noteEl = this.elements.providerParamsNote ||
            (typeof document !== 'undefined' ? document.getElementById('provider-params-note') : null);
        if (noteEl) {
            if (unsupportedLabels.length > 0) {
                const providerOption = this.config.predefinedProviderOptions?.find(p => p.value === providerValue);
                const providerLabel = providerOption ? providerOption.text : providerValue;
                noteEl.textContent = `${providerLabel} does not support ${unsupportedLabels.join(' or ')} here; those controls are disabled and omitted from requests.`;
                noteEl.style.display = 'block';
            } else {
                noteEl.textContent = '';
                noteEl.style.display = 'none';
            }
        }
    },

    switchProvider: async function(newProviderValue) {
        const providerOptions = this.config.predefinedProviderOptions || [];
        const targetOption = providerOptions.find(p => p.value === newProviderValue);
        if (!targetOption) {
            console.warn(`Unknown provider "${newProviderValue}". Ignoring switch.`);
            return;
        }

        const previousProvider = window.currentSelectedProviderValue;
        if (previousProvider === newProviderValue) {
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
            if (this.elements.customProviderSelect) this.elements.customProviderSelect.classList.remove('open');
            return;
        }

        // Cancel any queued debounced credential fetch from the previous provider
        if (typeof this._onBeforeProviderSwitch === 'function') {
            this._onBeforeProviderSwitch();
        }

        // 1. Save Provider A's current inputs, model, and parameters FIRST while A is still active
        const savedSettings = this.settingsManager.getCurrentSettings(this.elements);
        savedSettings.lastActiveProvider = newProviderValue;
        this.settingsManager.saveSettings(savedSettings);

        // 2. Now switch active provider to Provider B
        window.currentSelectedProviderValue = newProviderValue;

        // 3. Load Provider B's saved values into the inputs before fetching models
        const defaultB = JSON.parse(JSON.stringify(
            this.config.DEFAULT_SETTINGS?.apiSettings?.[newProviderValue] || { apiKey: '', selectedModelValue: null }
        ));
        const savedB = savedSettings.apiSettings?.[newProviderValue] || {};
        const nextProviderSettings = {
            ...defaultB,
            ...savedB
        };

        if (this.elements.apiKeyInput) {
            this.elements.apiKeyInput.value = nextProviderSettings.apiKey || '';
        }
        if (this.elements.apiUrlInput) {
            this.elements.apiUrlInput.value = Object.prototype.hasOwnProperty.call(defaultB, 'apiUrl')
                ? (nextProviderSettings.apiUrl ?? defaultB.apiUrl ?? '')
                : '';
        }
        window.currentSelectedModelValue = nextProviderSettings.selectedModelValue ?? null;

        if (this.elements.embeddedModelSearchInput) {
            this.elements.embeddedModelSearchInput.value = '';
        }
        if (this.elements.selectedProviderNameSpan) {
            this.elements.selectedProviderNameSpan.textContent = targetOption.text;
        }
        if (this.elements.selectedModelNameSpan) {
            this.elements.selectedModelNameSpan.textContent = window.currentSelectedModelValue
                ? `Saved: ${String(window.currentSelectedModelValue).substring(0, 20)}...`
                : (this.config.predefinedModelOptions?.[0]?.text || 'Select a model...');
        }

        this.toggleApiUrlField(newProviderValue);
        this.updateParamSupportForProvider(newProviderValue);
        this.populateProviderOptions();
        if (this.elements.customProviderSelect) {
            this.elements.customProviderSelect.classList.remove('open');
        }

        // 4. Now fetch models using Provider B's credentials
        try {
            await this.fetchAndPopulateModels(false);
        } catch (err) {
            console.error("Error fetching models after provider change:", err);
        }
    },

    populateProviderOptions: function() {
        if (!this.elements.providerOptionsList) return;
        this.elements.providerOptionsList.innerHTML = '';
        this.config.predefinedProviderOptions.forEach(option => {
            const li = document.createElement('li');
            li.textContent = option.text;
            li.dataset.value = option.value;
            if (option.value === window.currentSelectedProviderValue) li.classList.add('selected-option');

            li.addEventListener('click', () => {
                this.switchProvider(option.value);
            });
            this.elements.providerOptionsList.appendChild(li);
        });
    },

    toggleProviderDropdown: function(event) {
        event.stopPropagation();
        if (this.elements.customModelSelect?.classList.contains('open')) this.elements.customModelSelect.classList.remove('open');
        if (this.elements.customProviderSelect) {
            this.elements.customProviderSelect.classList.toggle('open');
            if (this.elements.customProviderSelect.classList.contains('open')) this.populateProviderOptions();
        }
    },

    // --- Model Dropdown ---
    updateModelDropdownOnCredentialError: function(message) {
        const displayMessage = (typeof message === 'string' && message.trim())
            ? message.trim()
            : 'API credentials required.';

        // Invalidate any in-flight fetch so an old response won't overwrite this status
        this._modelFetchRequestId++;
        this._isFetchingModels = false;
        this._currentProviderModelList = [];
        this._lastModelStatusMessage = displayMessage;

        if (this.elements.modelOptionsList) {
            this.elements.modelOptionsList.innerHTML = '';
            this.elements.modelOptionsList.style.display = 'none';
        }
        if (this.elements.embeddedModelSearchInput) {
            this.elements.embeddedModelSearchInput.value = '';
            this.elements.embeddedModelSearchInput.style.display = 'none';
        }
        if (this.elements.modelEmptyMessage) {
            this.elements.modelEmptyMessage.textContent = displayMessage;
            this.elements.modelEmptyMessage.style.display = 'block';
        }
        if (this.elements.selectedModelNameSpan) {
            this.elements.selectedModelNameSpan.textContent = displayMessage;
        }
    },

    showModelLoading: function(isLoading, message = 'Loading models...') {
        if (!this.elements.modelOptionsList || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput || !this.elements.selectedModelNameSpan) {
            return;
        }
        if (isLoading) {
            this._lastModelStatusMessage = message;
            this.elements.selectedModelNameSpan.textContent = message;
            this.elements.modelOptionsList.innerHTML = '';
            this.elements.modelEmptyMessage.textContent = message;
            this.elements.modelEmptyMessage.style.display = 'block';
            this.elements.embeddedModelSearchInput.style.display = 'none';
            this.elements.modelOptionsList.style.display = 'none';
        } else {
            this.elements.embeddedModelSearchInput.style.display = 'block';
            this.elements.modelOptionsList.style.display = 'block';
        }
    },

    populateModelOptions: function(modelsToDisplay) {
        if (!this.elements.modelOptionsList || !this.elements.selectedModelNameSpan || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput) {
            return;
        }
        if (modelsToDisplay !== undefined) {
            this._currentProviderModelList = modelsToDisplay || [];
        }
        const searchTerm = (this.elements.embeddedModelSearchInput.value || '').toLowerCase();
        const filteredModels = this._currentProviderModelList.filter(model =>
            model.text.toLowerCase().includes(searchTerm)
        );

        this.elements.modelOptionsList.innerHTML = '';
        if (filteredModels.length === 0) {
            const emptyMsg = this._currentProviderModelList.length === 0
                ? (this._lastModelStatusMessage || 'No models available for this provider.')
                : 'No models match your search.';
            this.elements.modelEmptyMessage.textContent = emptyMsg;
            this.elements.modelEmptyMessage.style.display = 'block';
        } else {
            this.elements.modelEmptyMessage.style.display = 'none';
            filteredModels.forEach(model => {
                const li = document.createElement('li');
                li.textContent = model.text;
                li.dataset.value = model.id;
                if (model.id === window.currentSelectedModelValue) li.classList.add('selected-option');
                li.addEventListener('click', () => {
                    if (this.elements.selectedModelNameSpan) {
                        this.elements.selectedModelNameSpan.textContent = model.text;
                    }
                    if (window.currentSelectedModelValue !== model.id) {
                        window.currentSelectedModelValue = model.id;
                        this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                    }
                    this.populateModelOptions();
                    if (this.elements.customModelSelect) this.elements.customModelSelect.classList.remove('open');
                });
                this.elements.modelOptionsList.appendChild(li);
            });
        }

        const trulySelectedModel = this._currentProviderModelList.find(m => m.id === window.currentSelectedModelValue);
        if (trulySelectedModel) {
            this.elements.selectedModelNameSpan.textContent = trulySelectedModel.text;
        } else if (this._currentProviderModelList.length === 0 && this._lastModelStatusMessage) {
            this.elements.selectedModelNameSpan.textContent = this._lastModelStatusMessage;
        } else if (window.currentSelectedModelValue) {
            this.elements.selectedModelNameSpan.textContent = `Saved: ${String(window.currentSelectedModelValue).substring(0, 20)}...`;
        } else {
            this.elements.selectedModelNameSpan.textContent = this.config.predefinedModelOptions?.[0]?.text || 'Select a model...';
        }
    },

    filterModelOptions: function() {
        this.populateModelOptions();
    },

    toggleModelDropdown: function(event) {
        event.stopPropagation();
        if (this.elements.customProviderSelect?.classList.contains('open')) this.elements.customProviderSelect.classList.remove('open');
        if (this.elements.customModelSelect) {
            this.elements.customModelSelect.classList.toggle('open');
            if (this.elements.customModelSelect.classList.contains('open')) {
                if (this._currentProviderModelList.length > 0) {
                    this.filterModelOptions();
                    if (this.elements.embeddedModelSearchInput) this.elements.embeddedModelSearchInput.focus();
                }
            }
        }
    },

    // --- Tooltips & Controls ---
    removeTooltip: function(tooltipElement, isClickRemoval) {
        if (tooltipElement) {
            tooltipElement.classList.remove('visible');
            setTimeout(() => {
                if (tooltipElement && tooltipElement.parentElement && !tooltipElement.classList.contains('visible')) {
                    tooltipElement.remove();
                }
            }, 200);
            if (isClickRemoval && tooltipElement === this.clickedTooltip) this.clickedTooltip = null;
            if (!isClickRemoval && tooltipElement === this.hoveredTooltip) this.hoveredTooltip = null;
        }
    },

    showTooltip: function(icon, isClick) {
        const paramId = icon.dataset.paramId;
        const description = this.config.API_PARAM_DESCRIPTIONS[paramId];
        if (!description) return;
        if (isClick && this.clickedTooltip && this.clickedTooltip.dataset.tooltipFor === paramId) {
            this.removeTooltip(this.clickedTooltip, true);
            return;
        }
        if (this.clickedTooltip) this.removeTooltip(this.clickedTooltip, true);
        if (this.hoveredTooltip) this.removeTooltip(this.hoveredTooltip, false);
        const tooltip = document.createElement('div');
        tooltip.className = 'param-tooltip';
        tooltip.textContent = description;
        tooltip.dataset.tooltipFor = paramId;
        document.body.appendChild(tooltip);
        const iconRect = icon.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        let top = iconRect.top - tooltipRect.height - 10;
        let left = iconRect.left + (iconRect.width / 2) - (tooltipRect.width / 2);
        if (left < 10) left = 10;
        if (left + tooltipRect.width > window.innerWidth - 10) left = window.innerWidth - tooltipRect.width - 10;
        if (top < 10) top = iconRect.bottom + 10;
        tooltip.style.top = `${top + window.scrollY}px`;
        tooltip.style.left = `${left + window.scrollX}px`;
        setTimeout(() => tooltip.classList.add('visible'), 10);
        if (isClick) this.clickedTooltip = tooltip; else this.hoveredTooltip = tooltip;
    },

    initApiParamsToggles: function() {
        if (this.elements.apiParamsTab) {
            const toggleSwitches = this.elements.apiParamsTab.querySelectorAll('.toggle-switch input[type="checkbox"]');
            toggleSwitches.forEach(checkbox => {
                checkbox.addEventListener('change', () => {
                    const controlledInputId = checkbox.dataset.controlsInput;
                    const controlledInput = document.getElementById(controlledInputId);
                    if (controlledInput) controlledInput.disabled = !checkbox.checked;
                    this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                });
            });
        }
    },

    initStreamToggle: function() {
        if (!this.elements.streamToggleCheckbox) return;
        this.elements.streamToggleCheckbox.addEventListener('change', () => {
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
        });
    },

    applySettingsToDOM: function(settingsToApply) {
        let activeProviderId = settingsToApply.lastActiveProvider || this.config.DEFAULT_SETTINGS.lastActiveProvider;
        if (!this.config.predefinedProviderOptions.some(p => p.value === activeProviderId)) {
            activeProviderId = this.config.DEFAULT_SETTINGS.lastActiveProvider;
        }
        window.currentSelectedProviderValue = activeProviderId;

        const defaultProviderSettings = JSON.parse(JSON.stringify(
            this.config.DEFAULT_SETTINGS.apiSettings[activeProviderId] || { apiKey: '', selectedModelValue: null }
        ));
        const loadedProviderSettings = settingsToApply.apiSettings?.[activeProviderId] || {};
        const currentProviderApiSettings = {
            ...defaultProviderSettings,
            ...loadedProviderSettings
        };

        if (this.elements.apiKeyInput) {
            this.elements.apiKeyInput.value = currentProviderApiSettings.apiKey || '';
        }
        if (this.elements.apiUrlInput) {
            this.elements.apiUrlInput.value = Object.prototype.hasOwnProperty.call(defaultProviderSettings, 'apiUrl')
                ? (currentProviderApiSettings.apiUrl ?? defaultProviderSettings.apiUrl ?? '')
                : '';
        }

        this.toggleApiUrlField(activeProviderId);
        window.currentSelectedModelValue = currentProviderApiSettings.selectedModelValue ?? null;

        if (this.elements.selectedProviderNameSpan) {
            const providerOption = this.config.predefinedProviderOptions.find(p => p.value === activeProviderId);
            this.elements.selectedProviderNameSpan.textContent = providerOption ? providerOption.text : 'Select Provider';
        }
        this.populateProviderOptions();

        if (this.elements.selectedModelNameSpan) {
            if (window.currentSelectedModelValue) {
                this.elements.selectedModelNameSpan.textContent = `Saved: ${String(window.currentSelectedModelValue).substring(0, 20)}...`;
            } else {
                this.elements.selectedModelNameSpan.textContent = this.config.predefinedModelOptions?.[0]?.text || 'Select a model...';
            }
        }
        if (this.elements.streamToggleCheckbox) {
            this.elements.streamToggleCheckbox.checked = Object.prototype.hasOwnProperty.call(settingsToApply, 'enableStreaming')
                ? Boolean(settingsToApply.enableStreaming)
                : this.config.DEFAULT_SETTINGS.enableStreaming;
        }
        const apiParametersToApply = settingsToApply.apiParameters || this.config.DEFAULT_SETTINGS.apiParameters;
        if (apiParametersToApply && this.elements.apiParamsTab) {
            for (const paramId in this.config.DEFAULT_SETTINGS.apiParameters) {
                const paramSettings = apiParametersToApply[paramId] || this.config.DEFAULT_SETTINGS.apiParameters[paramId];
                const inputElement = this.elements.apiParamsTab.querySelector(`#${paramId}`);
                const toggleCheckbox = this.elements.apiParamsTab.querySelector(`#enable-${paramId}`);
                if (inputElement) inputElement.value = paramSettings.value;
                if (toggleCheckbox) {
                    toggleCheckbox.checked = Boolean(paramSettings.enabled);
                    if (inputElement) inputElement.disabled = !toggleCheckbox.checked;
                }
            }
        }
        this.updateParamSupportForProvider(activeProviderId);
    },

    adjustTextareaHeight: function(textarea) {
        if (!textarea) return;
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
        if (textarea.scrollHeight > 200) {
            textarea.style.height = '200px';
            textarea.style.overflowY = 'auto';
        } else {
            textarea.style.overflowY = 'hidden';
        }
    },

    fetchAndPopulateModels: async function(bypassCache = false) {
        const requestId = ++this._modelFetchRequestId;
        this._isFetchingModels = true;

        const provider = window.currentSelectedProviderValue;
        const apiKey = this.elements.apiKeyInput?.value.trim() || '';
        const apiUrl = this.elements.apiUrlInput?.value.trim() || '';

        let errorMessage = '';
        let canFetch = true;
        if (provider === 'openai') {
            if (!apiKey || !apiUrl) {
                errorMessage = "API key and URL required for OpenAI models.";
                canFetch = false;
            }
        } else if (provider === 'googleai') {
            if (!apiKey) {
                errorMessage = "API key required for Google AI models.";
                canFetch = false;
            }
        } else {
            errorMessage = `Provider "${provider || 'None'}" not supported.`;
            canFetch = false;
        }

        if (!canFetch) {
            this.updateModelDropdownOnCredentialError(errorMessage);
            return;
        }

        this.showModelLoading(true, "Loading models...");
        const cacheKey = this._buildModelCacheKey(provider, apiUrl, apiKey);

        if (!bypassCache) {
            try {
                const cachedModelsData = sessionStorage.getItem(cacheKey);
                if (cachedModelsData) {
                    const parsedData = JSON.parse(cachedModelsData);
                    if (parsedData && Array.isArray(parsedData.models)) {
                        if (requestId !== this._modelFetchRequestId || window.currentSelectedProviderValue !== provider) {
                            return;
                        }
                        this._lastModelStatusMessage = parsedData.models.length === 0 ? 'No models available for this provider.' : '';
                        this._currentProviderModelList = parsedData.models;
                        const savedModelValue = window.currentSelectedModelValue;
                        let modelToSelect = null;
                        if (savedModelValue && this._currentProviderModelList.some(m => m.id === savedModelValue)) {
                            modelToSelect = savedModelValue;
                        } else if (this._currentProviderModelList.length > 0) {
                            modelToSelect = this._currentProviderModelList[0].id;
                        }
                        window.currentSelectedModelValue = modelToSelect;
                        this.showModelLoading(false);
                        this.populateModelOptions();
                        this._isFetchingModels = false;
                        if (this.settingsManager && savedModelValue !== window.currentSelectedModelValue) {
                            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                        }
                        return;
                    }
                    sessionStorage.removeItem(cacheKey);
                }
            } catch (e) {
                console.error("Error reading from model cache.");
                try { sessionStorage.removeItem(cacheKey); } catch (_) { /* ignore */ }
            }
        }

        let apiResult = { models: [], error: `Model fetching not supported for provider: ${provider || 'None'}.` };
        try {
            if (provider === 'openai') {
                apiResult = await this.apiService.fetchOpenAIModels(apiKey, apiUrl);
            } else if (provider === 'googleai') {
                apiResult = await this.apiService.fetchGoogleAIModels(apiKey);
            }
        } catch (error) {
            apiResult = { models: [], error: error.message || "Failed to call model API." };
        }

        // Ignore stale responses if the user switched providers or triggered a newer fetch
        if (requestId !== this._modelFetchRequestId || window.currentSelectedProviderValue !== provider) {
            return;
        }

        this._isFetchingModels = false;
        this._currentProviderModelList = apiResult.models || [];
        let modelSelectionChanged = false;
        const previouslySelectedValue = window.currentSelectedModelValue;

        if (apiResult.error) {
            this.updateModelDropdownOnCredentialError(apiResult.error);
            if (previouslySelectedValue !== null) {
                window.currentSelectedModelValue = null;
                modelSelectionChanged = true;
            }
        } else {
            this._lastModelStatusMessage = this._currentProviderModelList.length === 0
                ? 'No models available for this provider.'
                : '';
            try {
                sessionStorage.setItem(cacheKey, JSON.stringify({
                    models: this._currentProviderModelList,
                    timestamp: Date.now()
                }));
            } catch (e) {
                console.error("Error saving models to cache.");
            }
            const selectionFound = this._currentProviderModelList.some(m => m.id === previouslySelectedValue);
            if (!selectionFound) {
                if (this._currentProviderModelList.length > 0 && this._currentProviderModelList[0].id !== "") {
                    window.currentSelectedModelValue = this._currentProviderModelList[0].id;
                    modelSelectionChanged = true;
                } else {
                    window.currentSelectedModelValue = null;
                    if (previouslySelectedValue !== null) modelSelectionChanged = true;
                }
            }
            this.showModelLoading(false);
            this.populateModelOptions();
        }

        if (modelSelectionChanged) {
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
        }
    },

    // --- Chat UI Message Handling ---
    _createMessageElement: function(sender) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message');
        messageDiv.classList.add(sender === 'user' ? 'user-message' : 'ai-message');
        if (sender === 'system' || sender === 'error') {
            messageDiv.classList.remove('ai-message');
            messageDiv.classList.add('system-message');
            if (sender === 'error') messageDiv.classList.add('error-message-chat');
        }
        return messageDiv;
    },

    _renderMarkdown: function(markdownContent) {
        const text = String(markdownContent ?? '');
        if (typeof marked === 'undefined' || typeof marked.parse !== 'function') {
            return this._escapeHtml(text);
        }
        const parsedHtml = marked.parse(text.trim());
        const sanitized = this._sanitizeHtml(parsedHtml);
        if (sanitized !== null) {
            return sanitized;
        }
        if (!this._warnedDomPurifyMissing) {
            console.warn("DOMPurify is not loaded. Falling back to escaped plain text for safety.");
            this._warnedDomPurifyMissing = true;
        }
        return this._escapeHtml(text);
    },

    displayMessage: function(content, sender, messageId = null, options = {}) {
        if (!this.elements.messageDisplayArea) {
            return null;
        }
        const { skipHistory = false } = options;
        let messageElement;
        let contentWrapper;
        let isNewMessage = false;

        if (messageId && (messageElement = document.getElementById(messageId))) {
            contentWrapper = messageElement.querySelector('.message-content');
            if (!contentWrapper) return messageElement;
        } else {
            isNewMessage = true;
            messageElement = this._createMessageElement(sender);
            if (messageId) messageElement.id = messageId;
            contentWrapper = document.createElement('div');
            contentWrapper.className = 'message-content';
            messageElement.appendChild(contentWrapper);
        }

        const loadingDots = contentWrapper.querySelector('.loading-dots');
        if (loadingDots) loadingDots.remove();

        if (sender === 'user' || sender === 'error' || sender === 'system') {
            contentWrapper.textContent = content;
        } else {
            contentWrapper.innerHTML = this._renderMarkdown(content);
        }

        if (messageElement.dataset && (sender === 'user' || sender === 'ai')) {
            messageElement.dataset.rawContent = String(content);
        }

        if (isNewMessage) {
            const timestamp = document.createElement('span');
            timestamp.className = 'timestamp';
            timestamp.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            messageElement.appendChild(timestamp);
            this.elements.messageDisplayArea.appendChild(messageElement);
        } else if (sender === 'ai' && !skipHistory && !messageElement.querySelector('.timestamp')) {
            const timestamp = document.createElement('span');
            timestamp.className = 'timestamp';
            timestamp.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            messageElement.appendChild(timestamp);
        }

        if (!skipHistory && (sender === 'user' || sender === 'ai') && String(content).trim()) {
            this._conversationHistory.push({
                role: sender === 'ai' ? 'assistant' : 'user',
                content: String(content).trim()
            });
        }

        this.elements.messageDisplayArea.scrollTop = this.elements.messageDisplayArea.scrollHeight;
        return messageElement;
    },

    addUserMessageToChat: function(messageText) {
        const trimmed = String(messageText || '').trim();
        if (!trimmed || !this.elements.messageDisplayArea) return;
        this.displayMessage(trimmed, 'user');
    },

    addAiResponsePlaceholder: function() {
        if (!this.elements.messageDisplayArea) return null;
        const placeholderId = `ai-msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const messageElement = this._createMessageElement('ai');
        messageElement.id = placeholderId;
        const contentWrapper = document.createElement('div');
        contentWrapper.className = 'message-content';
        contentWrapper.innerHTML = '<span class="loading-dots"><span>.</span><span>.</span><span>.</span></span>';
        messageElement.appendChild(contentWrapper);
        this.elements.messageDisplayArea.appendChild(messageElement);
        this.elements.messageDisplayArea.scrollTop = this.elements.messageDisplayArea.scrollHeight;
        return messageElement;
    },

    displayErrorMessageInChat: function(errorMessageText) {
        this.displayMessage(`Error: ${errorMessageText}`, 'error', null, { skipHistory: true });
    },

    displaySystemMessageInChat: function(text) {
        this.displayMessage(text, 'system', null, { skipHistory: true });
    },

    clearChat: function() {
        this.abortActiveRequest();
        this._conversationHistory = [];
        if (this.elements.messageDisplayArea) {
            this.elements.messageDisplayArea.innerHTML = '';
        }
    },

    _setSendButtonState: function(isGenerating) {
        const btn = this.elements.sendButton;
        if (!btn) return;
        if (isGenerating) {
            btn.classList.add('stop-mode');
            btn.title = 'Stop generation';
            btn.setAttribute('aria-label', 'Stop generation');
            btn.innerHTML = STOP_ICON_SVG;
        } else {
            btn.classList.remove('stop-mode');
            btn.title = 'Send message';
            btn.setAttribute('aria-label', 'Send message');
            btn.innerHTML = SEND_ICON_SVG;
        }
    },

    abortActiveRequest: function() {
        if (this._activeAbortController) {
            this._activeAbortController.abort();
        }
    },

    _getMessageHistoryFromDOM: function(limit = 10) {
        const history = [];
        if (!this.elements.messageDisplayArea) return history;

        const messages = this.elements.messageDisplayArea.querySelectorAll('.message');
        for (let i = 0; i < messages.length; i++) {
            const msgElement = messages[i];
            if (msgElement.classList.contains('system-message') || msgElement.classList.contains('error-message-chat')) {
                continue;
            }
            if (!msgElement.classList.contains('user-message') && !msgElement.classList.contains('ai-message')) {
                continue;
            }
            if (msgElement.id && msgElement.id.startsWith('ai-msg-') && msgElement.querySelector('.loading-dots')) {
                continue;
            }
            const contentWrapper = msgElement.querySelector('.message-content');
            const rawText = msgElement.dataset?.rawContent ?? contentWrapper?.textContent ?? '';
            if (rawText.trim()) {
                history.push({
                    role: msgElement.classList.contains('ai-message') ? 'assistant' : 'user',
                    content: rawText.trim()
                });
            }
        }
        return history.slice(-limit);
    },

    _getMessageHistory: function(limit = 10) {
        if (this._conversationHistory.length > 0) {
            return this._conversationHistory.slice(-limit).map(entry => ({
                role: entry.role,
                content: entry.content
            }));
        }
        return this._getMessageHistoryFromDOM(limit);
    },

    handleSendMessage: async function() {
        if (this._activeAbortController) {
            this.abortActiveRequest();
            return;
        }

        if (!this.elements.messageInput || !this.settingsManager || !this.apiService) {
            this.displayErrorMessageInChat("Application error: Cannot send message. Required components missing.");
            return;
        }

        const messageText = this.elements.messageInput.value.trim();
        if (!messageText) return;

        this.addUserMessageToChat(messageText);
        this.elements.messageInput.value = '';
        this.adjustTextareaHeight(this.elements.messageInput);

        const aiPlaceholderElement = this.addAiResponsePlaceholder();
        if (!aiPlaceholderElement) {
            this.displayErrorMessageInChat("Application error: Could not create AI response placeholder.");
            return;
        }

        const currentSettingsObject = this.settingsManager.getCurrentSettings(this.elements);
        const provider = currentSettingsObject.lastActiveProvider;
        const messageHistory = this._getMessageHistory(10);

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        this._activeAbortController = controller;
        this._setSendButtonState(true);

        try {
            const result = await this.apiService.sendMessage(
                provider,
                currentSettingsObject,
                messageHistory,
                {
                    signal: controller?.signal,
                    onChunk: (_delta, fullText) => {
                        this.displayMessage(fullText, 'ai', aiPlaceholderElement.id, { skipHistory: true });
                    }
                }
            );

            if (!result) throw new Error("API service returned an undefined result.");

            if (result.aborted) {
                if (result.partial && result.content) {
                    this.displayMessage(result.content, 'ai', aiPlaceholderElement.id);
                } else {
                    aiPlaceholderElement.remove();
                }
                this.displaySystemMessageInChat("Generation stopped.");
            } else if (result.error) {
                if (result.partial && result.content) {
                    this.displayMessage(result.content, 'ai', aiPlaceholderElement.id);
                } else {
                    aiPlaceholderElement.remove();
                }
                this.displayErrorMessageInChat(result.error);
            } else if (result.content !== null && typeof result.content !== 'undefined') {
                this.displayMessage(result.content, 'ai', aiPlaceholderElement.id);
            } else {
                aiPlaceholderElement.remove();
                this.displayErrorMessageInChat("Received no content from the AI.");
            }
        } catch (e) {
            console.error("Error in handleSendMessage:", e.message);
            if (aiPlaceholderElement && aiPlaceholderElement.parentElement) {
                aiPlaceholderElement.remove();
            }
            this.displayErrorMessageInChat(`Client-side error: ${e.message}`);
        } finally {
            if (this._activeAbortController === controller) {
                this._activeAbortController = null;
                this._setSendButtonState(false);
            }
        }
    }
};

window.UiHandlers = UiHandlers;
