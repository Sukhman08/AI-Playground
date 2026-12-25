// js/api_service.js

const ApiService = {
    _buildOpenAIEndpoint: function(baseUrl, resourcePath) {
        let endpoint = String(baseUrl || '').trim().replace(/\/+$/, '');
        if (!endpoint) return '';
        const normalizedPath = resourcePath.startsWith('/') ? resourcePath : `/${resourcePath}`;
        if (endpoint.endsWith('/v1')) {
            return `${endpoint}${normalizedPath}`;
        }
        return `${endpoint}/v1${normalizedPath}`;
    },

    _normalizeGoogleModelName: function(modelApiName) {
        const trimmed = String(modelApiName || '').trim();
        if (!trimmed) return '';
        return trimmed.startsWith('models/') ? trimmed : `models/${trimmed}`;
    },

    _extractResponseError: async function(response) {
        let errorDetail = response.statusText || 'Request failed';
        try {
            const errorData = await response.json();
            errorDetail = errorData?.error?.message || errorData?.message || errorDetail;
        } catch (e) {
            try {
                const text = await response.text();
                if (text && text.trim()) {
                    errorDetail = text.trim().slice(0, 300);
                }
            } catch (_) { /* ignore body read error */ }
        }
        return `API request failed: ${response.status} ${errorDetail}`;
    },

    _extractGoogleText: function(payload) {
        const parts = payload?.candidates?.[0]?.content?.parts;
        if (!Array.isArray(parts)) return '';
        return parts
            .map(part => (typeof part?.text === 'string' ? part.text : ''))
            .join('');
    },

    _parseSSEStream: async function(response, onData, signal) {
        if (!response.body || typeof response.body.getReader !== 'function') {
            throw new Error('Streaming response body is not available.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let dataLines = [];
        let stopped = false;

        const onAbort = () => {
            try { reader.cancel(); } catch (_) { /* ignore */ }
        };
        if (signal) {
            if (signal.aborted) {
                try { reader.releaseLock(); } catch (_) { /* ignore */ }
                const abortErr = new Error('Request cancelled.');
                abortErr.name = 'AbortError';
                throw abortErr;
            }
            if (typeof signal.addEventListener === 'function') {
                signal.addEventListener('abort', onAbort, { once: true });
            }
        }

        const flushEvent = async () => {
            if (dataLines.length === 0) return;
            const payload = dataLines.join('\n');
            dataLines = [];
            if (payload === '[DONE]') {
                stopped = true;
                return;
            }
            const control = await onData(payload);
            if (control && control.stop) {
                stopped = true;
            }
        };

        try {
            while (!stopped) {
                if (signal && signal.aborted) {
                    const abortErr = new Error('Request cancelled.');
                    abortErr.name = 'AbortError';
                    throw abortErr;
                }

                const { value, done } = await reader.read();
                if (signal && signal.aborted) {
                    const abortErr = new Error('Request cancelled.');
                    abortErr.name = 'AbortError';
                    throw abortErr;
                }
                if (done) {
                    buffer += decoder.decode();
                    if (buffer.length > 0) {
                        const finalLines = buffer.split(/\r?\n/);
                        buffer = '';
                        for (const line of finalLines) {
                            if (line === '') {
                                await flushEvent();
                            } else if (line.startsWith(':')) {
                                continue;
                            } else if (line.startsWith('data:')) {
                                dataLines.push(line.slice(5).replace(/^ /, ''));
                            }
                            if (stopped) break;
                        }
                    }
                    if (!stopped) {
                        await flushEvent();
                    }
                    break;
                }

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() ?? '';

                for (const line of lines) {
                    if (line === '') {
                        await flushEvent();
                    } else if (line.startsWith(':')) {
                        // SSE comment / keepalive
                        continue;
                    } else if (line.startsWith('data:')) {
                        dataLines.push(line.slice(5).replace(/^ /, ''));
                    }
                    if (stopped) break;
                }
            }
        } finally {
            if (signal && typeof signal.removeEventListener === 'function') {
                signal.removeEventListener('abort', onAbort);
            }
            if (stopped) {
                try { await reader.cancel(); } catch (_) { /* ignore */ }
            }
            try { reader.releaseLock(); } catch (_) { /* ignore */ }
        }
    },

    fetchOpenAIModels: async function(apiKey, baseUrl) {
        if (!apiKey || !baseUrl) {
            return { models: [], error: "API key or base URL is missing." };
        }

        const endpoint = this._buildOpenAIEndpoint(baseUrl, '/models');
        if (!endpoint) {
            return { models: [], error: "API base URL is invalid." };
        }

        try {
            const response = await fetch(endpoint, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorMsg = await this._extractResponseError(response);
                console.error(`Error fetching OpenAI models: ${response.status}`);
                return { models: [], error: errorMsg };
            }

            const data = await response.json();
            const modelsArray = Array.isArray(data) ? data : data?.data;

            if (!Array.isArray(modelsArray)) {
                console.error("Unexpected response format for OpenAI models: models array not found.");
                return { models: [], error: "Unexpected API response format (models array not found)." };
            }

            const processedModels = modelsArray
                .filter(model => model && typeof model.id === 'string' && model.id.trim())
                .map(model => ({
                    id: model.id,
                    text: model.id
                }))
                .sort((a, b) => a.text.localeCompare(b.text));

            return { models: processedModels, error: null };
        } catch (error) {
            console.error("Network error fetching OpenAI models.");
            return { models: [], error: `Network error: ${error.message}` };
        }
    },

    fetchGoogleAIModels: async function(apiKey) {
        if (!apiKey) {
            return { models: [], error: "API key is missing for fetching Google AI models." };
        }

        const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models';

        try {
            const response = await fetch(endpoint, {
                method: 'GET',
                headers: {
                    'x-goog-api-key': apiKey,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorMsg = await this._extractResponseError(response);
                console.error(`Error fetching Google AI models: ${response.status}`);
                return { models: [], error: errorMsg };
            }

            const data = await response.json();
            const modelsArray = data?.models;

            if (!Array.isArray(modelsArray)) {
                console.error("Unexpected response format for Google AI models: 'models' field is not an array.");
                return { models: [], error: "Unexpected API response format ('models' array not found)." };
            }

            const processedModels = modelsArray
                .filter(model => model && typeof model.name === 'string' && model.name.trim())
                .map(model => ({
                    id: model.name,
                    text: model.displayName || model.name
                }))
                .sort((a, b) => a.text.localeCompare(b.text));

            return { models: processedModels, error: null };
        } catch (error) {
            console.error("Network error fetching Google AI models.");
            return { models: [], error: `Network error: ${error.message}` };
        }
    },

    _sendOpenAIMessage: async function(providerSettings, settings, messages, options = {}) {
        const { onChunk, signal } = options;
        const apiKey = providerSettings.apiKey;
        const baseUrl = providerSettings.apiUrl;
        const modelId = providerSettings.selectedModelValue;

        if (!apiKey || !baseUrl || !modelId) {
            return { content: null, error: "OpenAI configuration error: API key, API URL, or model missing." };
        }

        const endpoint = this._buildOpenAIEndpoint(baseUrl, '/chat/completions');
        if (!endpoint) {
            return { content: null, error: "OpenAI configuration error: API URL is invalid." };
        }

        const useStreaming = Boolean(settings.enableStreaming);
        const requestBody = {
            model: modelId,
            messages: messages,
            stream: useStreaming
        };

        if (settings.apiParameters) {
            for (const paramId in settings.apiParameters) {
                const paramConfig = settings.apiParameters[paramId];
                if (paramConfig && paramConfig.enabled) {
                    const value = paramConfig.value;
                    const openAIParamId = paramId.replace(/-/g, '_');
                    if (openAIParamId === "max_tokens" && value <= 0) {
                        continue;
                    }
                    requestBody[openAIParamId] = value;
                }
            }
        }

        let fullContent = '';
        let streamError = null;

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody),
                signal
            });

            if (!response.ok) {
                const errorMsg = await this._extractResponseError(response);
                console.error(`Error sending message to OpenAI: ${response.status}`);
                return { content: null, error: errorMsg };
            }

            const contentType = response.headers?.get?.('content-type') || '';
            const shouldReadAsStream = useStreaming && response.body && !contentType.includes('application/json');

            if (shouldReadAsStream) {
                await this._parseSSEStream(response, (payload) => {
                    let parsed;
                    try {
                        parsed = JSON.parse(payload);
                    } catch (parseErr) {
                        // Ignore non-JSON keepalive payloads safely
                        return null;
                    }

                    if (parsed?.error) {
                        streamError = parsed.error?.message || String(parsed.error);
                        return { stop: true };
                    }

                    const delta = parsed?.choices?.[0]?.delta?.content;
                    if (typeof delta === 'string' && delta.length > 0) {
                        fullContent += delta;
                        if (typeof onChunk === 'function') {
                            try { onChunk(delta, fullContent); } catch (_) { /* keep stream alive */ }
                        }
                    }
                    return null;
                }, signal);

                if (streamError) {
                    return {
                        content: fullContent || null,
                        error: streamError,
                        partial: Boolean(fullContent)
                    };
                }
                return { content: fullContent, error: null };
            }

            // Non-streaming JSON mode (or fallback if server returned JSON despite stream: true)
            const data = await response.json();
            const aiContent = data?.choices?.[0]?.message?.content;
            if (typeof aiContent === 'string') {
                const trimmed = aiContent.trim();
                if (useStreaming && typeof onChunk === 'function' && trimmed.length > 0) {
                    try { onChunk(trimmed, trimmed); } catch (_) { /* ignore */ }
                }
                return { content: trimmed, error: null };
            }
            console.error("Unexpected response format from OpenAI chat.");
            return { content: null, error: "Unexpected response format from API." };
        } catch (error) {
            if (error?.name === 'AbortError') {
                return {
                    content: fullContent || null,
                    error: 'Request cancelled.',
                    aborted: true,
                    partial: Boolean(fullContent)
                };
            }
            console.error("Network error sending message to OpenAI.");
            return {
                content: fullContent || null,
                error: `Network error: ${error.message}`,
                partial: Boolean(fullContent)
            };
        }
    },

    _sendGoogleAIMessage: async function(providerSettings, settings, messages, options = {}) {
        const { onChunk, signal } = options;
        const apiKey = providerSettings.apiKey;
        const modelApiName = providerSettings.selectedModelValue;

        if (!apiKey || !modelApiName) {
            return { content: null, error: "Google AI API key or model not configured." };
        }

        const normalizedModel = this._normalizeGoogleModelName(modelApiName);
        const useStreaming = Boolean(settings.enableStreaming);
        const endpoint = useStreaming
            ? `https://generativelanguage.googleapis.com/v1beta/${normalizedModel}:streamGenerateContent?alt=sse`
            : `https://generativelanguage.googleapis.com/v1beta/${normalizedModel}:generateContent`;

        const googleMessages = messages.map(msg => ({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.content }]
        }));

        const generationConfig = {};
        if (settings.apiParameters) {
            for (const paramId in settings.apiParameters) {
                const paramConfig = settings.apiParameters[paramId];
                if (!paramConfig || !paramConfig.enabled) continue;
                const value = paramConfig.value;
                if (paramId === "temperature") generationConfig.temperature = value;
                if (paramId === "max-tokens") {
                    if (value > 0) generationConfig.maxOutputTokens = Math.floor(value);
                }
                if (paramId === "top-p") generationConfig.topP = value;
            }
        }

        const requestBody = {
            contents: googleMessages,
            generationConfig: generationConfig
        };

        let fullContent = '';
        let streamError = null;

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'x-goog-api-key': apiKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody),
                signal
            });

            if (!response.ok) {
                const errorMsg = await this._extractResponseError(response);
                console.error(`Error sending message to Google AI: ${response.status}`);
                return { content: null, error: errorMsg };
            }

            const contentType = response.headers?.get?.('content-type') || '';
            const shouldReadAsStream = useStreaming && response.body && !contentType.includes('application/json');

            if (shouldReadAsStream) {
                await this._parseSSEStream(response, (payload) => {
                    let parsed;
                    try {
                        parsed = JSON.parse(payload);
                    } catch (parseErr) {
                        return null;
                    }

                    if (parsed?.error) {
                        streamError = parsed.error?.message || String(parsed.error);
                        return { stop: true };
                    }

                    if (parsed?.promptFeedback?.blockReason) {
                        streamError = `Content blocked by API: ${parsed.promptFeedback.blockReason}. Check safety settings or prompt.`;
                        return { stop: true };
                    }

                    const delta = this._extractGoogleText(parsed);
                    if (delta.length > 0) {
                        fullContent += delta;
                        if (typeof onChunk === 'function') {
                            try { onChunk(delta, fullContent); } catch (_) { /* keep stream alive */ }
                        }
                    }
                    return null;
                }, signal);

                if (streamError) {
                    return {
                        content: fullContent || null,
                        error: streamError,
                        partial: Boolean(fullContent)
                    };
                }
                return { content: fullContent, error: null };
            }

            const data = await response.json();
            const aiContent = this._extractGoogleText(data);
            if (aiContent || data?.candidates?.[0]?.content?.parts?.[0]?.text === '') {
                const trimmed = aiContent.trim();
                if (useStreaming && typeof onChunk === 'function' && trimmed.length > 0) {
                    try { onChunk(trimmed, trimmed); } catch (_) { /* ignore */ }
                }
                return { content: trimmed, error: null };
            }

            if (data?.promptFeedback?.blockReason) {
                return {
                    content: null,
                    error: `Content blocked by API: ${data.promptFeedback.blockReason}. Check safety settings or prompt.`
                };
            }
            console.error("Unexpected response format from Google AI chat.");
            return { content: null, error: "Unexpected response format from API." };
        } catch (error) {
            if (error?.name === 'AbortError') {
                return {
                    content: fullContent || null,
                    error: 'Request cancelled.',
                    aborted: true,
                    partial: Boolean(fullContent)
                };
            }
            console.error("Network error sending message to Google AI.");
            return {
                content: fullContent || null,
                error: `Network error: ${error.message}`,
                partial: Boolean(fullContent)
            };
        }
    },

    sendMessage: async function(provider, settings, messages, options = {}) {
        const providerSettings = settings?.apiSettings?.[provider];

        if (!providerSettings) {
            return { content: null, error: `Configuration error: API settings for provider '${provider}' are missing.` };
        }

        if (provider === 'openai') {
            return this._sendOpenAIMessage(providerSettings, settings, messages, options);
        }
        if (provider === 'googleai') {
            return this._sendGoogleAIMessage(providerSettings, settings, messages, options);
        }
        return { content: null, error: `Unknown provider: ${provider}` };
    }
};

window.ApiService = ApiService;
