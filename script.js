// API Parameter Descriptions
const API_PARAM_DESCRIPTIONS = {
    "temperature": "Controls randomness: Lower values (e.g., 0.2) make the output more focused and deterministic, while higher values (e.g., 0.8) make it more random and creative. A value of 0 is deterministic.",
    "max-tokens": "The maximum number of tokens (words or pieces of words) that the model can generate in the response. This helps control the length of the output.",
    "top-p": "Controls diversity via nucleus sampling: A lower value (e.g., 0.1) means only the tokens comprising the top 10% probability mass are considered. A higher value (e.g., 0.9) allows for more diversity. Set to 1 to consider all tokens. Usually recommended to alter this or temperature, but not both.",
    "frequency-penalty": "Positive values penalize new tokens based on their existing frequency in the text so far, decreasing the model's likelihood to repeat the same line verbatim. Values typically range from 0.0 to 2.0.",
    "presence-penalty": "Positive values penalize new tokens based on whether they appear in the text so far, increasing the model's likelihood to talk about new topics. Values typically range from 0.0 to 2.0."
};

const predefinedModelOptions = [
    { text: "GPT-4 (OpenAI)", value: "gpt-4" },
    { text: "GPT-3.5-Turbo (OpenAI)", value: "gpt-3.5-turbo" },
    { text: "Gemini-Pro (Google)", value: "gemini-pro" },
    { text: "Davinci-002 (OpenAI)", value: "davinci-002" },
    { text: "Curie-001 (OpenAI)", value: "curie-001" },
    { text: "Bison-001 (Google)", value: "bison-001" }
];
let currentSelectedModelValue = null;

const predefinedProviderOptions = [
    { text: "OpenAI-Compatible", value: "openai" },
    { text: "Google AI", value: "googleai" }
];
let currentSelectedProviderValue = null;

