import dotenv from 'dotenv';
dotenv.config();

import Redis from 'ioredis';

// Create Redis instance with proper error handling and fallback
let redis: Redis | null = null;
let redisAvailable = false;

// Debug Redis environment variables
console.log('Redis ENV check:', {
  REDIS_HOST: process.env.REDIS_HOST,
  REDIS_PORT: process.env.REDIS_PORT,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD ? '[SET]' : '[NOT SET]'
});

// Only try to connect to Redis if environment variables are provided
if (process.env.REDIS_HOST && process.env.REDIS_HOST !== 'localhost') {
  try {
    redis = new Redis({
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      enableReadyCheck: false,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      tls: {}, // Enable TLS for Redis Cloud
      connectTimeout: 10000,
    });

    redis.on('connect', () => {
      redisAvailable = true;
      console.log('✅ Connected to Redis successfully!');
    });

    redis.on('error', (error) => {
      redisAvailable = false;
      console.log('❌ Redis connection failed, using in-memory storage:', error.message);
    });

    // Test Redis connection
    redis.connect().then(() => {
      console.log('✅ Redis connection test successful!');
    }).catch((error) => {
      console.log('❌ Redis connection test failed:', error.message);
    });
  } catch (error) {
    console.log('Redis setup failed, using in-memory storage');
    redis = null;
    redisAvailable = false;
  }
} else {
  console.log('No Redis configuration found, using in-memory storage');
}

export { redis, redisAvailable };

export class RedisService {
  private redis: Redis | null;

  constructor() {
    this.redis = redis;
  }

  private isAvailable(): boolean {
    return this.redis !== null && redisAvailable;
  }

  // Vector search for similar items
  async searchSimilarItems(embedding: number[], itemType: 'lost' | 'found', limit: number = 10): Promise<any[]> {
    if (!this.isAvailable()) {
      console.log('Redis not available, using basic similarity matching');
      return []; // Return empty array for now, could implement basic matching logic
    }

    try {
      // Create vector search index if it doesn't exist
      await this.createVectorIndex();
      
      const oppositeType = itemType === 'lost' ? 'found' : 'lost';
      const embeddingStr = embedding.map(n => n.toString()).join(',');
      
      const results = await this.redis!.call(
        'FT.SEARCH',
        'items-index',
        `@type:{${oppositeType}}`,
        'PARAMS', '2', 'vec', embeddingStr,
        'SORTBY', 'vector_score',
        'DIALECT', '2',
        'LIMIT', '0', limit.toString()
      );

      return this.parseSearchResults(results);
    } catch (error) {
      console.error('Vector search error:', error);
      return [];
    }
  }

