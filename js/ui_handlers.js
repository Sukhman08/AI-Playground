// js/ui_handlers.js
// Contains UI manipulation functions, event handlers, and UI state management.

const UiHandlers = {
    elements: {},
    config: {},
    settingsManager: {},
    apiService: {},

    clickedTooltip: null,
    hoveredTooltip: null,
    _currentProviderModelList: [],
    _isFetchingModels: false,

    init: function(uiElements, appConfig, settingsMgr, apiSvc) {
        this.elements = uiElements;
        this.config = appConfig;
        this.settingsManager = settingsMgr;
        this.apiService = apiSvc;
        this.initTheme();
        this.initApiParamsToggles();
    },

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
        if (savedTheme) this.setTheme(savedTheme);
        else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) this.setTheme('dark');
        else this.setTheme('dark');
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

    toggleApiUrlField: function(providerValue) {
        if (this.elements.apiUrlGroup) {
            this.elements.apiUrlGroup.style.display = (providerValue === 'openai') ? 'block' : 'none';
        } else console.error('apiUrlGroup not found for toggleApiUrlField');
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
                if (this.elements.selectedProviderNameSpan) this.elements.selectedProviderNameSpan.textContent = option.text;
                const providerChanged = window.currentSelectedProviderValue !== option.value;
                window.currentSelectedProviderValue = option.value;

                this.populateProviderOptions();
                if (this.elements.customProviderSelect) this.elements.customProviderSelect.classList.remove('open');

                if (providerChanged) {
                    this.toggleApiUrlField(window.currentSelectedProviderValue);
                    this.fetchAndPopulateModels(true).then(() => { // bypassCache = true for provider change
                        this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                    }).catch(err => console.error("Error fetching models after provider change:", err));
                } else {
                    this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                }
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

    showModelLoading: function(isLoading, message = 'Loading models...') {
        if (!this.elements.modelOptionsPanel || !this.elements.modelOptionsList || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput || !this.elements.selectedModelNameSpan) {
            console.warn("Model dropdown elements not found for showModelLoading");
            return;
        }
        if (isLoading) {
            this.elements.selectedModelNameSpan.textContent = message;
            this.elements.modelOptionsList.innerHTML = '';
            this.elements.modelEmptyMessage.textContent = message;
            this.elements.modelEmptyMessage.style.display = 'block';
            this.elements.embeddedModelSearchInput.style.display = 'none';
            this.elements.modelOptionsList.style.display = 'none';
        } else {
            this.elements.embeddedModelSearchInput.style.display = 'block';
            this.elements.modelOptionsList.style.display = 'block';
            // modelEmptyMessage display is handled by populateModelOptions based on content
        }
    },

    populateModelOptions: function(modelsToDisplay) {
        if (!this.elements.modelOptionsList || !this.elements.selectedModelNameSpan || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput) {
            console.error("Model dropdown UI elements not found for populateModelOptions.");
            return;
        }

        if (modelsToDisplay !== undefined) {
            this._currentProviderModelList = modelsToDisplay || [];
        }

        const searchTerm = this.elements.embeddedModelSearchInput.value.toLowerCase();
        const filteredModels = this._currentProviderModelList.filter(model =>
            model.text.toLowerCase().includes(searchTerm)
        );

        this.elements.modelOptionsList.innerHTML = '';

        if (filteredModels.length === 0) {
            this.elements.modelEmptyMessage.textContent = this._currentProviderModelList.length === 0 ?
                (this.elements.modelEmptyMessage.textContent || 'No models available for this provider.') :
                'No models match your search.';
            this.elements.modelEmptyMessage.style.display = 'block';
        } else {
            this.elements.modelEmptyMessage.style.display = 'none';
            filteredModels.forEach(model => {
                const li = document.createElement('li');
                li.textContent = model.text;
                li.dataset.value = model.id;

                if (model.id === window.currentSelectedModelValue) li.classList.add('selected-option');

                li.addEventListener('click', () => {
                    if (this.elements.selectedModelNameSpan) this.elements.selectedModelNameSpan.textContent = model.text;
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
        } else if (this.elements.modelEmptyMessage.style.display === 'block' && this.elements.modelEmptyMessage.textContent !== 'No models match your search.') {
            this.elements.selectedModelNameSpan.textContent = this.elements.modelEmptyMessage.textContent.includes("Loading") ? "Loading..." : (this.elements.modelEmptyMessage.textContent.includes("required") || this.elements.modelEmptyMessage.textContent.includes("Error")) ? "N/A" : "No models";
        } else if (!window.currentSelectedModelValue && this._currentProviderModelList.length > 0) {
            this.elements.selectedModelNameSpan.textContent = this.config.predefinedModelOptions[0]?.text || "Select a model...";
        } else if (window.currentSelectedModelValue) {
             this.elements.selectedModelNameSpan.textContent = `Saved: ${String(window.currentSelectedModelValue).substring(0,20)}...`;
        } else {
            this.elements.selectedModelNameSpan.textContent = this.config.predefinedModelOptions[0]?.text || "Select a model...";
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
                this.filterModelOptions();
                if(this.elements.embeddedModelSearchInput) this.elements.embeddedModelSearchInput.focus();
            }
        }
    },

    removeTooltip: function(tooltipElement, isClickRemoval) { /* ... as before ... */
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
    showTooltip: function(icon, isClick) { /* ... as before ... */
        const paramId = icon.dataset.paramId;
        const description = this.config.API_PARAM_DESCRIPTIONS[paramId];
        if (!description) return;
        if (isClick && this.clickedTooltip && this.clickedTooltip.dataset.tooltipFor === paramId) { this.removeTooltip(this.clickedTooltip, true); return; }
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

    applySettingsToDOM: function(settingsToApply) {
        console.log("UiHandlers: Applying settings to DOM...", settingsToApply);
        const { apiSettings, apiParameters } = settingsToApply;

        if (this.elements.selectedProviderNameSpan && this.elements.providerOptionsList && this.elements.customProviderSelect) {
            window.currentSelectedProviderValue = apiSettings.provider || this.config.DEFAULT_SETTINGS.apiSettings.provider;
            const providerOption = this.config.predefinedProviderOptions.find(p => p.value === window.currentSelectedProviderValue);
            if (providerOption) {
                this.elements.selectedProviderNameSpan.textContent = providerOption.text;
            } else {
                window.currentSelectedProviderValue = this.config.DEFAULT_SETTINGS.apiSettings.provider;
                const defaultProvider = this.config.predefinedProviderOptions.find(p => p.value === window.currentSelectedProviderValue);
                this.elements.selectedProviderNameSpan.textContent = defaultProvider ? defaultProvider.text : 'Select Provider';
            }
            this.populateProviderOptions();
            this.toggleApiUrlField(window.currentSelectedProviderValue);
        }

        if (this.elements.apiKeyInput) this.elements.apiKeyInput.value = apiSettings.apiKey || '';
        if (this.elements.apiUrlInput) {
            this.elements.apiUrlInput.value = apiSettings.apiUrl || '';
            if (window.currentSelectedProviderValue !== 'openai' && this.elements.apiUrlInput.value === this.config.DEFAULT_SETTINGS.apiSettings.apiUrl) {
                 if (!apiSettings.apiUrl && (this.config.DEFAULT_SETTINGS.apiSettings.provider !== 'openai' || !this.config.DEFAULT_SETTINGS.apiSettings.apiUrl.includes('openai'))) {
                    this.elements.apiUrlInput.value = '';
                 } else if (!apiSettings.apiUrl) {
                    this.elements.apiUrlInput.value = '';
                 }
            }
        }

        window.currentSelectedModelValue = apiSettings.selectedModelValue || this.config.DEFAULT_SETTINGS.apiSettings.selectedModelValue;
        if (window.currentSelectedModelValue && this.elements.selectedModelNameSpan) {
            // Try to find in predefined as a very basic placeholder. Actual text set by fetch.
            const tempModel = this.config.predefinedModelOptions.find(m => m.id === window.currentSelectedModelValue) || this._currentProviderModelList.find(m => m.id === window.currentSelectedModelValue);
            this.elements.selectedModelNameSpan.textContent = tempModel ? tempModel.text : `Saved: ${String(window.currentSelectedModelValue).substring(0,20)}...`;
        } else if (this.elements.selectedModelNameSpan) {
            this.elements.selectedModelNameSpan.textContent = 'Select a model...';
        }

        if (apiParameters && this.elements.apiParamsTab) {
            for (const paramId in this.config.DEFAULT_SETTINGS.apiParameters) {
                const paramSettings = apiParameters[paramId] || this.config.DEFAULT_SETTINGS.apiParameters[paramId];
                const inputElement = document.getElementById(paramId);
                const toggleCheckbox = document.getElementById(`enable-${paramId}`);
                if (inputElement) inputElement.value = paramSettings.value;
                if (toggleCheckbox) {
                    toggleCheckbox.checked = paramSettings.enabled;
                    const changeEvent = new Event('change', { bubbles: true });
                    toggleCheckbox.dispatchEvent(changeEvent);
                }
            }
        }
        console.log("UiHandlers: Settings applied to DOM.");
    },

    adjustTextareaHeight: function(textarea) {
        if (!textarea) return;
        textarea.style.height = 'auto';
        textarea.style.height = (textarea.scrollHeight) + 'px';
        if (textarea.scrollHeight > 200) {
             textarea.style.height = '200px';
             textarea.style.overflowY = 'auto';
        } else {
             textarea.style.overflowY = 'hidden';
        }
    },

    fetchAndPopulateModels: async function(bypassCache = false) {
        if (this._isFetchingModels) {
            console.log("Model fetch already in progress.");
            return;
        }
        this._isFetchingModels = true;

        const provider = window.currentSelectedProviderValue;
        const apiKey = this.elements.apiKeyInput?.value.trim();
        const apiUrl = this.elements.apiUrlInput?.value.trim();
        let loadingMessage = "Loading models...";
        let canFetch = true;

        if (provider === 'openai') {
            if (!apiKey || !apiUrl) {
                loadingMessage = "API key and URL required.";
                canFetch = false;
            }
        } else if (provider === 'googleai') {
            if (!apiKey) {
                loadingMessage = "API key required.";
                canFetch = false;
            }
        } else {
            loadingMessage = `Provider "${provider || 'None'}" not supported.`;
            canFetch = false;
        }

        this.showModelLoading(true, loadingMessage);

        if (!canFetch) {
            this._currentProviderModelList = [];
            this.populateModelOptions();
            this._isFetchingModels = false;
            return;
        }

        let cacheKey = `modelsCache_${provider}`;
        if (provider === 'openai') {
            cacheKey = `modelsCache_openai_${apiUrl}_${apiKey}`;
        } else if (provider === 'googleai') {
            cacheKey = `modelsCache_googleai_${apiKey}`;
        }
        // If other providers are added, they'll need their specific cache key logic here.

        if (!bypassCache) {
            try {
                const cachedModelsData = sessionStorage.getItem(cacheKey);
                if (cachedModelsData) {
                    console.log(`Using cached models for ${provider}`);
                    const parsedData = JSON.parse(cachedModelsData);
                    if (parsedData && Array.isArray(parsedData.models)) {
                        this._currentProviderModelList = parsedData.models;
                        const savedModelValue = window.currentSelectedModelValue;
                        let modelToSelect = null;
                        if (savedModelValue && this._currentProviderModelList.some(m => m.id === savedModelValue)) {
                            modelToSelect = savedModelValue;
                        } else if (this._currentProviderModelList.length > 0) {
                            modelToSelect = this._currentProviderModelList[0].id;
                        }
                        window.currentSelectedModelValue = modelToSelect;
                        this.populateModelOptions(); // Will use _currentProviderModelList
                        if (this.settingsManager) this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));

                        this.showModelLoading(false);
                        this._isFetchingModels = false;
                        return;
                    } else {
                        console.warn("Cached model data is invalid, fetching fresh.", parsedData);
                        sessionStorage.removeItem(cacheKey);
                    }
                }
            } catch (e) {
                console.error("Error reading from model cache:", e);
                sessionStorage.removeItem(cacheKey);
            }
        } else {
            console.log("Bypassing model cache for refresh.");
        }

        let apiResult = { models: [], error: `Model fetching not supported for provider: ${provider || 'None'}.` };
        try {
            if (provider === 'openai') {
                apiResult = await this.apiService.fetchOpenAIModels(apiKey, apiUrl);
            } else if (provider === 'googleai') {
                apiResult = await this.apiService.fetchGoogleAIModels(apiKey);
            }
        } catch (error) {
            console.error("Error calling ApiService:", error);
            apiResult.error = error.message || "Failed to call model API.";
        } finally {
            this.showModelLoading(false);
            this._isFetchingModels = false;
        }

        this._currentProviderModelList = apiResult.models || [];
        let modelSelectionChanged = false;
        const previouslySelectedValue = window.currentSelectedModelValue;

        if (apiResult.error) {
            console.error(`Error fetching models for ${provider}:`, apiResult.error);
            window.currentSelectedModelValue = null;
            if (previouslySelectedValue !== null) modelSelectionChanged = true;
            // Error message will be set by populateModelOptions if list is empty
        } else {
            console.log(`Fetched ${this._currentProviderModelList.length} models for ${provider}.`);
            try { // Cache the newly fetched models
                sessionStorage.setItem(cacheKey, JSON.stringify({ models: this._currentProviderModelList, timestamp: Date.now() }));
                console.log(`Models for ${provider} cached.`);
            } catch (e) { console.error("Error saving models to cache:", e); }

            let selectionFound = this._currentProviderModelList.some(m => m.id === previouslySelectedValue);
            if (selectionFound) {
                // currentSelectedModelValue remains valid
            } else if (this._currentProviderModelList.length > 0 && this._currentProviderModelList[0].id !== "") {
                window.currentSelectedModelValue = this._currentProviderModelList[0].id;
                modelSelectionChanged = true;
            } else {
                window.currentSelectedModelValue = null;
                if (previouslySelectedValue !== null) modelSelectionChanged = true;
            }
        }

        this.populateModelOptions();

        if (apiResult.error && this.elements.modelEmptyMessage) {
             this.elements.modelEmptyMessage.textContent = apiResult.error;
             // populateModelOptions will handle display:block if list is empty
        }

        if (modelSelectionChanged) {
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
        }
    }
};

window.UiHandlers = UiHandlers;