const DEFAULT_SETTINGS = {
    apiSettings: {
        provider: predefinedProviderOptions.length > 0 ? predefinedProviderOptions[0].value : 'openai',
        apiKey: '',
        apiUrl: 'https://api.openai.com/v1',
        selectedModelValue: predefinedModelOptions.length > 0 ? predefinedModelOptions[0].value : null
    },
    apiParameters: {
        "temperature": { value: 0.7, enabled: true },
        "max-tokens": { value: 1024, enabled: true },
        "top-p": { value: 1.0, enabled: false },
        "frequency-penalty": { value: 0.0, enabled: false },
        "presence-penalty": { value: 0.0, enabled: false }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const settingsButton = document.getElementById('settings-button');
    const settingsDialog = document.getElementById('settings-dialog');
    const closeSettingsDialogButton = document.getElementById('close-settings-dialog');
    const tabLinks = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const apiUrlGroup = document.getElementById('api-url-group');
    const apiKeyInput = document.getElementById('api-key');
    const apiUrlInput = document.getElementById('api-url');

    const customProviderSelect = document.getElementById('custom-provider-select');
    const selectedProviderDisplay = customProviderSelect ? customProviderSelect.querySelector('.selected-value-display') : null;
    const selectedProviderNameSpan = document.getElementById('selected-provider-name');
    const providerOptionsList = document.getElementById('provider-options-list');

    const customModelSelect = document.getElementById('custom-model-select');
    const modelSelectedDisplay = customModelSelect ? customModelSelect.querySelector('.selected-value-display') : null;
    const modelSelectedNameSpan = document.getElementById('selected-model-name');
    const embeddedModelSearchInput = document.getElementById('embedded-model-search');
    const modelOptionsList = document.getElementById('model-options-list');
    const modelEmptyMessage = document.getElementById('model-empty-message');

    const helpIcons = document.querySelectorAll('.help-icon');
    let clickedTooltip = null;
    let hoveredTooltip = null;

    const apiParamsTab = document.getElementById('api-params-tab');
    const resetParamsButton = document.getElementById('reset-params-button');


    // --- saveSettings Function ---
    function saveSettings() {
        console.log("Saving settings...");
        const settingsToSave = {
            apiSettings: {
                provider: currentSelectedProviderValue,
                apiKey: apiKeyInput ? apiKeyInput.value : '',
                apiUrl: apiUrlInput ? apiUrlInput.value : '',
                selectedModelValue: currentSelectedModelValue
            },
            apiParameters: {}
        };

        for (const paramId in DEFAULT_SETTINGS.apiParameters) {
            const inputElement = document.getElementById(paramId);
            const toggleCheckbox = document.getElementById(`enable-${paramId}`);
            settingsToSave.apiParameters[paramId] = {
                value: inputElement ? parseFloat(inputElement.value) : DEFAULT_SETTINGS.apiParameters[paramId].value,
                enabled: toggleCheckbox ? toggleCheckbox.checked : DEFAULT_SETTINGS.apiParameters[paramId].enabled
            };
        }

        try {
            localStorage.setItem('aiPlaygroundUserSettings', JSON.stringify(settingsToSave));
            console.log("Settings saved to localStorage:", settingsToSave);
        } catch (error) {
            console.error("Error saving settings to localStorage:", error);
        }
    }

    // --- Helper Function Definitions ---
    function toggleApiUrlField(providerValue) {
        if (apiUrlGroup) {
            if (providerValue === 'openai') {
                apiUrlGroup.style.display = 'block';
            } else {
                apiUrlGroup.style.display = 'none';
            }
        } else {
            console.error('apiUrlGroup not found for toggleApiUrlField');
        }
    }

    function populateProviderOptions() {
        if (!providerOptionsList) return;
        providerOptionsList.innerHTML = '';
        predefinedProviderOptions.forEach(option => {
            const li = document.createElement('li');
            li.textContent = option.text;
            li.dataset.value = option.value;
            if (option.value === currentSelectedProviderValue) {
                li.classList.add('selected-option');
            }
            li.addEventListener('click', () => {
                if (selectedProviderNameSpan) selectedProviderNameSpan.textContent = option.text;
                const providerChanged = currentSelectedProviderValue !== option.value;
                currentSelectedProviderValue = option.value;
                if (providerChanged) {
                    toggleApiUrlField(currentSelectedProviderValue);
                    saveSettings();
                }
                populateProviderOptions();
                if (customProviderSelect) customProviderSelect.classList.remove('open');
            });
            providerOptionsList.appendChild(li);
        });
    }

    let activeModelOptions = [...predefinedModelOptions];
    function populateModelOptions(optionsToDisplay) {
        if (!modelOptionsList) return;
        modelOptionsList.innerHTML = '';
        if (optionsToDisplay.length === 0) {
            if (modelEmptyMessage) modelEmptyMessage.style.display = 'block';
        } else {
            if (modelEmptyMessage) modelEmptyMessage.style.display = 'none';
            optionsToDisplay.forEach(option => {
                const li = document.createElement('li');
                li.textContent = option.text;
                li.dataset.value = option.value;
                if (option.value === currentSelectedModelValue) {
                    li.classList.add('selected-option');
                }
                li.addEventListener('click', () => {
                    if (modelSelectedNameSpan) modelSelectedNameSpan.textContent = option.text;
                    if (currentSelectedModelValue !== option.value) {
                        currentSelectedModelValue = option.value;
                        saveSettings();
                    }
                    populateModelOptions(activeModelOptions);
                    if (customModelSelect) customModelSelect.classList.remove('open');
                });
                modelOptionsList.appendChild(li);
            });
        }
    }

    // --- Settings Loading Logic ---
    console.log("Loading settings...");
    let userSettings = null;
    try {
        const savedSettings = localStorage.getItem('aiPlaygroundUserSettings');
        if (savedSettings) {
            userSettings = JSON.parse(savedSettings);
            console.log("Loaded settings from localStorage:", userSettings);
        } else {
            console.log("No saved settings found, using defaults.");
        }
    } catch (error) {
        console.error("Error loading or parsing settings from localStorage:", error);
    }

    const settingsToApply = userSettings || DEFAULT_SETTINGS;
    const loadedApiSettings = settingsToApply.apiSettings;
    const loadedApiParameters = settingsToApply.apiParameters;

    if (selectedProviderNameSpan && providerOptionsList && customProviderSelect) {
        currentSelectedProviderValue = loadedApiSettings.provider || DEFAULT_SETTINGS.apiSettings.provider;
        const providerOption = predefinedProviderOptions.find(p => p.value === currentSelectedProviderValue);
        if (providerOption) {
            selectedProviderNameSpan.textContent = providerOption.text;
        } else {
            currentSelectedProviderValue = DEFAULT_SETTINGS.apiSettings.provider;
            const defaultProviderOption = predefinedProviderOptions.find(p => p.value === currentSelectedProviderValue);
            selectedProviderNameSpan.textContent = defaultProviderOption ? defaultProviderOption.text : 'Select Provider';
        }
        toggleApiUrlField(currentSelectedProviderValue);
    }

    if (apiKeyInput) apiKeyInput.value = loadedApiSettings.apiKey || '';
    if (apiUrlInput) {
        apiUrlInput.value = loadedApiSettings.apiUrl || '';
        if (currentSelectedProviderValue !== 'openai' && apiUrlInput.value === DEFAULT_SETTINGS.apiSettings.apiUrl) {
             if (!userSettings?.apiSettings?.apiUrl && (DEFAULT_SETTINGS.apiSettings.provider !== 'openai' || !DEFAULT_SETTINGS.apiSettings.apiUrl.includes('openai'))) {
                apiUrlInput.value = '';
             } else if (!userSettings?.apiSettings?.apiUrl) {
                apiUrlInput.value = '';
             }
        }
    }

    if (modelSelectedNameSpan && customModelSelect) {
        currentSelectedModelValue = loadedApiSettings.selectedModelValue || DEFAULT_SETTINGS.apiSettings.selectedModelValue;
        const modelOption = predefinedModelOptions.find(m => m.value === currentSelectedModelValue);
        if (modelOption) {
            modelSelectedNameSpan.textContent = modelOption.text;
        } else {
            currentSelectedModelValue = DEFAULT_SETTINGS.apiSettings.selectedModelValue;
            const defaultModelOption = predefinedModelOptions.find(m => m.value === currentSelectedModelValue);
            modelSelectedNameSpan.textContent = defaultModelOption ? defaultModelOption.text : 'Select a model...';
        }
    }

    if (loadedApiParameters && apiParamsTab) {
        for (const paramId in DEFAULT_SETTINGS.apiParameters) {
            const paramSettings = loadedApiParameters[paramId] || DEFAULT_SETTINGS.apiParameters[paramId];
            const inputElement = document.getElementById(paramId);
            const toggleCheckbox = document.getElementById(`enable-${paramId}`);

            if (inputElement) {
                inputElement.value = paramSettings.value;
                inputElement.addEventListener('input', saveSettings);
            }
            if (toggleCheckbox) {
                toggleCheckbox.checked = paramSettings.enabled;
                toggleCheckbox.addEventListener('change', () => {
                    if(inputElement) inputElement.disabled = !toggleCheckbox.checked;
                    saveSettings();
                });
                const changeEvent = new Event('change', { bubbles: true });
                toggleCheckbox.dispatchEvent(changeEvent);
            }
        }
    }
    console.log("Settings applied.");
    // --- END Settings Loading Logic ---

    // --- Setup Event Listeners and UI Initializations ---
    if (settingsButton && settingsDialog) {
        settingsButton.addEventListener('click', () => settingsDialog.classList.add('active'));
    }
    if (closeSettingsDialogButton && settingsDialog) {
        closeSettingsDialogButton.addEventListener('click', () => settingsDialog.classList.remove('active'));
    }

    const themeToggleButton = document.getElementById('theme-toggle-button');
    const currentTheme = localStorage.getItem('theme');
    function setTheme(theme) {
        document.body.classList.remove('light-mode', 'dark-mode');
        const sunIcon = document.querySelector('#theme-toggle-button .icon-sun');
        const moonIcon = document.querySelector('#theme-toggle-button .icon-moon');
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
    }
    if (currentTheme) setTheme(currentTheme); else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) setTheme('dark'); else setTheme('dark');
    if (themeToggleButton) themeToggleButton.addEventListener('click', () => setTheme(document.body.classList.contains('light-mode') ? 'dark' : 'light'));

    tabLinks.forEach(link => {
        link.addEventListener('click', () => {
            const tabId = link.dataset.tab;
            tabLinks.forEach(l => l.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            link.classList.add('active');
            const activeContent = document.getElementById(tabId);
            if (activeContent) activeContent.classList.add('active');
        });
    });

    if (customProviderSelect) populateProviderOptions();
    if (customModelSelect) populateModelOptions(activeModelOptions);

    if (customProviderSelect && selectedProviderDisplay) {
        selectedProviderDisplay.addEventListener('click', (event) => {
            event.stopPropagation();
            if (customModelSelect && customModelSelect.classList.contains('open')) customModelSelect.classList.remove('open');
            customProviderSelect.classList.toggle('open');
            if (customProviderSelect.classList.contains('open')) populateProviderOptions();
        });
    }

    if (customModelSelect && modelSelectedDisplay) {
        modelSelectedDisplay.addEventListener('click', (event) => {
            event.stopPropagation();
            if (customProviderSelect && customProviderSelect.classList.contains('open')) customProviderSelect.classList.remove('open');
            customModelSelect.classList.toggle('open');
            if (customModelSelect.classList.contains('open')) {
                populateModelOptions(activeModelOptions);
                if(embeddedModelSearchInput) embeddedModelSearchInput.focus();
            }
        });
        if (embeddedModelSearchInput) {
            embeddedModelSearchInput.addEventListener('input', () => {
                const searchTerm = embeddedModelSearchInput.value.toLowerCase();
                activeModelOptions = predefinedModelOptions.filter(option => option.text.toLowerCase().includes(searchTerm));
                populateModelOptions(activeModelOptions);
            });
            embeddedModelSearchInput.addEventListener('click', (event) => event.stopPropagation());
        }
    }

    function removeTooltip(tooltipElement, isClickRemoval) {
        if (tooltipElement) {
            tooltipElement.classList.remove('visible');
            setTimeout(() => {
                if (tooltipElement && tooltipElement.parentElement && !tooltipElement.classList.contains('visible')) {
                     tooltipElement.remove();
                }
            }, 200);
            if (isClickRemoval && tooltipElement === clickedTooltip) clickedTooltip = null;
            if (!isClickRemoval && tooltipElement === hoveredTooltip) hoveredTooltip = null;
        }
    }
    function showTooltip(icon, isClick) {
        const paramId = icon.dataset.paramId;
        const description = API_PARAM_DESCRIPTIONS[paramId];
        if (!description) return;
        if (isClick && clickedTooltip && clickedTooltip.dataset.tooltipFor === paramId) { removeTooltip(clickedTooltip, true); return; }
        if (clickedTooltip) removeTooltip(clickedTooltip, true);
        if (hoveredTooltip) removeTooltip(hoveredTooltip, false);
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
        if (isClick) clickedTooltip = tooltip; else hoveredTooltip = tooltip;
    }
    helpIcons.forEach(icon => {
        icon.addEventListener('click', (event) => { event.stopPropagation(); showTooltip(icon, true); });
        if (!window.matchMedia("(pointer: coarse)").matches) {
            icon.addEventListener('mouseenter', () => { if (!clickedTooltip) showTooltip(icon, false); });
            icon.addEventListener('mouseleave', () => { if (hoveredTooltip && hoveredTooltip !== clickedTooltip) removeTooltip(hoveredTooltip, false);});
        }
    });

    window.addEventListener('click', (event) => {
        if (settingsDialog && event.target === settingsDialog) settingsDialog.classList.remove('active');
        if (customModelSelect && !customModelSelect.contains(event.target) && customModelSelect.classList.contains('open')) customModelSelect.classList.remove('open');
        if (customProviderSelect && !customProviderSelect.contains(event.target) && customProviderSelect.classList.contains('open')) customProviderSelect.classList.remove('open');
        if (clickedTooltip) {
            let clickedOnTooltipOrItsIcon = false;
            if (clickedTooltip.contains(event.target)) clickedOnTooltipOrItsIcon = true;
            else { helpIcons.forEach(icon => { if (icon.contains(event.target) && clickedTooltip.dataset.tooltipFor === icon.dataset.paramId) clickedOnTooltipOrItsIcon = true; }); }
            if (!clickedOnTooltipOrItsIcon) removeTooltip(clickedTooltip, true);
        }
    });

    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
            if (this.scrollHeight > 200) { this.style.height = '200px'; this.style.overflowY = 'auto'; }
            else { this.style.overflowY = 'hidden'; }
        });
    }

    if (apiKeyInput) apiKeyInput.addEventListener('input', saveSettings);
    if (apiUrlInput) apiUrlInput.addEventListener('input', saveSettings);

    // Reset Parameters Button Logic
    if (resetParamsButton) {
        resetParamsButton.addEventListener('click', () => {
            console.log("Resetting API parameters to defaults...");
            if (confirm("Are you sure you want to reset all API parameters to their default values?")) {
                const defaultApiParams = DEFAULT_SETTINGS.apiParameters;
                for (const paramId in defaultApiParams) {
                    const paramDefaults = defaultApiParams[paramId];
                    const inputElement = document.getElementById(paramId);
                    const toggleCheckbox = document.getElementById(`enable-${paramId}`);

                    if (inputElement) {
                        inputElement.value = paramDefaults.value;
                    }
                    if (toggleCheckbox) {
                        toggleCheckbox.checked = paramDefaults.enabled;
                        // Manually trigger change event to update input's disabled state and UI
                        // The existing listener on this checkbox (added during settings load) will also call saveSettings.
                        const changeEvent = new Event('change', { bubbles: true });
                        toggleCheckbox.dispatchEvent(changeEvent);
                    }
                }
                // Explicitly call saveSettings() once after all defaults are applied.
                // This is fine, even if individual toggle listeners also called it.
                saveSettings();
                console.log("API parameters have been reset and saved.");
            }
        });
    }
});
