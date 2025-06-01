// js/settings_manager.js
// Depends on config.js for DEFAULT_SETTINGS (accessed via window.DEFAULT_SETTINGS)
// and predefinedProviderOptions (accessed via window.predefinedProviderOptions)

const SettingsManager = {
    _currentAppSettings: null, // Internal cache of the full settings state

    loadSettings: function() {
        console.log("SettingsManager: Loading settings...");
        let loadedUserSettings = null;
        try {
            const savedSettingsString = localStorage.getItem('aiPlaygroundUserSettings');
            if (savedSettingsString) {
                loadedUserSettings = JSON.parse(savedSettingsString);
                console.log("SettingsManager: Loaded settings from localStorage:", loadedUserSettings);
            } else {
                console.log("SettingsManager: No saved settings found in localStorage. Using defaults.");
            }
        } catch (error) {
            console.error("SettingsManager: Error loading or parsing settings from localStorage:", error);
            localStorage.removeItem('aiPlaygroundUserSettings');
        }

        const finalSettings = JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));

        if (loadedUserSettings) {
            if (loadedUserSettings.hasOwnProperty('lastActiveProvider')) {
                const providerExists = window.predefinedProviderOptions.some(
                    p => p.value === loadedUserSettings.lastActiveProvider
                );
                if (providerExists) {
                    finalSettings.lastActiveProvider = loadedUserSettings.lastActiveProvider;
                } else {
                    console.warn(`SettingsManager: Saved lastActiveProvider "${loadedUserSettings.lastActiveProvider}" is no longer valid. Falling back to default: "${finalSettings.lastActiveProvider}".`);
                }
            }

            // Merge enableStreaming
            if (loadedUserSettings.hasOwnProperty('enableStreaming')) {
                finalSettings.enableStreaming = loadedUserSettings.enableStreaming;
            }

            if (loadedUserSettings.apiSettings && typeof loadedUserSettings.apiSettings === 'object') {
                for (const providerId in loadedUserSettings.apiSettings) {
                    if (finalSettings.apiSettings.hasOwnProperty(providerId)) {
                        const loadedProviderSettings = loadedUserSettings.apiSettings[providerId];
                        const defaultProviderSettings = finalSettings.apiSettings[providerId];

                        if (loadedProviderSettings.hasOwnProperty('apiKey')) {
                            defaultProviderSettings.apiKey = loadedProviderSettings.apiKey;
                        }
                        if (loadedProviderSettings.hasOwnProperty('apiUrl') && defaultProviderSettings.hasOwnProperty('apiUrl')) {
                            defaultProviderSettings.apiUrl = loadedProviderSettings.apiUrl;
                        } else if (loadedProviderSettings.hasOwnProperty('apiUrl') && !defaultProviderSettings.hasOwnProperty('apiUrl')) {
                            console.warn(`SettingsManager: Loaded apiUrl for provider "${providerId}" but this provider does not use apiUrl in current defaults. Ignoring.`);
                        }
                        if (loadedProviderSettings.hasOwnProperty('selectedModelValue')) {
                            defaultProviderSettings.selectedModelValue = loadedProviderSettings.selectedModelValue;
                        }
                    } else {
                        console.warn(`SettingsManager: Saved settings for provider "${providerId}" are ignored as this provider is not in current defaults.`);
                    }
                }
            }

            if (loadedUserSettings.apiParameters && typeof loadedUserSettings.apiParameters === 'object') {
                for (const paramId in loadedUserSettings.apiParameters) {
                    if (finalSettings.apiParameters.hasOwnProperty(paramId)) {
                        const loadedParam = loadedUserSettings.apiParameters[paramId];
                        const defaultParam = finalSettings.apiParameters[paramId];
                        if (loadedParam.hasOwnProperty('value')) {
                            defaultParam.value = loadedParam.value;
                        }
                        if (loadedParam.hasOwnProperty('enabled')) {
                            defaultParam.enabled = loadedParam.enabled;
                        }
                    }
                }
            }
        }

        this._currentAppSettings = JSON.parse(JSON.stringify(finalSettings));

        console.log("SettingsManager: Final settings to apply (after merge):", finalSettings);
        return finalSettings;
    },

    getCurrentSettings: function(uiElements) {
        // --- BEGIN ADDED LOGS ---
        console.log("[DEBUG] SettingsManager.getCurrentSettings called.");
        console.log("[DEBUG] uiElements available:", uiElements ? 'Yes' : 'No');
        if (uiElements) {
            console.log("[DEBUG] uiElements.apiKeyInput value:", uiElements.apiKeyInput?.value);
            console.log("[DEBUG] uiElements.apiUrlInput value:", uiElements.apiUrlInput?.value);
            console.log("[DEBUG] uiElements.streamToggleCheckbox checked:", uiElements.streamToggleCheckbox?.checked);
        }
        console.log("[DEBUG] window.currentSelectedProviderValue:", window.currentSelectedProviderValue);
        console.log("[DEBUG] window.currentSelectedModelValue:", window.currentSelectedModelValue);
        // --- END ADDED LOGS ---

        let settingsToBuild = this._currentAppSettings ?
                               JSON.parse(JSON.stringify(this._currentAppSettings)) :
                               JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));

        settingsToBuild.lastActiveProvider = window.currentSelectedProviderValue;
        settingsToBuild.enableStreaming = uiElements.streamToggleCheckbox?.checked ?? false;


        if (!settingsToBuild.apiSettings[window.currentSelectedProviderValue]) {
            console.log(`[DEBUG] No existing apiSettings for provider ${window.currentSelectedProviderValue}, initializing from DEFAULT_SETTINGS.`);
            settingsToBuild.apiSettings[window.currentSelectedProviderValue] =
                JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS.apiSettings[window.currentSelectedProviderValue] ||
                                         { apiKey: '', selectedModelValue: null }));
            if (window.currentSelectedProviderValue === 'openai' && !settingsToBuild.apiSettings[window.currentSelectedProviderValue].hasOwnProperty('apiUrl')) {
                 settingsToBuild.apiSettings[window.currentSelectedProviderValue].apiUrl = window.DEFAULT_SETTINGS.apiSettings.openai.apiUrl;
            }
        }

        const activeProviderSettings = settingsToBuild.apiSettings[window.currentSelectedProviderValue];
        // --- BEGIN ADDED LOGS for activeProviderSettings before assignment ---
        console.log("[DEBUG] activeProviderSettings for provider '"+window.currentSelectedProviderValue+"' (before UI update):", JSON.parse(JSON.stringify(activeProviderSettings)));
        // --- END ADDED LOGS ---

        activeProviderSettings.apiKey = uiElements.apiKeyInput?.value.trim() || '';
        if (activeProviderSettings.hasOwnProperty('apiUrl')) {
            activeProviderSettings.apiUrl = uiElements.apiUrlInput?.value.trim() || '';
        }
        activeProviderSettings.selectedModelValue = window.currentSelectedModelValue;

        // --- BEGIN ADDED LOGS for activeProviderSettings after assignment ---
        console.log("[DEBUG] activeProviderSettings for provider '"+window.currentSelectedProviderValue+"' (after UI update):", JSON.parse(JSON.stringify(activeProviderSettings)));
        // --- END ADDED LOGS ---

        // Rebuild apiParameters from scratch based on current UI state
        settingsToBuild.apiParameters = {};
        for (const paramId in window.DEFAULT_SETTINGS.apiParameters) {
            // uiElements might not contain direct references to each parameter input if they are many.
            // It's common to get them by ID directly here or pass apiParamsTab from uiElements.
            const inputElement = document.getElementById(paramId);
            const toggleCheckbox = document.getElementById(`enable-${paramId}`);

            let value = window.DEFAULT_SETTINGS.apiParameters[paramId].value;
            if (inputElement) {
                const parsedValue = parseFloat(inputElement.value);
                if (!isNaN(parsedValue)) {
                    value = parsedValue;
                } else {
                    console.warn(`SettingsManager: Could not parse float for ${paramId}, using default. Value was: ${inputElement.value}`);
                }
            }
            settingsToBuild.apiParameters[paramId] = {
                value: value,
                enabled: toggleCheckbox ? toggleCheckbox.checked : window.DEFAULT_SETTINGS.apiParameters[paramId].enabled
            };
        }

        // --- BEGIN ADDED LOGS for final object ---
        console.log("[DEBUG] SettingsManager.getCurrentSettings returning:", JSON.parse(JSON.stringify(settingsToBuild))); // Using stringify without formatting for brevity in one line
        // --- END ADDED LOGS ---
        return settingsToBuild;
    },

    saveSettings: function(settingsToSave) {
        console.log("SettingsManager: Saving settings:", settingsToSave);
        if (!settingsToSave ||
            !settingsToSave.hasOwnProperty('lastActiveProvider') ||
            !settingsToSave.hasOwnProperty('enableStreaming') ||
            !settingsToSave.hasOwnProperty('apiSettings') ||
            !settingsToSave.hasOwnProperty('apiParameters')) {
            console.error("SettingsManager: Attempted to save invalid or incomplete settings object (missing top-level keys).", settingsToSave);
            return;
        }
        try {
            localStorage.setItem('aiPlaygroundUserSettings', JSON.stringify(settingsToSave));
            this._currentAppSettings = JSON.parse(JSON.stringify(settingsToSave));
            console.log("SettingsManager: Settings saved to localStorage and internal cache updated.");
        } catch (error) {
            console.error("SettingsManager: Error saving settings to localStorage:", error);
        }
    }
};

window.SettingsManager = SettingsManager;
