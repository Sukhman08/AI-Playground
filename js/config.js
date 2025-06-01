// js/config.js

// Predefined options for providers (can be extended)
const predefinedProviderOptions = [
    { text: "OpenAI-Compatible", value: "openai" },
    { text: "Google AI", value: "googleai" }
];

// Initial structure or fallback for model options.
// Actual models will be populated by API calls or could be defaults here.
const predefinedModelOptions = [
    // Example: { text: "GPT-4 (OpenAI Default)", value: "gpt-4" }
    // For now, main.js will populate this initially based on provider or saved settings.
    // Let's have a placeholder if no models are loaded.
    { text: "Select a model...", value: "" }
];

const DEFAULT_SETTINGS = {
    apiSettings: {
        provider: predefinedProviderOptions.length > 0 ? predefinedProviderOptions[0].value : 'openai',
        apiKey: '',
        apiUrl: 'https://api.openai.com/v1', // Default for OpenAI-compatible
        selectedModelValue: null
    },
    apiParameters: {
        "temperature": { value: 0.7, enabled: true },
        "max-tokens": { value: 1024, enabled: true },
        "top-p": { value: 1.0, enabled: false },
        "frequency-penalty": { value: 0.0, enabled: false },
        "presence-penalty": { value: 0.0, enabled: false }
    }
};

const API_PARAM_DESCRIPTIONS = {
    "temperature": "Controls randomness: Lower values (e.g., 0.2) make the output more focused and deterministic, while higher values (e.g., 0.8) make it more random and creative. A value of 0 is deterministic.",
    "max-tokens": "The maximum number of tokens (words or pieces of words) that the model can generate in the response. This helps control the length of the output.",
    "top-p": "Controls diversity via nucleus sampling: A lower value (e.g., 0.1) means only the tokens comprising the top 10% probability mass are considered. A higher value (e.g., 0.9) allows for more diversity. Set to 1 to consider all tokens. Usually recommended to alter this or temperature, but not both.",
    "frequency-penalty": "Positive values penalize new tokens based on their existing frequency in the text so far, decreasing the model's likelihood to repeat the same line verbatim. Values typically range from 0.0 to 2.0.",
    "presence-penalty": "Positive values penalize new tokens based on whether they appear in the text so far, increasing the model's likelihood to talk about new topics. Values typically range from 0.0 to 2.0."
};

// Global state variables - these will be managed by settings_manager and main.js
// They are initialized here with defaults but will be updated by loaded settings in main.js
let currentSelectedProviderValue = DEFAULT_SETTINGS.apiSettings.provider;
let currentSelectedModelValue = DEFAULT_SETTINGS.apiSettings.selectedModelValue;

// Make constants available for other scripts if using simple global scope (not modules)
// If using ES6 modules, these would be exported. For this project, assume global for simplicity of setup.
window.predefinedProviderOptions = predefinedProviderOptions;
window.predefinedModelOptions = predefinedModelOptions; // This will be more dynamic later
window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
window.API_PARAM_DESCRIPTIONS = API_PARAM_DESCRIPTIONS;
// currentSelectedProviderValue and currentSelectedModelValue will be updated directly in main.js
// and accessed by other modules via window scope if necessary, or passed.
window.currentSelectedProviderValue = currentSelectedProviderValue;
window.currentSelectedModelValue = currentSelectedModelValue;
