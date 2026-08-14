import axios from 'axios';
import type {
    CropInput, Metadata, PredictionResult, AnalyticsData,
    WeatherInput, WeatherResult,
    ChatInput, ChatResult,
    CropSuggestionResponse,
    AdminDashboardStats
} from './types';

// Assuming FastAPI running on localhost:8001
const API_URL = 'http://localhost:8001';

export const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

export const predictYield = async (data: CropInput): Promise<PredictionResult> => {
    const response = await api.post<PredictionResult>('/predict', data);
    return response.data;
};

export const getMetadata = async (): Promise<Metadata> => {
    const response = await api.get<Metadata>('/metadata');
    return response.data;
};

export const getAnalytics = async (): Promise<AnalyticsData> => {
    const response = await api.get<AnalyticsData>('/analytics');
    return response.data;
};

export const getAnalyticsSummary = async (): Promise<any> => {
    const response = await api.get('/analytics/summary');
    return response.data;
};

export const getWeatherAlerts = async (data: WeatherInput): Promise<WeatherResult> => {
    const response = await api.post<WeatherResult>('/weather_alerts', data);
    return response.data;
};

export const getCropRecommendation = async (data: CropInput): Promise<CropSuggestionResponse> => {
    const response = await api.post<CropSuggestionResponse>('/suggest-crop', data);
    return response.data;
};

export const chatWithKisan = async (data: ChatInput): Promise<ChatResult> => {
    const response = await api.post<ChatResult>('/chat', data);
    return response.data;
};


// Auth Interceptor
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const loginUser = async (credentials: { username: string, password: string }): Promise<{ access_token: string, token_type: string }> => {
    const params = new URLSearchParams();
    params.append('username', credentials.username);
    params.append('password', credentials.password);

    const response = await api.post('/token', params, {
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });
    return response.data;
};

export const registerUser = async (userData: any): Promise<{ access_token: string, token_type: string }> => {
    const response = await api.post('/register', userData);
    return response.data;
};

export const getCurrentUser = async (): Promise<any> => {
    const response = await api.get('/users/me');
    return response.data;
};

export const getHistory = async (): Promise<any[]> => {
    const response = await api.get<any[]>('/history');
    return response.data;
};

export const deleteHistoryItem = async (id: string): Promise<void> => {
    await api.delete(`/history/${id}`);
};

export const clearHistory = async (): Promise<void> => {
    await api.delete('/history');
};

export const getAdminDashboardStats = async (): Promise<AdminDashboardStats> => {
    const response = await api.get<AdminDashboardStats>('/admin/dashboard');
    return response.data;
};

export const getFarmerHistory = async (userId: number): Promise<any[]> => {
    const response = await api.get<any[]>(`/admin/user/${userId}/history`);
    return response.data;
};

export const deleteAdminHistoryItem = async (itemId: number): Promise<void> => {
    await api.delete(`/admin/history/${itemId}`);
};

export const deleteUser = async (userId: number): Promise<void> => {
    await api.delete(`/admin/user/${userId}`);
};

