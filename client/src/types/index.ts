export interface Item {
  id: string;
  title: string;
  description?: string;
  category: string;
  type: 'lost' | 'found';
  imageUrl?: string;
  aiDescription?: string;
  location: {
    latitude: number;
    longitude: number;
    address: string;
    details?: string;
  };
  contactName?: string;
  contactMethod: string;
  contactInfo?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Match {
  id: string;
  lostItemId: string;
  foundItemId: string;
  confidence: string;
  distance?: string;
  status: 'pending' | 'confirmed' | 'rejected';
  confirmedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  itemId: string;
  matchId?: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface Analytics {
  totalItems: number;
  totalMatches: number;
  successfulMatches: number;
  avgResponseTime: number;
  activeUsers: number;
}

export interface ImageAnalysisResult {
  detectedItems: string[];
  suggestedTitle: string;
  description: string;
  category: string;
  confidence: number;
}

export interface Location {
  latitude: number;
  longitude: number;
  address: string;
}

export interface UploadResult {
  uploadURL: string;
  objectPath?: string;
}

export interface WebSocketMessage {
  type: string;
  data: any;
}