  // Create vector search index
  async createVectorIndex(): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }

    try {
      await this.redis!.call(
        'FT.CREATE',
        'items-index',
        'ON', 'JSON',
        'PREFIX', '1', 'item:',
        'SCHEMA',
        '$.id', 'AS', 'id', 'TEXT',
        '$.type', 'AS', 'type', 'TAG',
        '$.category', 'AS', 'category', 'TAG',
        '$.title', 'AS', 'title', 'TEXT',
        '$.description', 'AS', 'description', 'TEXT',
        '$.location.latitude', 'AS', 'lat', 'NUMERIC',
        '$.location.longitude', 'AS', 'lon', 'NUMERIC',
        '$.imageEmbedding', 'AS', 'vector', 'VECTOR', 'HNSW', '6',
        'TYPE', 'FLOAT32', 'DIM', '1536', 'DISTANCE_METRIC', 'COSINE'
      );
    } catch (error: any) {
      // Index might already exist
      if (!error.message.includes('Index already exists')) {
        console.error('Error creating index:', error);
      }
    }
  }

  // Store item in Redis
  async storeItem(item: any): Promise<void> {
    if (!this.isAvailable()) {
      return; // Silently skip if Redis is not available
    }

    const key = `item:${item.id}`;
    await this.redis!.call('JSON.SET', key, '$', JSON.stringify(item));
  }

  // Get item from Redis
  async getItem(itemId: string): Promise<any> {
    if (!this.isAvailable()) {
      return null;
    }

    const key = `item:${itemId}`;
    const result = await this.redis!.call('JSON.GET', key);
    return result ? JSON.parse(result as string) : null;
  }

  // Geospatial search for nearby items
  async searchNearbyItems(latitude: number, longitude: number, radiusKm: number = 5): Promise<any[]> {
    if (!this.isAvailable()) {
      return [];
    }

    try {
      const results = await this.redis!.georadius(
        'items-geo',
        longitude,
        latitude,
        radiusKm,
        'km',
        'WITHCOORD',
        'WITHDIST',
        'ASC'
      );

      return results.map((result: any) => ({
        itemId: result[0],
        distance: parseFloat(result[1]),
        coordinates: {
          longitude: parseFloat(result[2][0]),
          latitude: parseFloat(result[2][1])
        }
      }));
    } catch (error) {
      console.error('Geospatial search error:', error);
      return [];
    }
  }

  // Add item to geospatial index
  async addItemToGeoIndex(itemId: string, latitude: number, longitude: number): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }
    await this.redis!.geoadd('items-geo', longitude, latitude, itemId);
  }

  // Log analytics event to Redis Stream
  async logAnalyticsEvent(event: string, data: any): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }
    await this.redis!.xadd(
      'analytics-stream',
      '*',
      'event', event,
      'data', JSON.stringify(data),
      'timestamp', Date.now().toString()
    );
  }

  // Log match event to Redis Stream
  async logMatchEvent(matchData: any): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }
    await this.redis!.xadd(
      'matches-stream',
      '*',
      'type', 'match_found',
      'data', JSON.stringify(matchData),
      'timestamp', Date.now().toString()
    );
  }

  // Publish match notification
  async publishMatchNotification(notification: any): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }
    await this.redis!.publish('match-notifications', JSON.stringify(notification));
  }

  // Subscribe to match notifications
  async subscribeToMatchNotifications(callback: (notification: any) => void): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }
    
    const subscriber = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
    });

    subscriber.subscribe('match-notifications');
    subscriber.on('message', (channel, message) => {
      if (channel === 'match-notifications') {
        try {
          const notification = JSON.parse(message);
          callback(notification);
        } catch (error) {
          console.error('Error parsing notification:', error);
        }
      }
    });
  }

  // Get analytics data
  async getAnalytics(): Promise<any> {
    if (!this.isAvailable()) {
      return { totalItems: 0, totalEvents: 0, recentEvents: [] };
    }

    try {
      // Get total items count
      const totalItems = await this.redis!.call('FT.SEARCH', 'items-index', '*', 'LIMIT', '0', '0');
      const itemCount = Array.isArray(totalItems) ? totalItems[0] : 0;

      // Get stream length for events
      const streamLength = await this.redis!.xlen('analytics-stream');

      // Get recent events
      const recentEvents = await this.redis!.xrevrange('analytics-stream', '+', '-', 'COUNT', 100);

      return {
        totalItems: itemCount,
        totalEvents: streamLength,
        recentEvents: recentEvents.map((event: any) => ({
          id: event[0],
          data: Object.fromEntries(
            event[1].reduce((acc: any[], curr: string, index: number) => {
              if (index % 2 === 0) {
                acc.push([curr, event[1][index + 1]]);
              }
              return acc;
            }, [])
          )
        }))
      };
    } catch (error) {
      console.error('Error getting analytics:', error);
      return { totalItems: 0, totalEvents: 0, recentEvents: [] };
    }
  }

  private parseSearchResults(results: any): any[] {
    if (!Array.isArray(results) || results.length < 2) {
      return [];
    }

    const items = [];
    for (let i = 1; i < results.length; i += 2) {
      try {
        const itemData = JSON.parse(results[i + 1][1]);
        items.push(itemData);
      } catch (error) {
        console.error('Error parsing search result:', error);
      }
    }

    return items;
  }
}

export const redisService = new RedisService();
