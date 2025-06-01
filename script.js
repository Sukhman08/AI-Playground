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

document.addEventListener('DOMContentLoaded', () => {
    const settingsButton = document.getElementById('settings-button');
    const settingsDialog = document.getElementById('settings-dialog');
    const closeSettingsDialogButton = document.getElementById('close-settings-dialog');
    const tabLinks = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const apiUrlGroup = document.getElementById('api-url-group');

    console.log('Setting up settings dialog interaction...');
    if (settingsButton && settingsDialog) {
        console.log('Settings button and dialog found:', settingsButton, settingsDialog);
        settingsButton.addEventListener('click', () => {
            console.log('Settings button clicked!');
            settingsDialog.classList.add('active');
            console.log('Dialog active class added. Current classes:', settingsDialog.className);
        });
    } else {
        console.error('Settings button or dialog not found!', settingsButton, settingsDialog);
    }

    if (closeSettingsDialogButton && settingsDialog) {
        console.log('Close button found:', closeSettingsDialogButton);
        closeSettingsDialogButton.addEventListener('click', () => {
            console.log('Close button clicked!');
            settingsDialog.classList.remove('active');
            console.log('Dialog active class removed. Current classes:', settingsDialog.className);
        });
    } else {
        console.error('Close button for settings dialog not found!', closeSettingsDialogButton);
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

    if (currentTheme) {
        setTheme(currentTheme);
    } else {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
             setTheme('dark');
        } else {
             setTheme('dark');
        }
    }

    if (themeToggleButton) {
        themeToggleButton.addEventListener('click', () => {
            let newTheme = document.body.classList.contains('light-mode') ? 'dark' : 'light';
            setTheme(newTheme);
        });
    }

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

    const customProviderSelect = document.getElementById('custom-provider-select');
    const selectedProviderDisplay = customProviderSelect ? customProviderSelect.querySelector('.selected-value-display') : null;
    const selectedProviderNameSpan = document.getElementById('selected-provider-name');
    const providerOptionsList = document.getElementById('provider-options-list');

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
                if (currentSelectedProviderValue !== option.value) {
                    currentSelectedProviderValue = option.value;
                    toggleApiUrlField(currentSelectedProviderValue);
                }
                populateProviderOptions();
                if (customProviderSelect) customProviderSelect.classList.remove('open');
            });
            providerOptionsList.appendChild(li);
        });
    }

    if (customProviderSelect) {
        if (predefinedProviderOptions.length > 0 && !currentSelectedProviderValue) {
            currentSelectedProviderValue = predefinedProviderOptions[0].value;
            if (selectedProviderNameSpan) selectedProviderNameSpan.textContent = predefinedProviderOptions[0].text;
        }
        populateProviderOptions();
        toggleApiUrlField(currentSelectedProviderValue);

        if (selectedProviderDisplay) {
            selectedProviderDisplay.addEventListener('click', (event) => {
                event.stopPropagation();
                if (customModelSelect && customModelSelect.classList.contains('open')) {
                    customModelSelect.classList.remove('open');
                }
                customProviderSelect.classList.toggle('open');
                if (customProviderSelect.classList.contains('open')) {
                    populateProviderOptions();
                }
            });
        }
    }

    const customModelSelect = document.getElementById('custom-model-select');
    const modelSelectedDisplay = customModelSelect ? customModelSelect.querySelector('.selected-value-display') : null;
    const modelSelectedNameSpan = document.getElementById('selected-model-name');
    const embeddedModelSearchInput = document.getElementById('embedded-model-search');
    const modelOptionsList = document.getElementById('model-options-list');
    const modelEmptyMessage = document.getElementById('model-empty-message');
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
                    currentSelectedModelValue = option.value;
                    populateModelOptions(activeModelOptions);
                    if (customModelSelect) customModelSelect.classList.remove('open');
                });
                modelOptionsList.appendChild(li);
            });
        }
    }

    if (customModelSelect) {
        populateModelOptions(activeModelOptions);
        if (modelSelectedDisplay) {
            modelSelectedDisplay.addEventListener('click', (event) => {
                event.stopPropagation();
                if (customProviderSelect && customProviderSelect.classList.contains('open')) {
                    customProviderSelect.classList.remove('open');
                }
                customModelSelect.classList.toggle('open');
                if (customModelSelect.classList.contains('open')) {
                    populateModelOptions(activeModelOptions);
                    if(embeddedModelSearchInput) embeddedModelSearchInput.focus();
                }
            });
        }
        if (embeddedModelSearchInput) {
            embeddedModelSearchInput.addEventListener('input', () => {
                const searchTerm = embeddedModelSearchInput.value.toLowerCase();
                activeModelOptions = predefinedModelOptions.filter(option =>
                    option.text.toLowerCase().includes(searchTerm)
                );
                populateModelOptions(activeModelOptions);
            });
            embeddedModelSearchInput.addEventListener('click', (event) => event.stopPropagation());
        }
    }

    // --- Help Icon Tooltip Logic (with Hover for Desktop) ---
    const helpIcons = document.querySelectorAll('.help-icon');
    let clickedTooltip = null;
    let hoveredTooltip = null;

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

        if (isClick && clickedTooltip && clickedTooltip.dataset.tooltipFor === paramId) {
            removeTooltip(clickedTooltip, true);
            return;
        }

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

        if (isClick) {
            clickedTooltip = tooltip;
        } else {
            hoveredTooltip = tooltip;
        }
    }

    helpIcons.forEach(icon => {
        icon.addEventListener('click', (event) => {
            event.stopPropagation();
            showTooltip(icon, true);
        });

        if (!window.matchMedia("(pointer: coarse)").matches) {
            icon.addEventListener('mouseenter', () => {
                if (!clickedTooltip) {
                    showTooltip(icon, false);
                }
            });
            icon.addEventListener('mouseleave', () => {
                if (hoveredTooltip && hoveredTooltip !== clickedTooltip) {
                     removeTooltip(hoveredTooltip, false);
                }
            });
        }
    });

    // --- Unified Window Click Listener (Consolidated) ---
    window.addEventListener('click', (event) => {
        if (settingsDialog && event.target === settingsDialog) {
            settingsDialog.classList.remove('active');
        }
        if (customModelSelect && !customModelSelect.contains(event.target) && customModelSelect.classList.contains('open')) {
            customModelSelect.classList.remove('open');
        }
        if (customProviderSelect && !customProviderSelect.contains(event.target) && customProviderSelect.classList.contains('open')) {
            customProviderSelect.classList.remove('open');
        }

        // Logic for closing clickedTooltip
        if (clickedTooltip) {
            let clickedOnTooltipOrItsIcon = false;
            if (clickedTooltip.contains(event.target)) {
                clickedOnTooltipOrItsIcon = true;
            } else {
                helpIcons.forEach(icon => {
                    if (icon.contains(event.target) && clickedTooltip.dataset.tooltipFor === icon.dataset.paramId) {
                        clickedOnTooltipOrItsIcon = true;
                    }
                });
            }
            if (!clickedOnTooltipOrItsIcon) {
                removeTooltip(clickedTooltip, true);
            }
        }
    });

    // --- Auto-adjust textarea height for chat input ---
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
            if (this.scrollHeight > 200) {
                 this.style.height = '200px';
                 this.style.overflowY = 'auto';
            } else {
                 this.style.overflowY = 'hidden';
            }
        });
    }

    // --- API Parameter Toggle Switch Interaction ---
    const apiParamsTab = document.getElementById('api-params-tab');
    if (apiParamsTab) {
        const toggleSwitches = apiParamsTab.querySelectorAll('.toggle-switch input[type="checkbox"]');
        toggleSwitches.forEach(checkbox => {
            const controlledInputId = checkbox.dataset.controlsInput;
            const controlledInput = document.getElementById(controlledInputId);
            if (controlledInput) {
                controlledInput.disabled = !checkbox.checked;
                checkbox.addEventListener('change', () => {
                    controlledInput.disabled = !checkbox.checked;
                });
            } else {
                console.warn(`Controlled input not found for toggle: ${controlledInputId}`);
            }
        });
    }
});
