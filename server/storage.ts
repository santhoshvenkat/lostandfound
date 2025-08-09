import { type Item, type InsertItem, type Match, type InsertMatch, type Notification, type InsertNotification, type Analytics, type InsertAnalytics } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Item operations
  getItem(id: string): Promise<Item | undefined>;
  createItem(item: InsertItem): Promise<Item>;
  getItems(filters: {
    type?: string;
    category?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Item[]>;
  updateItemStatus(id: string, status: string): Promise<Item | undefined>;

  // Match operations
  createMatch(match: InsertMatch): Promise<Match>;
  getMatches(filters: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Match[]>;
  getMatchesByItem(itemId: string): Promise<Match[]>;
  updateMatchStatus(id: string, status: string, confirmedBy?: string): Promise<Match | undefined>;

  // Notification operations
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(filters: {
    itemId?: string;
    read?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<Notification | undefined>;

  // Analytics operations
  createAnalyticsEvent(event: InsertAnalytics): Promise<Analytics>;
  getAnalytics(): Promise<{
    totalItems: number;
    totalMatches: number;
    successfulMatches: number;
    avgResponseTime: number;
    activeUsers: number;
  }>;
}

export class MemStorage implements IStorage {
  private items: Map<string, Item>;
  private matches: Map<string, Match>;
  private notifications: Map<string, Notification>;
  private analytics: Map<string, Analytics>;

  constructor() {
    this.items = new Map();
    this.matches = new Map();
    this.notifications = new Map();
    this.analytics = new Map();
  }

  // Item operations
  async getItem(id: string): Promise<Item | undefined> {
    return this.items.get(id);
  }

  async createItem(insertItem: InsertItem): Promise<Item> {
    const id = randomUUID();
    const now = new Date();
    const item: Item = {
      ...insertItem,
      id,
      status: 'active',
      aiDescription: null,
      imageEmbedding: null,
      createdAt: now,
      updatedAt: now,
      description: insertItem.description || null,
      imageUrl: insertItem.imageUrl || null,
      contactName: insertItem.contactName || null,
      contactInfo: insertItem.contactInfo || null,
      location: {
        ...insertItem.location,
        details: insertItem.location.details as string | undefined,
      },
    };
    this.items.set(id, item);
    return item;
  }

  async getItems(filters: {
    type?: string;
    category?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Item[]> {
    let items = Array.from(this.items.values());
    
    if (filters.type) {
      items = items.filter(item => item.type === filters.type);
    }
    if (filters.category) {
      items = items.filter(item => item.category === filters.category);
    }
    if (filters.status) {
      items = items.filter(item => item.status === filters.status);
    }

    // Sort by creation date (newest first)
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const offset = filters.offset || 0;
    const limit = filters.limit || 20;
    return items.slice(offset, offset + limit);
  }

  async updateItemStatus(id: string, status: string): Promise<Item | undefined> {
    const item = this.items.get(id);
    if (item) {
      const updatedItem = { ...item, status, updatedAt: new Date() };
      this.items.set(id, updatedItem);
      return updatedItem;
    }
    return undefined;
  }

  // Match operations
  async createMatch(insertMatch: InsertMatch): Promise<Match> {
    const id = randomUUID();
    const now = new Date();
    const match: Match = {
      ...insertMatch,
      id,
      status: 'pending',
      confirmedBy: null,
      createdAt: now,
      updatedAt: now,
      distance: insertMatch.distance || null,
    };
    this.matches.set(id, match);
    return match;
  }

  async getMatches(filters: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Match[]> {
    let matches = Array.from(this.matches.values());
    
    if (filters.status) {
      matches = matches.filter(match => match.status === filters.status);
    }

    // Sort by creation date (newest first)
    matches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const offset = filters.offset || 0;
    const limit = filters.limit || 20;
    return matches.slice(offset, offset + limit);
  }

  async getMatchesByItem(itemId: string): Promise<Match[]> {
    return Array.from(this.matches.values()).filter(
      match => match.lostItemId === itemId || match.foundItemId === itemId
    );
  }

  async updateMatchStatus(id: string, status: string, confirmedBy?: string): Promise<Match | undefined> {
    const match = this.matches.get(id);
    if (match) {
      const updatedMatch = { 
        ...match, 
        status, 
        confirmedBy: confirmedBy || null,
        updatedAt: new Date() 
      };
      this.matches.set(id, updatedMatch);
      return updatedMatch;
    }
    return undefined;
  }

  // Notification operations
  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const now = new Date();
    const notification: Notification = {
      ...insertNotification,
      id,
      read: false,
      createdAt: now,
      matchId: insertNotification.matchId || null,
    };
    this.notifications.set(id, notification);
    return notification;
  }

  async getNotifications(filters: {
    itemId?: string;
    read?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Notification[]> {
    let notifications = Array.from(this.notifications.values());
    
    if (filters.itemId) {
      notifications = notifications.filter(notification => notification.itemId === filters.itemId);
    }
    if (filters.read !== undefined) {
      notifications = notifications.filter(notification => notification.read === filters.read);
    }

    // Sort by creation date (newest first)
    notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const offset = filters.offset || 0;
    const limit = filters.limit || 20;
    return notifications.slice(offset, offset + limit);
  }

  async markNotificationRead(id: string): Promise<Notification | undefined> {
    const notification = this.notifications.get(id);
    if (notification) {
      const updatedNotification = { ...notification, read: true };
      this.notifications.set(id, updatedNotification);
      return updatedNotification;
    }
    return undefined;
  }

  // Analytics operations
  async createAnalyticsEvent(insertAnalytics: InsertAnalytics): Promise<Analytics> {
    const id = randomUUID();
    const now = new Date();
    const analytics: Analytics = {
      ...insertAnalytics,
      id,
      timestamp: now,
      data: insertAnalytics.data || null,
    };
    this.analytics.set(id, analytics);
    return analytics;
  }

  async getAnalytics(): Promise<{
    totalItems: number;
    totalMatches: number;
    successfulMatches: number;
    avgResponseTime: number;
    activeUsers: number;
  }> {
    const totalItems = this.items.size;
    const totalMatches = this.matches.size;
    const successfulMatches = Array.from(this.matches.values()).filter(
      match => match.status === 'confirmed'
    ).length;

    // Simulate some statistics
    const avgResponseTime = 2.3; // seconds
    const activeUsers = Math.floor(Math.random() * 200) + 50; // 50-250 users

    return {
      totalItems,
      totalMatches,
      successfulMatches,
      avgResponseTime,
      activeUsers,
    };
  }
}

export const storage = new MemStorage();
