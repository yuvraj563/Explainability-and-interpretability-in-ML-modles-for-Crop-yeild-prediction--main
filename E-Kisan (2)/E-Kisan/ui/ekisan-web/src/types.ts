export interface CropInput {
    Crop: string;
    Season: string;
    State: string;
    Area: number;
    Production: number;
    Temperature: number | string;
    Annual_Rainfall: number | string;
    Fertilizer: number;
    Pesticide: number;
    Crop_Year: number;
    // Optional Soil inputs if available in metadata
    Soil_Type?: string;
    Humidity?: number | string;
    Soil_pH?: number;
}

export interface PredictionResult {
    predicted_yield: number;
    total_production?: number;
    area?: number;
    unit: string;
    confidence_interval?: {
        lower: number;
        upper: number;
    };
    explanation?: {
        feature: string;
        impact: number;
        value: number | string;
    }[];
    what_if?: {
        scenario: string;
        change: number;
        new_yield: number;
    }[];
}

export interface CropSuggestion {
    crop: string;
    predicted_yield: number;
    total_production: number;
    improvement_percentage: number;
    explanation: string;
    key_factors: string[];
}

export interface CropSuggestionResponse {
    current_crop: string;
    current_yield: number;
    current_total_production: number;
    suggestions: CropSuggestion[];
}

export interface Metadata {
    Crop: string[];
    Crop_Type: string[];
    Season: string[];
    State: string[];
    Soil_Type?: string[];
    Region?: string[];
}

export interface AnalyticsData {
    metrics: Record<string, { R2: number; MAE: number }>;
    dataset_sample: Record<string, any>[];
}

export interface WeatherInput {
    Temperature: number;
    Wind_Speed: number;
    Humidity: number;
    Rainfall_Expected: number;
    Storm_Warning: boolean;
}

export interface ChatInput {
    message: string;
    language: string;
}

export interface WeatherResult {
    status: string;
    alerts: string[];
    spray_advisor: {
        status: string;
        message: string;
    };
    pest_risk: {
        level: string;
        humidity: number;
    };
}

export interface ChatResult {
    response: string;
}

export interface Farmer {
    id: number;
    username: string;
    email: string;
    role: string;
    joined_at: string;
    predictions: number;
}

export interface RecentActivity {
    id: number;
    user: string;
    crop: string;
    timestamp: string;
}

export interface AdminDashboardStats {
    total_farmers: number;
    total_predictions: number;
    active_alerts: number;
    recent_activity: RecentActivity[];
    crop_distribution: { name: string; value: number }[];
    farmers: Farmer[];
}

