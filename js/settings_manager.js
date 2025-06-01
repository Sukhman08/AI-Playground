// js/settings_manager.js
// Depends on config.js for DEFAULT_SETTINGS (accessed via window.DEFAULT_SETTINGS)

const SettingsManager = {
    loadSettings: function() {
        console.log("SettingsManager: Loading settings...");
        let userSettings = null;
        try {
            const savedSettings = localStorage.getItem('aiPlaygroundUserSettings');
            if (savedSettings) {
                userSettings = JSON.parse(savedSettings);
                console.log("SettingsManager: Loaded settings from localStorage:", userSettings);

                // Integrity check / migration: Ensure all keys from DEFAULT_SETTINGS are present
                // This handles cases where new settings are added to DEFAULT_SETTINGS
                // and are missing from older saved settings.
                for (const key in window.DEFAULT_SETTINGS.apiSettings) {
                    if (!userSettings.apiSettings.hasOwnProperty(key)) {
                        console.warn(`SettingsManager: Missing apiSetting "${key}" in loaded settings. Using default.`);
                        userSettings.apiSettings[key] = window.DEFAULT_SETTINGS.apiSettings[key];
                    }
                }
                for (const key in window.DEFAULT_SETTINGS.apiParameters) {
                    if (!userSettings.apiParameters.hasOwnProperty(key)) {
                        console.warn(`SettingsManager: Missing apiParameter "${key}" in loaded settings. Using default.`);
                        userSettings.apiParameters[key] = window.DEFAULT_SETTINGS.apiParameters[key];
                    } else { // Also check for nested 'value' and 'enabled'
                        if (!userSettings.apiParameters[key].hasOwnProperty('value')) {
                            userSettings.apiParameters[key].value = window.DEFAULT_SETTINGS.apiParameters[key].value;
                        }
                        if (!userSettings.apiParameters[key].hasOwnProperty('enabled')) {
                            userSettings.apiParameters[key].enabled = window.DEFAULT_SETTINGS.apiParameters[key].enabled;
                        }
                    }
                }

            } else {
                console.log("SettingsManager: No saved settings found, using defaults.");
            }
        } catch (error) {
            console.error("SettingsManager: Error loading or parsing settings from localStorage:", error);
        }
        // Return a merged object: default settings overridden by user settings
        // This ensures that if userSettings is partial or a new default is added, it's covered.
        // However, the integrity check above should handle most cases.
        // A deep merge would be more robust if DEFAULT_SETTINGS structure changes drastically.
        // For now, the integrity check is a good step.
        // If userSettings is null (never saved or parse error), return a copy of DEFAULT_SETTINGS.
        return userSettings || JSON.parse(JSON.stringify(window.DEFAULT_SETTINGS));
    },

    saveSettings: function(settingsToSave) {
        console.log("SettingsManager: Saving settings...");
        if (!settingsToSave || !settingsToSave.apiSettings || !settingsToSave.apiParameters) {
            console.error("SettingsManager: Attempted to save invalid or incomplete settings object.", settingsToSave);
            return;
        }
        try {
            localStorage.setItem('aiPlaygroundUserSettings', JSON.stringify(settingsToSave));
            console.log("SettingsManager: Settings saved to localStorage:", settingsToSave);
        } catch (error) {
            console.error("SettingsManager: Error saving settings to localStorage:", error);
        }
    },

    getCurrentSettings: function(uiElements) {
        console.log("SettingsManager: Getting current settings from UI...");
        // Uses global state vars currentSelectedProviderValue and currentSelectedModelValue
        // which are assumed to be updated by UI handlers.
        const settings = {
            apiSettings: {
                provider: window.currentSelectedProviderValue,
                apiKey: uiElements.apiKeyInput?.value || '',
                apiUrl: uiElements.apiUrlInput?.value || '',
                selectedModelValue: window.currentSelectedModelValue
            },
            apiParameters: {}
        };

        for (const paramId in window.DEFAULT_SETTINGS.apiParameters) {
            const inputElement = document.getElementById(paramId); // Assuming direct ID access is fine here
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

            settings.apiParameters[paramId] = {
                value: value,
                enabled: toggleCheckbox ? toggleCheckbox.checked : window.DEFAULT_SETTINGS.apiParameters[paramId].enabled
            };
        }
        console.log("SettingsManager: Current settings from UI:", settings);
        return settings;
    }
};

window.SettingsManager = SettingsManager;
