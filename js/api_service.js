// js/api_service.js

const ApiService = {
    fetchOpenAIModels: async function(apiKey, baseUrl) {
        console.log(`Fetching OpenAI models from base URL: ${baseUrl}`);
        if (!apiKey || !baseUrl) {
            return { models: [], error: "API key or base URL is missing." };
        }

        let endpoint = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

        if (!endpoint.endsWith('/v1')) {
            console.warn(`API URL "${baseUrl}" does not end with /v1. Appending /v1/models. If your URL is already the v1 base, please ensure it ends with /v1 (e.g., https://api.openai.com/v1).`);
            endpoint = `${endpoint}/v1/models`;
        } else {
            endpoint += '/models';
        }
        console.log(`Constructed OpenAI models endpoint: ${endpoint}`);

        try {
            const response = await fetch(endpoint, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                let errorDetail = response.statusText;
                try {
                    const errorData = await response.json();
                    errorDetail = errorData?.error?.message || errorData?.message || response.statusText;
                } catch (e) { /* Ignore if response is not JSON */ }
                console.error(`Error fetching OpenAI models: ${response.status}`, errorDetail);
                return { models: [], error: `API request failed: ${response.status} ${errorDetail}` };
            }

            const data = await response.json();
            const modelsArray = Array.isArray(data) ? data : data.data;

            if (!Array.isArray(modelsArray)) {
                console.error("Unexpected response format for OpenAI models: data field is not an array.", data);
                return { models: [], error: "Unexpected API response format (models array not found)." };
            }

            const processedModels = modelsArray.map(model => ({
                id: model.id,
                text: model.id // For UiHandlers, which expects 'text' for display
            })).sort((a, b) => a.text.localeCompare(b.text));

            return {
                models: processedModels,
                error: null
            };

        } catch (error) {
            console.error("Network or other error fetching OpenAI models:", error);
            return { models: [], error: `Network error: ${error.message}` };
        }
    },

    fetchGoogleAIModels: async function(apiKey) {
        console.log(`Fetching Google AI models with key: ${apiKey ? 'provided' : 'missing'}`);
        if (!apiKey) {
            return { models: [], error: "API key is missing for fetching Google AI models." };
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
        console.log(`Constructed Google AI models endpoint: ${endpoint}`);

        try {
            const response = await fetch(endpoint, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                let errorDetail = response.statusText;
                try {
                    const errorData = await response.json();
                    errorDetail = errorData?.error?.message || errorData?.message || response.statusText;
                } catch (e) { /* Ignore if response is not JSON */ }
                console.error(`Error fetching Google AI models: ${response.status}`, errorDetail);
                return { models: [], error: `API request failed: ${response.status} ${errorDetail}` };
            }

            const data = await response.json();
            const modelsArray = data.models; // Google API returns models in a 'models' array

            if (!Array.isArray(modelsArray)) {
                console.error("Unexpected response format for Google AI models: 'models' field is not an array.", data);
                return { models: [], error: "Unexpected API response format ('models' array not found)." };
            }

            const processedModels = modelsArray.map(model => ({
                id: model.name, // e.g., "models/gemini-pro" - this is the identifier used in API calls
                text: model.displayName || model.name // Prefer displayName for UI, fallback to technical name
            })).sort((a, b) => a.text.localeCompare(b.text));

            return {
                models: processedModels,
                error: null
            };

        } catch (error) {
            console.error("Network or other error fetching Google AI models:", error);
            return { models: [], error: `Network error: ${error.message}` };
        }
    },

    sendMessage: async function(provider, settings, messages) {
        console.warn(`ApiService.sendMessage not fully implemented yet for provider: ${provider}.`);
        console.log("Simulating sending chat message with settings:", settings);
        console.log("Messages:", messages);

        await new Promise(resolve => setTimeout(resolve, 1000));

        return {
            data: {
                choices: [{
                    message: {
                        role: "assistant",
                        content: `This is a simulated AI response to your message: "${messages[messages.length-1]?.content?.substring(0, 50) || "your message"}${messages[messages.length-1]?.content?.length > 50 ? '...' : ''}"`
                    }
                }],
                usage: {
                    prompt_tokens: messages.reduce((acc, curr) => acc + (curr.content?.length || 0), 0),
                    completion_tokens: 50,
                    total_tokens: 100
                }
            },
            error: null
        };
    }
};

window.ApiService = ApiService;
