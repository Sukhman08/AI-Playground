// Define modelOptions directly if the original select is removed
const predefinedModelOptions = [
    { text: "GPT-4 (OpenAI)", value: "gpt-4" },
    { text: "GPT-3.5-Turbo (OpenAI)", value: "gpt-3.5-turbo" },
    { text: "Gemini-Pro (Google)", value: "gemini-pro" },
    { text: "Davinci-002 (OpenAI)", value: "davinci-002" },
    { text: "Curie-001 (OpenAI)", value: "curie-001" },
    { text: "Bison-001 (Google)", value: "bison-001" }
];
let currentSelectedModelValue = null;

// Define providerOptions directly
const predefinedProviderOptions = [
    { text: "OpenAI-Compatible", value: "openai" },
    { text: "Google AI", value: "googleai" }
];
let currentSelectedProviderValue = null;

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const settingsButton = document.getElementById('settings-button');
    const settingsDialog = document.getElementById('settings-dialog');
    const closeSettingsDialogButton = document.getElementById('close-settings-dialog');
    const tabLinks = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const apiUrlGroup = document.getElementById('api-url-group');

    // --- Settings Dialog ---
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

    // Close settings dialog with button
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

    // --- Theme Switching ---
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

    // --- Tab Switching ---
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

    // --- Refactored Conditional API URL Field ---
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

    // --- Custom Provider Select Dropdown ---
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

    // --- Custom Model Select Dropdown ---
    const customModelSelect = document.getElementById('custom-model-select');
    const selectedModelDisplay = customModelSelect ? customModelSelect.querySelector('.selected-value-display') : null;
    const selectedModelNameSpan = document.getElementById('selected-model-name');
    // const modelOptionsPanel = customModelSelect ? customModelSelect.querySelector('.options-panel') : null; // Not directly used later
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
                    if (selectedModelNameSpan) selectedModelNameSpan.textContent = option.text;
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
        if (selectedModelDisplay) {
            selectedModelDisplay.addEventListener('click', (event) => {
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

    // --- Unified Window Click Listener for Closing Custom Dropdowns & Settings Dialog ---
    window.addEventListener('click', (event) => {
        if (settingsDialog && event.target === settingsDialog) {
            console.log('Clicked outside modal content (on backdrop).');
            settingsDialog.classList.remove('active');
            console.log('Dialog active class removed due to outside click. Current classes:', settingsDialog.className);
        }
        if (customModelSelect && !customModelSelect.contains(event.target) && customModelSelect.classList.contains('open')) {
            customModelSelect.classList.remove('open');
        }
        if (customProviderSelect && !customProviderSelect.contains(event.target) && customProviderSelect.classList.contains('open')) {
            customProviderSelect.classList.remove('open');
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
                // Set initial state based on checkbox's default checked status
                controlledInput.disabled = !checkbox.checked;

                // Add event listener for changes
                checkbox.addEventListener('change', () => {
                    controlledInput.disabled = !checkbox.checked;
                });
            } else {
                console.warn(`Controlled input not found for toggle: ${controlledInputId}`);
            }
        });
    }
});
