import { apiRequest } from "./queryClient";

export interface CreateItemRequest {
  title: string;
  description?: string;
  category: string;
  type: 'lost' | 'found';
  imageUrl?: string;
  imageData?: string;
  location: {
    latitude: number;
    longitude: number;
    address: string;
    details?: string;
  };
  contactName?: string;
  contactMethod: string;
  contactInfo?: string;
}

export interface SearchFilters {
  type?: string;
  category?: string;
  limit?: number;
  offset?: number;
}

export interface NearbySearchParams {
  lat: number;
  lon: number;
  radius?: number;
}

export const api = {
  // Items
  createItem: async (data: CreateItemRequest) => {
    const response = await apiRequest('POST', '/api/items', data);
    return response.json();
  },

  getItems: async (filters: SearchFilters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, value.toString());
      }
    });
    
    const response = await apiRequest('GET', `/api/items?${params}`);
    return response.json();
  },

  getItem: async (id: string) => {
    const response = await apiRequest('GET', `/api/items/${id}`);
    return response.json();
  },

  // Matches
  getMatches: async (filters: { status?: string; limit?: number; offset?: number } = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, value.toString());
      }
    });
    
    const response = await apiRequest('GET', `/api/matches?${params}`);
    return response.json();
  },

  confirmMatch: async (matchId: string, confirmedBy: string) => {
    const response = await apiRequest('PUT', `/api/matches/${matchId}/confirm`, { confirmedBy });
    return response.json();
  },

  rejectMatch: async (matchId: string, rejectedBy: string) => {
    const response = await apiRequest('PUT', `/api/matches/${matchId}/reject`, { rejectedBy });
    return response.json();
  },

  // Search
  searchNearby: async (params: NearbySearchParams) => {
    const searchParams = new URLSearchParams();
    searchParams.append('lat', params.lat.toString());
    searchParams.append('lon', params.lon.toString());
    if (params.radius) {
      searchParams.append('radius', params.radius.toString());
    }
    
    const response = await apiRequest('GET', `/api/search/nearby?${searchParams}`);
    return response.json();
  },

  // Analytics
  getAnalytics: async () => {
    const response = await apiRequest('GET', '/api/analytics');
    return response.json();
  },

  // Notifications
  getNotifications: async (filters: { limit?: number; offset?: number } = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, value.toString());
      }
    });
    
    const response = await apiRequest('GET', `/api/notifications?${params}`);
    return response.json();
  },

  // Object storage
  getUploadUrl: async () => {
    const response = await apiRequest('POST', '/api/objects/upload');
    return response.json();
  },

  processImage: async (imageUrl: string) => {
    const response = await apiRequest('POST', '/api/process-image', { imageUrl });
    return response.json();
  },
};
