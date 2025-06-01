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
            // If not in loadedUserSettings, it will retain the value from DEFAULT_SETTINGS clone.

            if (loadedUserSettings.apiSettings && typeof loadedUserSettings.apiSettings === 'object') {
                for (const providerId in loadedUserSettings.apiSettings) {
                    if (finalSettings.apiSettings.hasOwnProperty(providerId)) {
                        const loadedProviderSettings = loadedUserSettings.apiSettings[providerId];
                        const defaultProviderSettings = finalSettings.apiSettings[providerId]; // This is actually finalSettings' copy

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

        // Store the fully merged settings internally after loading
        this._currentAppSettings = JSON.parse(JSON.stringify(finalSettings));

        console.log("SettingsManager: Final settings to apply (after merge):", finalSettings);
        return finalSettings;
    },

    getCurrentSettings: function(uiElements) {
        // Start with a clone of the last known full settings state (or defaults if never loaded)
        let settingsToBuild = this._currentAppSettings ?
                               JSON.parse(JSON.stringify(this._currentAppSettings)) :
                               JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));

        // Update lastActiveProvider from global state
        settingsToBuild.lastActiveProvider = window.currentSelectedProviderValue;

        // Update enableStreaming from UI
        settingsToBuild.enableStreaming = uiElements.streamToggleCheckbox?.checked ?? false; // Default to false if element not found

        // Ensure the structure for the current provider exists in apiSettings
        if (!settingsToBuild.apiSettings[window.currentSelectedProviderValue]) {
            // If this provider wasn't in defaults or loaded settings (e.g. a new provider added to config)
            // Initialize it from default structure for that provider type if possible.
            settingsToBuild.apiSettings[window.currentSelectedProviderValue] =
                JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS.apiSettings[window.currentSelectedProviderValue] ||
                                         { apiKey: '', selectedModelValue: null })); // Basic fallback
             // For OpenAI, ensure apiUrl is present if it was a new provider type not in defaults initially
            if (window.currentSelectedProviderValue === 'openai' && !settingsToBuild.apiSettings[window.currentSelectedProviderValue].hasOwnProperty('apiUrl')) {
                 settingsToBuild.apiSettings[window.currentSelectedProviderValue].apiUrl = window.DEFAULT_SETTINGS.apiSettings.openai.apiUrl;
            }
        }

        // Update API settings for the CURRENTLY ACTIVE provider
        const activeProviderSettings = settingsToBuild.apiSettings[window.currentSelectedProviderValue];
        activeProviderSettings.apiKey = uiElements.apiKeyInput?.value.trim() || '';
        if (activeProviderSettings.hasOwnProperty('apiUrl')) {
            activeProviderSettings.apiUrl = uiElements.apiUrlInput?.value.trim() || '';
        }
        activeProviderSettings.selectedModelValue = window.currentSelectedModelValue;

        // Update API Parameters (this part is global, not provider-specific)
        // settingsToBuild.apiParameters is already a clone of the last known state or defaults.
        // We just need to update its values from the UI.
        for (const paramId in window.DEFAULT_SETTINGS.apiParameters) {
            if (settingsToBuild.apiParameters.hasOwnProperty(paramId)) { // Should always be true if initialized from defaults
                const inputElement = document.getElementById(paramId);
                const toggleCheckbox = document.getElementById(`enable-${paramId}`);

                let value = window.DEFAULT_SETTINGS.apiParameters[paramId].value; // Default
                if (inputElement) {
                    const parsedValue = parseFloat(inputElement.value);
                    if (!isNaN(parsedValue)) {
                        value = parsedValue;
                    } else {
                        console.warn(`SettingsManager: Could not parse float for ${paramId}, using default. Value was: ${inputElement.value}`);
                    }
                }
                settingsToBuild.apiParameters[paramId].value = value;
                settingsToBuild.apiParameters[paramId].enabled = toggleCheckbox ? toggleCheckbox.checked : window.DEFAULT_SETTINGS.apiParameters[paramId].enabled;
            }
        }

        return settingsToBuild;
    },

    saveSettings: function(settingsToSave) {
        console.log("SettingsManager: Saving settings:", settingsToSave);
        // Ensure all top-level keys are present for a valid save
        if (!settingsToSave ||
            !settingsToSave.hasOwnProperty('lastActiveProvider') ||
            !settingsToSave.hasOwnProperty('enableStreaming') || // Added check for enableStreaming
            !settingsToSave.hasOwnProperty('apiSettings') ||
            !settingsToSave.hasOwnProperty('apiParameters')) {
            console.error("SettingsManager: Attempted to save invalid or incomplete settings object (missing top-level keys).", settingsToSave);
            return;
        }
        try {
            localStorage.setItem('aiPlaygroundUserSettings', JSON.stringify(settingsToSave));
            // Update internal cache after successful save
            this._currentAppSettings = JSON.parse(JSON.stringify(settingsToSave));
            console.log("SettingsManager: Settings saved to localStorage and internal cache updated.");
        } catch (error) {
            console.error("SettingsManager: Error saving settings to localStorage:", error);
        }
    }
};

window.SettingsManager = SettingsManager;
