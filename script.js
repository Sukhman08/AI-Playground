document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const settingsButton = document.querySelector('#settings-icon-placeholder button'); // More specific selector if icon is added
    const settingsDialog = document.getElementById('settings-dialog');
    const closeSettingsDialogButton = document.getElementById('close-settings-dialog');
    const tabLinks = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const providerSelect = document.getElementById('provider-select');
    const apiUrlGroup = document.getElementById('api-url-group');

    // --- Settings Dialog ---
    // Open dialog
    if (settingsButton) {
        settingsButton.addEventListener('click', () => {
            if (settingsDialog) settingsDialog.style.display = 'block';
        });
    }

    // Close dialog with button
    if (closeSettingsDialogButton) {
        closeSettingsDialogButton.addEventListener('click', () => {
            if (settingsDialog) settingsDialog.style.display = 'none';
        });
    }

    // Close dialog on outside click
    window.addEventListener('click', (event) => {
        if (event.target === settingsDialog) { // Check if the click is on the modal backdrop
            if (settingsDialog) settingsDialog.style.display = 'none';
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
