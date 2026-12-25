// js/config.js

// Predefined options for providers (can be extended)
const predefinedProviderOptions = [
    { text: "OpenAI-Compatible", value: "openai" },
    { text: "Google AI", value: "googleai" }
];

// Initial structure or fallback for model options.
const predefinedModelOptions = [
    { text: "Select a model...", value: "" }
];

// Parameters supported by each provider in the API request payload.
const PROVIDER_SUPPORTED_PARAMS = {
    "openai": ["temperature", "max-tokens", "top-p", "frequency-penalty", "presence-penalty"],
    "googleai": ["temperature", "max-tokens", "top-p"]
};

const DEFAULT_SETTINGS = {
    lastActiveProvider: predefinedProviderOptions.length > 0 ? predefinedProviderOptions[0].value : 'openai',
    enableStreaming: true,

    apiSettings: {
        "openai": {
            apiKey: '',
            apiUrl: 'https://api.openai.com/v1',
            selectedModelValue: null
        },
        "googleai": {
            apiKey: '',
            selectedModelValue: null
        }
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

// Global state variables - initialized with defaults.
// main.js updates these after loading settings from localStorage.
let currentSelectedProviderValue = DEFAULT_SETTINGS.lastActiveProvider;
let currentSelectedModelValue = DEFAULT_SETTINGS.apiSettings[DEFAULT_SETTINGS.lastActiveProvider]?.selectedModelValue || null;

// Make constants and initial global state available for other scripts
window.predefinedProviderOptions = predefinedProviderOptions;
window.predefinedModelOptions = predefinedModelOptions;
window.PROVIDER_SUPPORTED_PARAMS = PROVIDER_SUPPORTED_PARAMS;
window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
window.API_PARAM_DESCRIPTIONS = API_PARAM_DESCRIPTIONS;

window.currentSelectedProviderValue = currentSelectedProviderValue;
window.currentSelectedModelValue = currentSelectedModelValue;
