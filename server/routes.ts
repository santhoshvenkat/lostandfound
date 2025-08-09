import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { analyzeItemImage, generateImageEmbedding } from "./openai";
import { redisService } from "./redis";
import { insertItemSchema, insertMatchSchema, insertNotificationSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Object storage routes
  app.get("/objects/:objectPath(*)", async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error accessing object:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  app.post("/api/objects/upload", async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });

  // Item management routes
  app.post("/api/items", async (req, res) => {
    try {
      const validatedData = insertItemSchema.parse(req.body);
      
      let aiAnalysis = null;
      let embedding = null;

      // If image is provided, analyze it with AI
      if (req.body.imageData) {
        try {
          aiAnalysis = await analyzeItemImage(req.body.imageData);
          embedding = await generateImageEmbedding(aiAnalysis.description);
        } catch (error) {
          console.error("AI analysis failed:", error);
        }
      }

      const itemData = {
        ...validatedData,
        aiDescription: aiAnalysis?.description,
        imageEmbedding: embedding,
      };

      const item = await storage.createItem(itemData);

      // Store in Redis for vector search
      await redisService.storeItem(item);
      
      // Add to geospatial index
      if (item.location) {
        await redisService.addItemToGeoIndex(
          item.id, 
          item.location.latitude, 
          item.location.longitude
        );
      }

      // Log analytics event
      await redisService.logAnalyticsEvent('item_created', {
        itemId: item.id,
        type: item.type,
        category: item.category,
        hasImage: !!req.body.imageData,
        aiAnalyzed: !!aiAnalysis
      });

      // If this is a lost item, search for potential matches
      if (item.type === 'lost' && embedding) {
        const similarItems = await redisService.searchSimilarItems(embedding, 'lost', 5);
        
        for (const similarItem of similarItems) {
          if (similarItem.id !== item.id) {
            const distance = await calculateDistance(
              item.location.latitude,
              item.location.longitude,
              similarItem.location.latitude,
              similarItem.location.longitude
            );

            // Create potential match if similarity is high and distance is reasonable
            const confidence = calculateConfidence(item, similarItem);
            if (confidence > 0.7 && distance < 10000) { // 10km radius
              const match = await storage.createMatch({
                lostItemId: item.id,
                foundItemId: similarItem.id,
                confidence: confidence.toString(),
                distance: distance.toString()
              });

              // Publish match notification
              await redisService.publishMatchNotification({
                type: 'match_found',
                matchId: match.id,
                lostItemId: item.id,
                foundItemId: similarItem.id,
                confidence,
                distance
              });

              // Log match event
              await redisService.logMatchEvent({
                matchId: match.id,
                confidence,
                distance
              });
            }
          }
        }
      }

      res.json({ item, aiAnalysis });
    } catch (error) {
      console.error("Error creating item:", error);
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: "Invalid data", details: error.errors });
      } else {
        res.status(500).json({ error: "Failed to create item" });
      }
    }
  });

  app.get("/api/items", async (req, res) => {
    try {
      const { type, category, limit = "20", offset = "0" } = req.query;
      const items = await storage.getItems({
        type: type as string,
        category: category as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });
      res.json(items);
    } catch (error) {
      console.error("Error fetching items:", error);
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  app.get("/api/items/:id", async (req, res) => {
    try {
      const item = await storage.getItem(req.params.id);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error fetching item:", error);
      res.status(500).json({ error: "Failed to fetch item" });
    }
  });

  // Match management routes
  app.get("/api/matches", async (req, res) => {
    try {
      const { status, limit = "20", offset = "0" } = req.query;
      const matches = await storage.getMatches({
        status: status as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });
      res.json(matches);
    } catch (error) {
      console.error("Error fetching matches:", error);
      res.status(500).json({ error: "Failed to fetch matches" });
    }
  });

  app.put("/api/matches/:id/confirm", async (req, res) => {
    try {
      const { confirmedBy } = req.body;
      const match = await storage.updateMatchStatus(req.params.id, 'confirmed', confirmedBy);
      
      if (match) {
        // Publish confirmation notification
        await redisService.publishMatchNotification({
          type: 'match_confirmed',
          matchId: match.id,
          confirmedBy
        });

        // Log analytics event
        await redisService.logAnalyticsEvent('match_confirmed', {
          matchId: match.id,
          confirmedBy
        });
      }

      res.json(match);
    } catch (error) {
      console.error("Error confirming match:", error);
      res.status(500).json({ error: "Failed to confirm match" });
    }
  });

  app.put("/api/matches/:id/reject", async (req, res) => {
    try {
      const { rejectedBy } = req.body;
      const match = await storage.updateMatchStatus(req.params.id, 'rejected', rejectedBy);
      
      if (match) {
        // Log analytics event
        await redisService.logAnalyticsEvent('match_rejected', {
          matchId: match.id,
          rejectedBy
        });
      }

      res.json(match);
    } catch (error) {
      console.error("Error rejecting match:", error);
      res.status(500).json({ error: "Failed to reject match" });
    }
  });

  // Search routes
  app.get("/api/search/nearby", async (req, res) => {
    try {
      const { lat, lon, radius = "5" } = req.query;
      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lon as string);
      const radiusKm = parseFloat(radius as string);

      const nearbyItems = await redisService.searchNearbyItems(latitude, longitude, radiusKm);
      
      // Get full item data for each nearby item
      const items = await Promise.all(
        nearbyItems.map(async (nearby) => {
          const item = await storage.getItem(nearby.itemId);
          return item ? { ...item, distance: nearby.distance } : null;
        })
      );

      res.json(items.filter(item => item !== null));
    } catch (error) {
      console.error("Error searching nearby items:", error);
      res.status(500).json({ error: "Failed to search nearby items" });
    }
  });

  // Analytics routes
  app.get("/api/analytics", async (req, res) => {
    try {
      const redisAnalytics = await redisService.getAnalytics();
      const dbStats = await storage.getAnalytics();
      
      res.json({
        ...redisAnalytics,
        ...dbStats
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Notifications routes
  app.get("/api/notifications", async (req, res) => {
    try {
      const { limit = "20", offset = "0" } = req.query;
      const notifications = await storage.getNotifications({
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // Image processing endpoint
  app.post("/api/process-image", async (req, res) => {
    try {
      const { imageUrl } = req.body;
      
      if (!imageUrl) {
        return res.status(400).json({ error: "Image URL is required" });
      }

      // Normalize the object path
      const objectStorageService = new ObjectStorageService();
      const objectPath = objectStorageService.normalizeObjectEntityPath(imageUrl);

      res.json({ 
        success: true,
        objectPath,
        message: "Image processed successfully"
      });
    } catch (error) {
      console.error("Error processing image:", error);
      res.status(500).json({ error: "Failed to process image" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    console.log('Client connected to WebSocket');

    // Subscribe to Redis notifications and forward to WebSocket clients
    redisService.subscribeToMatchNotifications((notification) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(notification));
      }
    });

    ws.on('close', () => {
      console.log('Client disconnected from WebSocket');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}

// Helper functions
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI/180;
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c;
}

function calculateConfidence(item1: any, item2: any): number {
  let confidence = 0;

  // Category match
  if (item1.category === item2.category) {
    confidence += 0.3;
  }

  // Title similarity (simple keyword matching)
  const words1 = item1.title.toLowerCase().split(' ');
  const words2 = item2.title.toLowerCase().split(' ');
  const commonWords = words1.filter((word: string) => words2.includes(word));
  confidence += (commonWords.length / Math.max(words1.length, words2.length)) * 0.4;

  // AI description similarity (if available)
  if (item1.aiDescription && item2.aiDescription) {
    const desc1Words = item1.aiDescription.toLowerCase().split(' ');
    const desc2Words = item2.aiDescription.toLowerCase().split(' ');
    const commonDescWords = desc1Words.filter((word: string) => desc2Words.includes(word));
    confidence += (commonDescWords.length / Math.max(desc1Words.length, desc2Words.length)) * 0.3;
  }

  return Math.min(confidence, 1.0);
}
