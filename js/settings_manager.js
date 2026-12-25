// js/settings_manager.js
// Depends on config.js for DEFAULT_SETTINGS (accessed via window.DEFAULT_SETTINGS)
// and predefinedProviderOptions (accessed via window.predefinedProviderOptions)

const SettingsManager = {
    _currentAppSettings: null,

    loadSettings: function() {
        let loadedUserSettings = null;
        try {
            const savedSettingsString = localStorage.getItem('aiPlaygroundUserSettings');
            if (savedSettingsString) {
                loadedUserSettings = JSON.parse(savedSettingsString);
            }
        } catch (error) {
            console.error("SettingsManager: Error parsing saved settings. Resetting to defaults.");
            localStorage.removeItem('aiPlaygroundUserSettings');
        }

        const finalSettings = JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));

        if (loadedUserSettings && typeof loadedUserSettings === 'object') {
            if (Object.prototype.hasOwnProperty.call(loadedUserSettings, 'lastActiveProvider')) {
                const providerExists = window.predefinedProviderOptions.some(
                    p => p.value === loadedUserSettings.lastActiveProvider
                );
                if (providerExists) {
                    finalSettings.lastActiveProvider = loadedUserSettings.lastActiveProvider;
                }
            }

            if (Object.prototype.hasOwnProperty.call(loadedUserSettings, 'enableStreaming')) {
                finalSettings.enableStreaming = Boolean(loadedUserSettings.enableStreaming);
            }

            if (loadedUserSettings.apiSettings && typeof loadedUserSettings.apiSettings === 'object') {
                for (const providerId in loadedUserSettings.apiSettings) {
                    if (!Object.prototype.hasOwnProperty.call(finalSettings.apiSettings, providerId)) {
                        continue;
                    }
                    const loadedProviderSettings = loadedUserSettings.apiSettings[providerId];
                    if (!loadedProviderSettings || typeof loadedProviderSettings !== 'object') {
                        continue;
                    }
                    const defaultProviderSettings = finalSettings.apiSettings[providerId];

                    if (Object.prototype.hasOwnProperty.call(loadedProviderSettings, 'apiKey')) {
                        defaultProviderSettings.apiKey = typeof loadedProviderSettings.apiKey === 'string'
                            ? loadedProviderSettings.apiKey
                            : '';
                    }
                    if (Object.prototype.hasOwnProperty.call(loadedProviderSettings, 'apiUrl') &&
                        Object.prototype.hasOwnProperty.call(defaultProviderSettings, 'apiUrl')) {
                        defaultProviderSettings.apiUrl = typeof loadedProviderSettings.apiUrl === 'string'
                            ? loadedProviderSettings.apiUrl
                            : defaultProviderSettings.apiUrl;
                    }
                    if (Object.prototype.hasOwnProperty.call(loadedProviderSettings, 'selectedModelValue')) {
                        defaultProviderSettings.selectedModelValue = loadedProviderSettings.selectedModelValue ?? null;
                    }
                }
            }

            if (loadedUserSettings.apiParameters && typeof loadedUserSettings.apiParameters === 'object') {
                for (const paramId in loadedUserSettings.apiParameters) {
                    if (!Object.prototype.hasOwnProperty.call(finalSettings.apiParameters, paramId)) {
                        continue;
                    }
                    const loadedParam = loadedUserSettings.apiParameters[paramId];
                    if (!loadedParam || typeof loadedParam !== 'object') {
                        continue;
                    }
                    const defaultParam = finalSettings.apiParameters[paramId];
                    if (Object.prototype.hasOwnProperty.call(loadedParam, 'value') &&
                        typeof loadedParam.value === 'number' && !Number.isNaN(loadedParam.value)) {
                        defaultParam.value = loadedParam.value;
                    }
                    if (Object.prototype.hasOwnProperty.call(loadedParam, 'enabled')) {
                        defaultParam.enabled = Boolean(loadedParam.enabled);
                    }
                }
            }
        }

        this._currentAppSettings = JSON.parse(JSON.stringify(finalSettings));
        return finalSettings;
    },

    getCurrentSettings: function(uiElements) {
        const settingsToBuild = this._currentAppSettings
            ? JSON.parse(JSON.stringify(this._currentAppSettings))
            : JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));

        const activeProvider = window.currentSelectedProviderValue || settingsToBuild.lastActiveProvider;
        settingsToBuild.lastActiveProvider = activeProvider;
        settingsToBuild.enableStreaming = uiElements?.streamToggleCheckbox?.checked ?? settingsToBuild.enableStreaming;

        if (!settingsToBuild.apiSettings[activeProvider]) {
            const defaultProviderConfig = window.DEFAULT_SETTINGS.apiSettings[activeProvider] ||
                { apiKey: '', selectedModelValue: null };
            settingsToBuild.apiSettings[activeProvider] = JSON.parse(JSON.stringify(defaultProviderConfig));
        }

        const activeProviderSettings = settingsToBuild.apiSettings[activeProvider];
        if (uiElements?.apiKeyInput) {
            activeProviderSettings.apiKey = uiElements.apiKeyInput.value.trim();
        }
        if (Object.prototype.hasOwnProperty.call(activeProviderSettings, 'apiUrl') && uiElements?.apiUrlInput) {
            activeProviderSettings.apiUrl = uiElements.apiUrlInput.value.trim();
        }
        activeProviderSettings.selectedModelValue = window.currentSelectedModelValue ?? null;

        const rebuiltParams = {};
        for (const paramId in window.DEFAULT_SETTINGS.apiParameters) {
            const fallbackParam = this._currentAppSettings?.apiParameters?.[paramId]
                || window.DEFAULT_SETTINGS.apiParameters[paramId];
            const inputElement = document.getElementById(paramId);
            const toggleCheckbox = document.getElementById(`enable-${paramId}`);

            let value = fallbackParam.value;
            if (inputElement) {
                const parsedValue = parseFloat(inputElement.value);
                if (!Number.isNaN(parsedValue)) {
                    value = parsedValue;
                }
            }
            const isUnsupported = toggleCheckbox?.dataset?.unsupported === 'true';
            rebuiltParams[paramId] = {
                value: value,
                enabled: isUnsupported
                    ? Boolean(fallbackParam.enabled)
                    : (toggleCheckbox ? toggleCheckbox.checked : fallbackParam.enabled)
            };
        }
        settingsToBuild.apiParameters = rebuiltParams;

        return settingsToBuild;
    },

    saveSettings: function(settingsToSave) {
        if (!settingsToSave ||
            !Object.prototype.hasOwnProperty.call(settingsToSave, 'lastActiveProvider') ||
            !Object.prototype.hasOwnProperty.call(settingsToSave, 'enableStreaming') ||
            !Object.prototype.hasOwnProperty.call(settingsToSave, 'apiSettings') ||
            !Object.prototype.hasOwnProperty.call(settingsToSave, 'apiParameters')) {
            console.error("SettingsManager: Attempted to save invalid or incomplete settings object.");
            return;
        }
        try {
            localStorage.setItem('aiPlaygroundUserSettings', JSON.stringify(settingsToSave));
            this._currentAppSettings = JSON.parse(JSON.stringify(settingsToSave));
        } catch (error) {
            console.error("SettingsManager: Error saving settings to localStorage.");
        }
    }
};

window.SettingsManager = SettingsManager;
