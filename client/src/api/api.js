
import axios from "axios";

const baseURL = import.meta.env.VITE_BACKEND_URL;

// Main API instance
const api = axios.create({
    baseURL,
    withCredentials: true,
});

// Separate instance for refresh requests.
// This prevents refresh requests from triggering the main response interceptor.
const refreshApi = axios.create({
    baseURL,
    withCredentials: true,
});

// Access token is stored only in memory.
let accessToken = null;

// Share one refresh request between simultaneous callers.
let refreshPromise = null;

// Access token management
export const setAccessToken = (token) => {
    accessToken = token || null;
};

export const clearAccessToken = () => {
    accessToken = null;
};

export const getAccessToken = () => {
    return accessToken;
};

// Refresh access token using the HttpOnly refresh-token cookie.
export const refreshAccessToken = async () => {
    if (!refreshPromise) {
        refreshPromise = refreshApi
            .post("/api/user/v1/refresh")
            .then((response) => {
                const newToken = response.data?.accessToken;

                if (!newToken) {
                    throw new Error(
                        "Refresh response did not contain accessToken"
                    );
                }

                setAccessToken(newToken);

                return newToken;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
};

// Attach access token to protected API requests.
api.interceptors.request.use(
    (config) => {
        config.headers = config.headers || {};

        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Routes that should not trigger automatic token refresh.
const excludedRoutes = [
    "/api/user/v1/login",
    "/api/user/v1/signup",
    "/api/user/v1/refresh",
    "/api/user/v1/logout",
];

// Automatically refresh access token when a protected request returns 401.
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (!originalRequest) {
            return Promise.reject(error);
        }

        const requestUrl = originalRequest.url || "";

        const isExcludedRoute = excludedRoutes.some((route) =>
            requestUrl.includes(route)
        );

        if (
            error.response?.status !== 401 ||
            originalRequest._retry ||
            isExcludedRoute
        ) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
            const newAccessToken = await refreshAccessToken();

            originalRequest.headers = originalRequest.headers || {};

            originalRequest.headers.Authorization =
                `Bearer ${newAccessToken}`;

            // Retry the original request with the new access token.
            return api(originalRequest);

        } catch (refreshError) {
            clearAccessToken();

            return Promise.reject(refreshError);
        }
    }
);

export default api;
