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
        this.initStreamToggle();
        if (!this.elements.messageDisplayArea) {
            console.warn("messageDisplayArea not found during UiHandlers init. Chat functions may fail.");
        }
    },

    setTheme: function(theme) { /* ... as before ... */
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
    initTheme: function() { /* ... as before ... */
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) this.setTheme(savedTheme);
        else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) this.setTheme('dark');
        else this.setTheme('dark');
    },
    openSettingsDialog: function() { /* ... as before ... */
        if (this.elements.settingsDialog) this.elements.settingsDialog.classList.add('active');
    },
    closeSettingsDialog: function() { /* ... as before ... */
        if (this.elements.settingsDialog) this.elements.settingsDialog.classList.remove('active');
    },
    handleTabSwitch: function(clickedLink) { /* ... as before ... */
        if (!clickedLink) return;
        const tabId = clickedLink.dataset.tab;
        this.elements.tabLinks?.forEach(l => l.classList.remove('active'));
        this.elements.tabContents?.forEach(c => c.classList.remove('active'));
        clickedLink.classList.add('active');
        const activeContent = document.getElementById(tabId);
        if (activeContent) activeContent.classList.add('active');
    },

    toggleApiUrlField: function(providerValue) { /* ... as before ... */
        if (this.elements.apiUrlGroup) {
            const providerUsesApiUrl = window.DEFAULT_SETTINGS.apiSettings[providerValue]?.hasOwnProperty('apiUrl');
            if (providerValue === 'openai' && providerUsesApiUrl) {
                this.elements.apiUrlGroup.style.display = 'block';
            } else {
                this.elements.apiUrlGroup.style.display = 'none';
            }
        } else {
            console.error('apiUrlGroup (form group) not found for toggleApiUrlField');
        }
    },

    populateProviderOptions: function() { /* ... as before ... */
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
                    this.fetchAndPopulateModels(true).then(() => {
                        this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                    }).catch(err => console.error("Error fetching models after provider change:", err));
                } else {
                    this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                }
            });
            this.elements.providerOptionsList.appendChild(li);
        });
    },
    toggleProviderDropdown: function(event) { /* ... as before ... */
        event.stopPropagation();
        if (this.elements.customModelSelect?.classList.contains('open')) this.elements.customModelSelect.classList.remove('open');
        if (this.elements.customProviderSelect) {
            this.elements.customProviderSelect.classList.toggle('open');
            if (this.elements.customProviderSelect.classList.contains('open')) this.populateProviderOptions();
        }
    },
    showModelLoading: function(isLoading, message = 'Loading models...') { /* ... as before ... */
        if (!this.elements.modelOptionsPanel || !this.elements.modelOptionsList || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput || !this.elements.selectedModelNameSpan) {
            console.warn("Model dropdown elements not found for showModelLoading"); return;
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
        }
    },
    populateModelOptions: function(modelsToDisplay) { /* ... as before ... */
        if (!this.elements.modelOptionsList || !this.elements.selectedModelNameSpan || !this.elements.modelEmptyMessage || !this.elements.embeddedModelSearchInput) {
            console.error("Model dropdown UI elements not found for populateModelOptions."); return;
        }
        if (modelsToDisplay !== undefined) this._currentProviderModelList = modelsToDisplay || [];
        const searchTerm = this.elements.embeddedModelSearchInput.value.toLowerCase();
        const filteredModels = this._currentProviderModelList.filter(model => model.text.toLowerCase().includes(searchTerm));
        this.elements.modelOptionsList.innerHTML = '';
        if (filteredModels.length === 0) {
            this.elements.modelEmptyMessage.textContent = this._currentProviderModelList.length === 0 ? (this.elements.modelEmptyMessage.textContent || 'No models available for this provider.') : 'No models match your search.';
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
    filterModelOptions: function() { this.populateModelOptions(); },
    toggleModelDropdown: function(event) { /* ... as before ... */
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
    initApiParamsToggles: function() { /* ... as before ... */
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
    initStreamToggle: function() { /* ... as before ... */
        if (!this.elements.streamToggleCheckbox) {
            console.warn("Stream toggle checkbox not found for initialization."); return;
        }
        this.elements.streamToggleCheckbox.addEventListener('change', () => {
            console.log("Stream toggle changed:", this.elements.streamToggleCheckbox.checked);
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
        });
    },
    applySettingsToDOM: function(settingsToApply) { /* ... as before ... */
        console.log("UiHandlers: Applying settings to DOM:", settingsToApply);
        let activeProviderId = settingsToApply.lastActiveProvider || this.config.DEFAULT_SETTINGS.lastActiveProvider;
        if (!this.config.predefinedProviderOptions.some(p => p.value === activeProviderId)) {
            console.warn(`Last active provider "${activeProviderId}" is not valid. Falling back to default.`);
            activeProviderId = this.config.DEFAULT_SETTINGS.lastActiveProvider;
        }
        window.currentSelectedProviderValue = activeProviderId;
        console.log(`UiHandlers: Current provider set to: ${window.currentSelectedProviderValue}`);
        let currentProviderApiSettings = JSON.parse(JSON.stringify(this.config.DEFAULT_SETTINGS.apiSettings[window.currentSelectedProviderValue] || { apiKey: '', selectedModelValue: null }));
        if (settingsToApply.apiSettings && settingsToApply.apiSettings[window.currentSelectedProviderValue]) {
            const loadedProviderSettings = settingsToApply.apiSettings[window.currentSelectedProviderValue];
            currentProviderApiSettings.apiKey = loadedProviderSettings.apiKey ?? currentProviderApiSettings.apiKey;
            if (currentProviderApiSettings.hasOwnProperty('apiUrl')) {
                currentProviderApiSettings.apiUrl = loadedProviderSettings.apiUrl ?? currentProviderApiSettings.apiUrl;
            }
            if (loadedProviderSettings.hasOwnProperty('selectedModelValue')) {
                currentProviderApiSettings.selectedModelValue = loadedProviderSettings.selectedModelValue;
            } else {
                 currentProviderApiSettings.selectedModelValue = (this.config.DEFAULT_SETTINGS.apiSettings[window.currentSelectedProviderValue] || {}).selectedModelValue;
            }
        }
        if (this.elements.apiKeyInput) this.elements.apiKeyInput.value = currentProviderApiSettings.apiKey;
        if (this.elements.apiUrlInput) {
            if (currentProviderApiSettings.hasOwnProperty('apiUrl')) {
                this.elements.apiUrlInput.value = currentProviderApiSettings.apiUrl;
            } else {
                this.elements.apiUrlInput.value = '';
            }
        }
        this.toggleApiUrlField(window.currentSelectedProviderValue);
        window.currentSelectedModelValue = currentProviderApiSettings.selectedModelValue;
        console.log(`UiHandlers: Current model value set to: ${window.currentSelectedModelValue}`);
        if (this.elements.selectedProviderNameSpan) {
            const providerOption = this.config.predefinedProviderOptions.find(p => p.value === window.currentSelectedProviderValue);
            this.elements.selectedProviderNameSpan.textContent = providerOption ? providerOption.text : 'Select Provider';
        }
        this.populateProviderOptions();
        if (this.elements.selectedModelNameSpan) {
            if (window.currentSelectedModelValue) {
                this.elements.selectedModelNameSpan.textContent = `Saved: ${String(window.currentSelectedModelValue).substring(0,20)}...`;
            } else {
                this.elements.selectedModelNameSpan.textContent = this.config.predefinedModelOptions[0]?.text || 'Select a model...';
            }
        }
        if (this.elements.streamToggleCheckbox) {
            this.elements.streamToggleCheckbox.checked = settingsToApply.hasOwnProperty('enableStreaming') ? settingsToApply.enableStreaming : this.config.DEFAULT_SETTINGS.enableStreaming;
        }
        const apiParametersToApply = settingsToApply.apiParameters || this.config.DEFAULT_SETTINGS.apiParameters;
        if (apiParametersToApply && this.elements.apiParamsTab) {
            for (const paramId in this.config.DEFAULT_SETTINGS.apiParameters) {
                const paramSettings = apiParametersToApply[paramId] || this.config.DEFAULT_SETTINGS.apiParameters[paramId];
                const inputElement = this.elements.apiParamsTab.querySelector(`#${paramId}`);
                const toggleCheckbox = this.elements.apiParamsTab.querySelector(`#enable-${paramId}`);
                if (inputElement) inputElement.value = paramSettings.value;
                if (toggleCheckbox) {
                    const previousCheckedState = toggleCheckbox.checked;
                    toggleCheckbox.checked = paramSettings.enabled;
                    if(inputElement) inputElement.disabled = !toggleCheckbox.checked;
                    if (previousCheckedState !== toggleCheckbox.checked) {
                        // Listeners set in initApiParamsToggles will handle saving.
                    }
                }
            }
        }
        console.log("UiHandlers: Settings applied to DOM.");
    },
    adjustTextareaHeight: function(textarea) { /* ... as before ... */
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
    fetchAndPopulateModels: async function(bypassCache = false) { /* ... as before ... */
        if (this._isFetchingModels) {
            console.log("Model fetch already in progress."); return;
        }
        this._isFetchingModels = true;
        const provider = window.currentSelectedProviderValue;
        const apiKey = this.elements.apiKeyInput?.value.trim();
        const apiUrl = this.elements.apiUrlInput?.value.trim();
        let loadingMessage = "Loading models...";
        let canFetch = true;
        if (provider === 'openai') {
            if (!apiKey || !apiUrl) { loadingMessage = "API key and URL required."; canFetch = false; }
        } else if (provider === 'googleai') {
            if (!apiKey) { loadingMessage = "API key required."; canFetch = false; }
        } else { loadingMessage = `Provider "${provider || 'None'}" not supported.`; canFetch = false; }
        this.showModelLoading(true, loadingMessage);
        if (!canFetch) {
            this._currentProviderModelList = []; this.populateModelOptions();
            this._isFetchingModels = false; return;
        }
        let cacheKey = `modelsCache_${provider}`;
        if (provider === 'openai') cacheKey = `modelsCache_openai_${apiUrl}_${apiKey}`;
        else if (provider === 'googleai') cacheKey = `modelsCache_googleai_${apiKey}`;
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
                        this.populateModelOptions();
                        if (this.settingsManager && (savedModelValue !== window.currentSelectedModelValue)) {
                            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
                        }
                        this.showModelLoading(false); this._isFetchingModels = false; return;
                    } else { sessionStorage.removeItem(cacheKey); }
                }
            } catch (e) { console.error("Error reading from model cache:", e); sessionStorage.removeItem(cacheKey); }
        } else { console.log("Bypassing model cache for refresh."); }
        let apiResult = { models: [], error: `Model fetching not supported for provider: ${provider || 'None'}.` };
        try {
            if (provider === 'openai') apiResult = await this.apiService.fetchOpenAIModels(apiKey, apiUrl);
            else if (provider === 'googleai') apiResult = await this.apiService.fetchGoogleAIModels(apiKey);
        } catch (error) { console.error("Error calling ApiService:", error); apiResult.error = error.message || "Failed to call model API."; }
        finally { this.showModelLoading(false); this._isFetchingModels = false; }
        this._currentProviderModelList = apiResult.models || [];
        let modelSelectionChanged = false;
        const previouslySelectedValue = window.currentSelectedModelValue;
        if (apiResult.error) {
            console.error(`Error fetching models for ${provider}:`, apiResult.error);
            window.currentSelectedModelValue = null;
            if (previouslySelectedValue !== null) modelSelectionChanged = true;
        } else {
            console.log(`Fetched ${this._currentProviderModelList.length} models for ${provider}.`);
            try {
                sessionStorage.setItem(cacheKey, JSON.stringify({ models: this._currentProviderModelList, timestamp: Date.now() }));
                console.log(`Models for ${provider} cached.`);
            } catch (e) { console.error("Error saving models to cache:", e); }
            let selectionFound = this._currentProviderModelList.some(m => m.id === previouslySelectedValue);
            if (selectionFound) { /* currentSelectedModelValue remains valid */ }
            else if (this._currentProviderModelList.length > 0 && this._currentProviderModelList[0].id !== "") {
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
        }
        if (modelSelectionChanged) {
            this.settingsManager.saveSettings(this.settingsManager.getCurrentSettings(this.elements));
        }
    },

    // --- Chat UI Message Handling ---
    _createMessageElement: function(sender) { /* ... as before ... */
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
    _renderMarkdown: function(markdownContent) { /* ... as before ... */
        if (typeof marked === 'undefined') {
            console.warn("Marked.js library is not loaded. Displaying raw text.");
            const tempDiv = document.createElement('div');
            tempDiv.textContent = markdownContent;
            return tempDiv.innerHTML;
        }
        return marked.parse(markdownContent.trim());
    },
    displayMessage: function(content, sender, messageId = null) { /* ... as before ... */
        if (!this.elements.messageDisplayArea) {
            console.error("Message display area not found."); return null;
        }
        let messageElement; let contentWrapper; let isNewMessage = false;
        if (messageId && (messageElement = document.getElementById(messageId))) {
            contentWrapper = messageElement.querySelector('.message-content');
            if (!contentWrapper) { console.error("Could not find content wrapper for existing message:", messageId); return messageElement; }
        } else {
            isNewMessage = true; messageElement = this._createMessageElement(sender);
            if (messageId) messageElement.id = messageId;
            contentWrapper = document.createElement('div'); contentWrapper.className = 'message-content';
            messageElement.appendChild(contentWrapper);
        }
        const loadingDots = contentWrapper.querySelector('.loading-dots');
        if (loadingDots) loadingDots.remove();
        if (sender === 'user' || sender === 'error' || sender === 'system') contentWrapper.textContent = content;
        else contentWrapper.innerHTML = this._renderMarkdown(content);
        if (isNewMessage) {
            const timestamp = document.createElement('span'); timestamp.className = 'timestamp';
            timestamp.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            messageElement.appendChild(timestamp);
            this.elements.messageDisplayArea.appendChild(messageElement);
        } else {
            if (sender === 'ai' && !contentWrapper.querySelector('.loading-dots')) {
                let timestampElement = messageElement.querySelector('.timestamp');
                if (!timestampElement) {
                    const timestamp = document.createElement('span'); timestamp.className = 'timestamp';
                    timestamp.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    messageElement.appendChild(timestamp);
                }
            }
        }
        this.elements.messageDisplayArea.scrollTop = this.elements.messageDisplayArea.scrollHeight;
        return messageElement;
    },
    addUserMessageToChat: function(messageText) { /* ... as before ... */
        if (!messageText.trim() || !this.elements.messageDisplayArea) return;
        this.displayMessage(messageText.trim(), 'user');
    },
    addAiResponsePlaceholder: function() { /* ... as before ... */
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
    displayErrorMessageInChat: function(errorMessageText) { /* ... as before ... */
        this.displayMessage(`Error: ${errorMessageText}`, 'error');
    },

    _getMessageHistoryFromDOM: function(limit = 10) {
        const history = [];
        if (!this.elements.messageDisplayArea) return history;

        const messages = this.elements.messageDisplayArea.querySelectorAll('.message');
        const startIndex = Math.max(0, messages.length - limit);

        for (let i = startIndex; i < messages.length; i++) {
            const msgElement = messages[i];
            if (msgElement.id && msgElement.id.startsWith('ai-msg-') && msgElement.querySelector('.loading-dots')) {
                continue;
            }
            const contentWrapper = msgElement.querySelector('.message-content');
            if (contentWrapper) {
                let role = 'user';
                let content = contentWrapper.textContent || '';
                if (msgElement.classList.contains('ai-message')) {
                    role = 'assistant';
                }
                if (content.trim()) {
                     history.push({ role: role, content: content.trim() });
                }
            }
        }
        return history;
    },

    handleSendMessage: async function() {
        if (!this.elements.messageInput || !this.settingsManager || !this.apiService) {
            console.error("[DEBUG] handleSendMessage: Required components missing (messageInput, settingsManager, or apiService).");
            this.displayErrorMessageInChat("Application error: Cannot send message. Required components missing.");
            return;
        }

        const messageText = this.elements.messageInput.value.trim();
        if (!messageText) return;

        this.addUserMessageToChat(messageText);
        this.elements.messageInput.value = '';
        this.adjustTextareaHeight(this.elements.messageInput); // Use the helper

        const aiPlaceholderElement = this.addAiResponsePlaceholder();
        if (!aiPlaceholderElement) {
            this.displayErrorMessageInChat("Application error: Could not create AI response placeholder.");
            return;
        }

        const currentSettingsObject = this.settingsManager.getCurrentSettings(this.elements);
        const provider = currentSettingsObject.lastActiveProvider;
        const streamEnabled = currentSettingsObject.enableStreaming;
        let messageHistory = this._getMessageHistoryFromDOM(10);

        // --- BEGIN ADDED LOGS ---
        console.log("[DEBUG] handleSendMessage: currentSettingsObject received from SettingsManager:", JSON.stringify(currentSettingsObject, null, 2));
        if (provider === 'openai') {
            const openAiSettings = currentSettingsObject.apiSettings?.openai;
            console.log("[DEBUG] handleSendMessage: OpenAI specific settings being used:", JSON.stringify(openAiSettings, null, 2));
            if (!openAiSettings) {
                console.error("[DEBUG] handleSendMessage: CRITICAL - OpenAI settings object is missing in currentSettingsObject.apiSettings!");
            } else {
                console.log("[DEBUG] handleSendMessage: OpenAI apiKey:", openAiSettings.apiKey ? "Present" : "MISSING!");
                console.log("[DEBUG] handleSendMessage: OpenAI apiUrl:", openAiSettings.apiUrl ? "Present" : "MISSING!");
                console.log("[DEBUG] handleSendMessage: OpenAI selectedModelValue:", openAiSettings.selectedModelValue ? "Present" : "MISSING!");
            }
        } else if (provider === 'googleai') {
            const googleSettings = currentSettingsObject.apiSettings?.googleai;
            console.log("[DEBUG] handleSendMessage: GoogleAI specific settings being used:", JSON.stringify(googleSettings, null, 2));
             if (!googleSettings) {
                console.error("[DEBUG] handleSendMessage: CRITICAL - GoogleAI settings object is missing in currentSettingsObject.apiSettings!");
            } else {
                console.log("[DEBUG] handleSendMessage: GoogleAI apiKey:", googleSettings.apiKey ? "Present" : "MISSING!");
            }
        }
        console.log("[DEBUG] handleSendMessage: Provider for API call:", provider);
        console.log("[DEBUG] handleSendMessage: Model for API call (from settings structure):", currentSettingsObject.apiSettings?.[provider]?.selectedModelValue);
        console.log("[DEBUG] handleSendMessage: Message history for API call:", JSON.stringify(messageHistory, null, 2));
        // --- END ADDED LOGS ---

        console.log(`Sending message to ${provider} with streaming ${streamEnabled ? 'enabled' : 'disabled'}. History length: ${messageHistory.length}`);

        try {
            if (streamEnabled) { // Placeholder for future streaming implementation
                console.warn("Streaming is enabled in settings, but actual streaming call not implemented yet. Sending non-streaming for now.");
                // When streaming is implemented, this path will change significantly.
                // For now, it will fall through to the non-streaming logic below.
            }

            const result = await this.apiService.sendMessage(provider, currentSettingsObject, messageHistory);

            if (!result) throw new Error("API service returned an undefined result.");

            if (result.error) {
                if (aiPlaceholderElement) aiPlaceholderElement.remove();
                this.displayErrorMessageInChat(result.error);
            } else if (result.content !== null && typeof result.content !== 'undefined') {
                this.displayMessage(result.content, 'ai', aiPlaceholderElement.id);
            } else {
                if (aiPlaceholderElement) aiPlaceholderElement.remove();
                this.displayErrorMessageInChat("Received no content from the AI.");
            }
        } catch (e) {
            console.error("Error in handleSendMessage:", e);
            if (aiPlaceholderElement) aiPlaceholderElement.remove();
            this.displayErrorMessageInChat(`Client-side error: ${e.message}`);
        }
    }
};
window.UiHandlers = UiHandlers;
