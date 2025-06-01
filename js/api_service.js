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
                text: model.id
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
            const modelsArray = data.models;

            if (!Array.isArray(modelsArray)) {
                console.error("Unexpected response format for Google AI models: 'models' field is not an array.", data);
                return { models: [], error: "Unexpected API response format ('models' array not found)." };
            }

            const processedModels = modelsArray.map(model => ({
                id: model.name,
                text: model.displayName || model.name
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
        console.log(`ApiService.sendMessage called for provider: ${provider}`);
        // console.log("Settings received by sendMessage:", settings); // Verbose
        // console.log("Messages received by sendMessage:", messages); // Verbose

        if (provider === 'openai') {
            const apiKey = settings.apiSettings?.apiKey;
            const baseUrl = settings.apiSettings?.apiUrl;
            const modelId = settings.apiSettings?.selectedModelValue;

            if (!apiKey || !baseUrl || !modelId) {
                const missing = [];
                if (!apiKey) missing.push("API key");
                if (!baseUrl) missing.push("API URL");
                if (!modelId) missing.push("model");
                return { content: null, error: `OpenAI configuration error: ${missing.join(', ')} missing.` };
            }

            let endpoint = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
            if (endpoint.endsWith('/v1')) {
                endpoint += '/chat/completions';
            } else if (endpoint.endsWith('/v1/')) {
                 endpoint += 'chat/completions';
            } else {
                console.warn(`OpenAI API URL "${baseUrl}" does not strictly end with /v1. Appending /v1/chat/completions. Please ensure your API URL is the base of the v1 API (e.g., https://api.openai.com/v1).`);
                endpoint += '/v1/chat/completions';
            }
            // console.log(`Constructed OpenAI chat endpoint: ${endpoint}`);

            const requestBody = {
                model: modelId,
                messages: messages,
                stream: false // For non-streaming
            };

            if (settings.apiParameters) {
                for (const paramId in settings.apiParameters) {
                    if (settings.apiParameters[paramId].enabled) {
                        const value = settings.apiParameters[paramId].value;
                        let openAIParamId = paramId.replace(/-/g, '_');
                        if (openAIParamId === "max_tokens" && value <= 0) {
                            console.warn("max_tokens must be positive for OpenAI, skipping parameter.");
                            continue;
                        }
                        requestBody[openAIParamId] = value;
                    }
                }
            }

            // console.log("OpenAI request body:", JSON.stringify(requestBody, null, 2));
            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestBody)
                });

                if (!response.ok) {
                    let errorDetail = response.statusText;
                    try { const errorData = await response.json(); errorDetail = errorData?.error?.message || errorData?.message || response.statusText; } catch (e) {}
                    console.error(`Error sending message to OpenAI: ${response.status}`, errorDetail);
                    return { content: null, error: `API request failed: ${response.status} ${errorDetail}` };
                }
                const data = await response.json();
                const aiContent = data.choices?.[0]?.message?.content;
                if (typeof aiContent === 'string') return { content: aiContent.trim(), error: null };
                else {
                    console.error("Unexpected response format from OpenAI chat:", data);
                    return { content: null, error: "Unexpected response format from API." };
                }
            } catch (error) {
                console.error("Network or other error sending message to OpenAI:", error);
                return { content: null, error: `Network error: ${error.message}` };
            }

        } else if (provider === 'googleai') {
            const apiKey = settings.apiSettings?.apiKey;
            let modelApiName = settings.apiSettings?.selectedModelValue; // Expected: "models/gemini-pro"

            if (!apiKey || !modelApiName) {
                return { content: null, error: "Google AI API key or model not configured." };
            }

            // Ensure modelApiName for endpoint construction doesn't start with "models/" if it's already there.
            // The generateContent endpoint is POST /v1beta/models/{model}:generateContent
            // or POST /v1beta/{model_path}:generateContent if model_path is "models/modelName"
            // The model ID from listing is "models/gemini-1.0-pro", "models/text-bison-001", etc.
            // So the full modelApiName is directly usable.
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/${modelApiName}:generateContent?key=${apiKey}`;
            console.log(`Constructed Google AI chat endpoint: ${endpoint}`);

            const googleMessages = messages.map(msg => ({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: msg.content }]
            }));

            const generationConfig = {};
            if (settings.apiParameters) {
                for (const paramId in settings.apiParameters) {
                    if (settings.apiParameters[paramId].enabled) {
                        const value = settings.apiParameters[paramId].value;
                        if (paramId === "temperature") generationConfig.temperature = value;
                        if (paramId === "max-tokens") {
                            if (value > 0) generationConfig.maxOutputTokens = Math.floor(value);
                            else continue;
                        }
                        if (paramId === "top-p") generationConfig.topP = value;
                    }
                }
            }

            const requestBody = {
                contents: googleMessages,
                generationConfig: generationConfig
            };

            console.log("Google AI request body:", JSON.stringify(requestBody, null, 2));

            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestBody)
                });

                if (!response.ok) {
                    let errorDetail = response.statusText;
                    try { const errorData = await response.json(); errorDetail = errorData?.error?.message || errorData?.message || response.statusText; } catch (e) {}
                    console.error(`Error sending message to Google AI: ${response.status}`, errorDetail);
                    return { content: null, error: `API request failed: ${response.status} ${errorDetail}` };
                }

                const data = await response.json();
                const aiContent = data.candidates?.[0]?.content?.parts?.[0]?.text;

                if (typeof aiContent === 'string') {
                    return { content: aiContent.trim(), error: null };
                } else {
                    if (data.promptFeedback?.blockReason) {
                         console.error("Google AI content blocked:", data.promptFeedback.blockReason, data.promptFeedback);
                         return { content: null, error: `Content blocked by API: ${data.promptFeedback.blockReason}. Check safety settings or prompt.`};
                    }
                    console.error("Unexpected response format from Google AI chat:", data);
                    return { content: null, error: "Unexpected response format from API." };
                }
            } catch (error) {
                console.error("Network or other error sending message to Google AI:", error);
                return { content: null, error: `Network error: ${error.message}` };
            }

        } else {
            console.error(`Unknown provider for sendMessage: ${provider}`);
            return { content: null, error: `Unknown provider: ${provider}` };
        }
    }
};

window.ApiService = ApiService;
