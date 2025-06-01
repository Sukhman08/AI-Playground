document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const settingsButton = document.getElementById('settings-button');
    const settingsDialog = document.getElementById('settings-dialog');
    const closeSettingsDialogButton = document.getElementById('close-settings-dialog');
    const tabLinks = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const providerSelect = document.getElementById('provider-select');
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

    // --- Theme Switching ---
    const themeToggleButton = document.getElementById('theme-toggle-button');
    const currentTheme = localStorage.getItem('theme');

    // Function to set the theme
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

    // Apply saved theme on initial load
    if (currentTheme) {
        setTheme(currentTheme);
    } else {
        // Default to dark theme if no preference is saved
        // Check if system prefers dark mode, otherwise default to dark
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && !currentTheme) {
             setTheme('dark');
        } else if (!currentTheme) {
             setTheme('dark'); // Fallback default
        }
    }

    // Event listener for the theme toggle button
    if (themeToggleButton) {
        themeToggleButton.addEventListener('click', () => {
            let newTheme = 'dark'; // Default to dark
            if (document.body.classList.contains('dark-mode') || !document.body.classList.contains('light-mode')) {
                newTheme = 'light';
            }
            setTheme(newTheme);
        });
    }

    // Close dialog with button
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

    // Close dialog on outside click
    window.addEventListener('click', (event) => {
        // console.log('Window click detected. Target:', event.target); // Can be very noisy
        if (event.target === settingsDialog) {
            console.log('Clicked outside modal content (on backdrop).');
            if (settingsDialog) {
                settingsDialog.classList.remove('active');
                console.log('Dialog active class removed due to outside click. Current classes:', settingsDialog.className);
            }
        }
    });

    // --- Tab Switching ---
    tabLinks.forEach(link => {
        link.addEventListener('click', () => {
            const tabId = link.dataset.tab;

            // Remove active class from all tabs and contents
            tabLinks.forEach(l => l.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            // Add active class to clicked tab and corresponding content
            link.classList.add('active');
            const activeContent = document.getElementById(tabId);
            if (activeContent) {
                activeContent.classList.add('active');
            }
        });
    });

    // --- Conditional API URL Field ---
    function toggleApiUrlField() {
        if (providerSelect && apiUrlGroup) {
            if (providerSelect.value === 'openai') {
                apiUrlGroup.style.display = 'block';
            } else {
                apiUrlGroup.style.display = 'none';
            }
        }
    }

    // Initial check for API URL field visibility
    toggleApiUrlField();

    // Add event listener for provider change
    if (providerSelect) {
        providerSelect.addEventListener('change', toggleApiUrlField);
    }

    // --- Model Search/Filter ---
    const modelSearchInput = document.getElementById('model-search-input');
    const modelSelect = document.getElementById('model-select');
    let modelOptions = [];

    // Store initial model options
    if (modelSelect) {
        Array.from(modelSelect.options).forEach(option => {
            modelOptions.push({ text: option.text, value: option.value });
        });
    }

    // Filter models based on search input
    if (modelSearchInput && modelSelect) {
        const originalOptionsParent = modelSelect.parentElement; // To append message
        let emptyMessageEl = null;

        modelSearchInput.addEventListener('input', (event) => {
            const searchTerm = event.target.value.toLowerCase();
            modelSelect.innerHTML = ''; // Clear current options

            if (emptyMessageEl) {
                emptyMessageEl.remove();
                emptyMessageEl = null;
            }

            const filteredOptions = modelOptions.filter(option =>
                option.text.toLowerCase().includes(searchTerm)
            );

            if (filteredOptions.length > 0) {
                modelSelect.style.display = ''; // Show select if results
                filteredOptions.forEach(option => {
                    const newOption = document.createElement('option');
                    newOption.value = option.value;
                    newOption.textContent = option.text;
                    modelSelect.appendChild(newOption);
                });
            } else {
                modelSelect.style.display = 'none'; // Hide select if no results
                emptyMessageEl = document.createElement('div');
                emptyMessageEl.id = 'model-select-empty-message';
                emptyMessageEl.textContent = 'No models found.';
                originalOptionsParent.appendChild(emptyMessageEl);
            }
        });
    }

    // --- Auto-adjust textarea height for chat input ---
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('input', function() {
            this.style.height = 'auto'; // Reset height
            this.style.height = (this.scrollHeight) + 'px'; // Set to scroll height
            // Max height to prevent infinite growth
            if (this.scrollHeight > 200) { // e.g., max height of 200px
                 this.style.height = '200px';
                 this.style.overflowY = 'auto'; // Show scrollbar if max height is reached
            } else {
                 this.style.overflowY = 'hidden'; // Hide scrollbar if not needed
            }
        });
    }
});
