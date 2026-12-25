// js/main.js
// Main application entry point and orchestration layer.
// Depends on config.js, api_service.js, settings_manager.js, ui_handlers.js (loaded in that order).

document.addEventListener('DOMContentLoaded', () => {
    function debounce(fn, delayMs) {
        let timerId = null;
        const debounced = (...args) => {
            if (timerId !== null) clearTimeout(timerId);
            timerId = setTimeout(() => {
                timerId = null;
                fn(...args);
            }, delayMs);
        };
        debounced.cancel = () => {
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
        };
        return debounced;
    }

    // --- DOM Element Selection ---
    const uiElements = {
        clearChatButton: document.getElementById('clear-chat-button'),
        settingsButton: document.getElementById('settings-button'),
        settingsDialog: document.getElementById('settings-dialog'),
        closeSettingsDialogButton: document.getElementById('close-settings-dialog'),
        tabLinks: document.querySelectorAll('.tab-link'),
        tabContents: document.querySelectorAll('.tab-content'),

        apiKeyInput: document.getElementById('api-key'),
        apiUrlInput: document.getElementById('api-url'),
        apiUrlGroup: document.getElementById('api-url-group'),

        customProviderSelect: document.getElementById('custom-provider-select'),
        selectedProviderDisplay: document.getElementById('custom-provider-select')?.querySelector('.selected-value-display'),
        selectedProviderNameSpan: document.getElementById('selected-provider-name'),
        providerOptionsList: document.getElementById('provider-options-list'),

        customModelSelect: document.getElementById('custom-model-select'),
        modelSelectedDisplay: document.getElementById('custom-model-select')?.querySelector('.selected-value-display'),
        selectedModelNameSpan: document.getElementById('selected-model-name'),
        modelOptionsPanel: document.getElementById('custom-model-select')?.querySelector('.options-panel'),
        embeddedModelSearchInput: document.getElementById('embedded-model-search'),
        refreshModelsButton: document.getElementById('refresh-models-button'),

        apiParamsTab: document.getElementById('api-params-tab'),
        providerParamsNote: document.getElementById('provider-params-note'),
        resetParamsButton: document.getElementById('reset-params-button'),
        helpIcons: document.querySelectorAll('.help-icon'),

        themeToggleButton: document.getElementById('theme-toggle-button'),
        messageInput: document.getElementById('message-input'),
        sendButton: document.getElementById('send-button'),
        streamToggleCheckbox: document.getElementById('stream-toggle-checkbox'),
        messageDisplayArea: document.getElementById('message-display-area')
    };

    if (uiElements.customModelSelect) {
        uiElements.modelOptionsList = uiElements.customModelSelect.querySelector('#model-options-list');
        uiElements.modelEmptyMessage = uiElements.customModelSelect.querySelector('#model-empty-message');
    }

    // --- Initialize UI Handlers & Config ---
    const appConfig = {
        predefinedProviderOptions: window.predefinedProviderOptions,
        predefinedModelOptions: window.predefinedModelOptions,
        PROVIDER_SUPPORTED_PARAMS: window.PROVIDER_SUPPORTED_PARAMS,
        DEFAULT_SETTINGS: window.DEFAULT_SETTINGS,
        API_PARAM_DESCRIPTIONS: window.API_PARAM_DESCRIPTIONS
    };
    window.UiHandlers.init(uiElements, appConfig, window.SettingsManager, window.ApiService);

    // --- Initial Settings Load & Application ---
    const loadedSettings = window.SettingsManager.loadSettings();

    window.currentSelectedProviderValue = loadedSettings.lastActiveProvider;
    const activeProviderApiSettings = loadedSettings.apiSettings[window.currentSelectedProviderValue] ||
        window.DEFAULT_SETTINGS.apiSettings[window.currentSelectedProviderValue];
    window.currentSelectedModelValue = activeProviderApiSettings?.selectedModelValue ?? null;

    window.UiHandlers.applySettingsToDOM(loadedSettings);

    // --- Event Listeners Setup ---
    if (uiElements.clearChatButton) {
        uiElements.clearChatButton.addEventListener('click', () => window.UiHandlers.clearChat());
    }
    if (uiElements.settingsButton) {
        uiElements.settingsButton.addEventListener('click', () => window.UiHandlers.openSettingsDialog());
    }
    if (uiElements.closeSettingsDialogButton) {
        uiElements.closeSettingsDialogButton.addEventListener('click', () => window.UiHandlers.closeSettingsDialog());
    }

    if (uiElements.themeToggleButton) {
        uiElements.themeToggleButton.addEventListener('click', () => {
            const newTheme = document.body.classList.contains('light-mode') ? 'dark' : 'light';
            window.UiHandlers.setTheme(newTheme);
        });
    }

    uiElements.tabLinks?.forEach(link => {
        link.addEventListener('click', () => window.UiHandlers.handleTabSwitch(link));
    });

    function handleApiCredentialsChange() {
        let canFetch = false;
        let credErrorMessage = "API configuration incomplete for model fetching.";
        const provider = window.currentSelectedProviderValue;

        if (provider === 'openai') {
            if (uiElements.apiKeyInput?.value.trim() && uiElements.apiUrlInput?.value.trim()) {
                canFetch = true;
            } else {
                credErrorMessage = "API key and URL required for OpenAI models.";
            }
        } else if (provider === 'googleai') {
            if (uiElements.apiKeyInput?.value.trim()) {
                canFetch = true;
            } else {
                credErrorMessage = "API key required for Google AI models.";
            }
        } else {
            credErrorMessage = `Provider "${provider || 'None'}" not configured for model fetching or unknown.`;
        }

        if (canFetch) {
            window.UiHandlers.fetchAndPopulateModels(true).catch(err => console.error("Model fetch on credential change failed:", err));
        } else {
            window.UiHandlers.updateModelDropdownOnCredentialError(credErrorMessage);
        }
    }

    const debouncedCredentialsChange = debounce(handleApiCredentialsChange, 400);
    window.UiHandlers._onBeforeProviderSwitch = () => debouncedCredentialsChange.cancel();

    if (uiElements.apiKeyInput) {
        uiElements.apiKeyInput.addEventListener('input', () => {
            window.SettingsManager.saveSettings(window.SettingsManager.getCurrentSettings(uiElements));
            debouncedCredentialsChange();
        });
    }
    if (uiElements.apiUrlInput) {
        uiElements.apiUrlInput.addEventListener('input', () => {
            window.SettingsManager.saveSettings(window.SettingsManager.getCurrentSettings(uiElements));
            if (window.currentSelectedProviderValue === 'openai') {
                debouncedCredentialsChange();
            }
        });
    }

    if (uiElements.selectedProviderDisplay) {
        uiElements.selectedProviderDisplay.addEventListener('click', (event) => window.UiHandlers.toggleProviderDropdown(event));
    }

    if (uiElements.modelSelectedDisplay) {
        uiElements.modelSelectedDisplay.addEventListener('click', (event) => window.UiHandlers.toggleModelDropdown(event));
    }
    if (uiElements.embeddedModelSearchInput) {
        uiElements.embeddedModelSearchInput.addEventListener('input', () => window.UiHandlers.filterModelOptions());
        uiElements.embeddedModelSearchInput.addEventListener('click', (event) => event.stopPropagation());
    }

    uiElements.helpIcons?.forEach(icon => {
        icon.addEventListener('click', (event) => {
            event.stopPropagation();
            window.UiHandlers.showTooltip(icon, true);
        });
        const isCoarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
        if (!isCoarsePointer) {
            icon.addEventListener('mouseenter', () => {
                if (!window.UiHandlers.clickedTooltip) window.UiHandlers.showTooltip(icon, false);
            });
            icon.addEventListener('mouseleave', () => {
                if (window.UiHandlers.hoveredTooltip && window.UiHandlers.hoveredTooltip !== window.UiHandlers.clickedTooltip) {
                    window.UiHandlers.removeTooltip(window.UiHandlers.hoveredTooltip, false);
                }
            });
        }
    });

    if (uiElements.resetParamsButton) {
        uiElements.resetParamsButton.addEventListener('click', () => {
            if (confirm("Are you sure you want to reset all API parameters to their default values?")) {
                const defaultApiParams = window.DEFAULT_SETTINGS.apiParameters;
                for (const paramId in defaultApiParams) {
                    const paramDefaults = defaultApiParams[paramId];
                    const inputElement = document.getElementById(paramId);
                    const toggleCheckbox = document.getElementById(`enable-${paramId}`);
                    if (inputElement) inputElement.value = paramDefaults.value;
                    if (toggleCheckbox) {
                        toggleCheckbox.checked = paramDefaults.enabled;
                        if (inputElement) inputElement.disabled = !toggleCheckbox.checked;
                    }
                }
                window.UiHandlers.updateParamSupportForProvider(window.currentSelectedProviderValue);
                window.SettingsManager.saveSettings(window.SettingsManager.getCurrentSettings(uiElements));
            }
        });
    }

    if (uiElements.apiParamsTab) {
        for (const paramId in window.DEFAULT_SETTINGS.apiParameters) {
            const inputElement = document.getElementById(paramId);
            if (inputElement) {
                inputElement.addEventListener('input', () => {
                    window.SettingsManager.saveSettings(window.SettingsManager.getCurrentSettings(uiElements));
                });
            }
        }
    }

    if (uiElements.messageInput) {
        uiElements.messageInput.addEventListener('input', function() {
            window.UiHandlers.adjustTextareaHeight(this);
        });
    }

    if (uiElements.refreshModelsButton) {
        uiElements.refreshModelsButton.addEventListener('click', async () => {
            debouncedCredentialsChange.cancel();
            uiElements.refreshModelsButton.classList.add('loading');
            uiElements.refreshModelsButton.disabled = true;
            try {
                await window.UiHandlers.fetchAndPopulateModels(true);
            } catch (error) {
                console.error("Error during manual model refresh:", error);
            } finally {
                uiElements.refreshModelsButton.classList.remove('loading');
                uiElements.refreshModelsButton.disabled = false;
            }
        });
    }

    if (uiElements.sendButton && window.UiHandlers && typeof window.UiHandlers.handleSendMessage === 'function') {
        uiElements.sendButton.addEventListener('click', () => {
            window.UiHandlers.handleSendMessage();
        });
    }

    if (uiElements.messageInput && window.UiHandlers && typeof window.UiHandlers.handleSendMessage === 'function') {
        uiElements.messageInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                window.UiHandlers.handleSendMessage();
            }
        });
    }

    // Escape key closes open popovers or settings dialog
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (window.UiHandlers.clickedTooltip) {
            window.UiHandlers.removeTooltip(window.UiHandlers.clickedTooltip, true);
        } else if (uiElements.customModelSelect?.classList.contains('open')) {
            uiElements.customModelSelect.classList.remove('open');
        } else if (uiElements.customProviderSelect?.classList.contains('open')) {
            uiElements.customProviderSelect.classList.remove('open');
        } else if (uiElements.settingsDialog?.classList.contains('active')) {
            window.UiHandlers.closeSettingsDialog();
        }
    });

    // Unified Window Click Listener
    window.addEventListener('click', (event) => {
        if (uiElements.settingsDialog && event.target === uiElements.settingsDialog) {
            window.UiHandlers.closeSettingsDialog();
        }
        if (uiElements.customModelSelect && !uiElements.customModelSelect.contains(event.target) && uiElements.customModelSelect.classList.contains('open')) {
            uiElements.customModelSelect.classList.remove('open');
        }
        if (uiElements.customProviderSelect && !uiElements.customProviderSelect.contains(event.target) && uiElements.customProviderSelect.classList.contains('open')) {
            uiElements.customProviderSelect.classList.remove('open');
        }
        if (window.UiHandlers.clickedTooltip) {
            let clickedOnTooltipOrItsIcon = false;
            if (window.UiHandlers.clickedTooltip.contains(event.target)) {
                clickedOnTooltipOrItsIcon = true;
            } else {
                uiElements.helpIcons?.forEach(icon => {
                    if (icon.contains(event.target) && window.UiHandlers.clickedTooltip.dataset.tooltipFor === icon.dataset.paramId) {
                        clickedOnTooltipOrItsIcon = true;
                    }
                });
            }
            if (!clickedOnTooltipOrItsIcon) {
                window.UiHandlers.removeTooltip(window.UiHandlers.clickedTooltip, true);
            }
        }
    });

    // --- Initial Model Fetch ---
    const initialProvider = window.currentSelectedProviderValue;
    const initialApiKey = uiElements.apiKeyInput?.value.trim() || '';
    const initialApiUrl = uiElements.apiUrlInput?.value.trim() || '';
    let initialFetchCanProceed = false;
    let initialCredErrorMessage = "API configuration incomplete for model fetching.";

    if (initialProvider === 'openai') {
        if (initialApiKey && initialApiUrl) initialFetchCanProceed = true;
        else initialCredErrorMessage = "API key and URL required for OpenAI models.";
    } else if (initialProvider === 'googleai') {
        if (initialApiKey) initialFetchCanProceed = true;
        else initialCredErrorMessage = "API key required for Google AI models.";
    } else {
        initialCredErrorMessage = `Provider "${initialProvider || 'None'}" not configured for model fetching or unknown.`;
    }

    if (initialFetchCanProceed) {
        window.UiHandlers.fetchAndPopulateModels(false).catch(err => console.error("Initial model fetch failed:", err));
    } else {
        window.UiHandlers.showModelLoading(false);
        window.UiHandlers.updateModelDropdownOnCredentialError(initialCredErrorMessage);
    }
});
