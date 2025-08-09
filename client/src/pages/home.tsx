import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigation, Bell, Activity, TrendingUp, Users, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ReportModal } from '@/components/ReportModal';
import { MapView } from '@/components/MapView';
import { MatchCard } from '@/components/MatchCard';
import { NotificationToast, ToastContainer, useToasts } from '@/components/NotificationToast';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useGeolocation } from '@/hooks/useGeolocation';
import { api } from '@/lib/api';
import type { Item, Match, Analytics, WebSocketMessage } from '@/types';

export default function Home() {
  const [showLostModal, setShowLostModal] = useState(false);
  const [showFoundModal, setShowFoundModal] = useState(false);
  const queryClient = useQueryClient();
  const { toasts, removeToast, showSuccess, showError, showInfo } = useToasts();
  const { location } = useGeolocation();

  // Fetch data
  const { data: recentItems = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['/api/items'],
    queryFn: () => api.getItems({ limit: 20 }),
  });

  const { data: recentMatches = [], isLoading: matchesLoading } = useQuery({
    queryKey: ['/api/matches'],
    queryFn: () => api.getMatches({ limit: 10 }),
  });

  const { data: analytics } = useQuery<Analytics>({
    queryKey: ['/api/analytics'],
    queryFn: () => api.getAnalytics(),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: nearbyItems = [] } = useQuery({
    queryKey: ['/api/search/nearby', location],
    queryFn: () => location 
      ? api.searchNearby({ lat: location.latitude, lon: location.longitude, radius: 5 })
      : Promise.resolve([]),
    enabled: !!location,
  });

  // WebSocket for real-time updates
  useWebSocket((message: WebSocketMessage) => {
    switch (message.type) {
      case 'match_found':
        showSuccess('New Match Found!', 'We found a potential match for an item near your location.');
        // Refresh matches
        queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
        break;
      case 'match_confirmed':
        showInfo('Match Confirmed', 'A match has been confirmed between two users.');
        queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
        break;
      default:
        console.log('Unknown WebSocket message:', message);
    }
  });

  const handleItemCreated = (item: Item) => {
    showSuccess(
      'Item Reported!', 
      `${item.type === 'lost' ? 'Lost' : 'Found'} item "${item.title}" has been added. AI is searching for matches.`
    );
    
    // Refresh relevant queries
    queryClient.invalidateQueries({ queryKey: ['/api/items'] });
    queryClient.invalidateQueries({ queryKey: ['/api/analytics'] });
    if (location) {
      queryClient.invalidateQueries({ queryKey: ['/api/search/nearby'] });
    }
  };

  const handleConfirmMatch = async (matchId: string) => {
    try {
      await api.confirmMatch(matchId, 'user');
      showSuccess('Match Confirmed!', 'Contact information has been shared with both parties.');
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
    } catch (error) {
      showError('Error', 'Failed to confirm match. Please try again.');
    }
  };

  const handleRejectMatch = async (matchId: string) => {
    try {
      await api.rejectMatch(matchId, 'user');
      showInfo('Match Rejected', 'This match has been marked as not relevant.');
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
    } catch (error) {
      showError('Error', 'Failed to reject match. Please try again.');
    }
  };

  // Get items for map display
  const mapItems = nearbyItems.slice(0, 20); // Limit for performance

  // Filter matches with their associated items
  const matchesWithItems = recentMatches.map((match: any) => {
    const lostItem = recentItems.find((item: any) => item.id === match.lostItemId);
    const foundItem = recentItems.find((item: any) => item.id === match.foundItemId);
    return { match, lostItem, foundItem };
  }).filter(({ lostItem, foundItem }: { lostItem: any; foundItem: any }) => lostItem && foundItem);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-800 text-white shadow-lg sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-white/20 backdrop-blur rounded-full p-2">
                <Navigation className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">LostFound AI</h1>
                <p className="text-sm opacity-90">Powered by Redis 8</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Real-time indicator */}
              <div className="flex items-center space-x-2 bg-white/20 backdrop-blur rounded-full px-3 py-1">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-sm">
                  {analytics?.totalItems || 0} Active
                </span>
              </div>
              
              <button className="bg-white/20 backdrop-blur hover:bg-white/30 rounded-full p-2 transition-colors relative">
                <Bell className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 bg-yellow-500 text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {toasts.length}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Find Your Lost Items with AI
            </h2>
            <p className="text-gray-600 mb-8 text-lg">
              Upload a photo and let our AI instantly match lost items with found ones using vector search and real-time notifications
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => setShowLostModal(true)}
                className="bg-yellow-500 hover:bg-yellow-600 text-white px-8 py-4 text-lg font-semibold shadow-lg transition-all transform hover:scale-105"
                size="lg"
              >
                <Activity className="w-5 h-5 mr-3" />
                Report Lost Item
              </Button>
              <Button 
                onClick={() => setShowFoundModal(true)}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-4 text-lg font-semibold shadow-lg transition-all transform hover:scale-105"
                size="lg"
              >
                <Navigation className="w-5 h-5 mr-3" />
                Report Found Item
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Dashboard */}
      <section className="bg-gray-50 py-8">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Activity className="w-6 h-6 text-yellow-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {analytics?.totalItems || 0}
                </h3>
                <p className="text-gray-600">Items Reported</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <TrendingUp className="w-6 h-6 text-emerald-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {analytics?.successfulMatches || 0}
                </h3>
                <p className="text-gray-600">Successful Matches</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6 text-indigo-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {analytics?.avgResponseTime || 2.3}s
                </h3>
                <p className="text-gray-600">Avg Match Time</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Users className="w-6 h-6 text-purple-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {analytics?.activeUsers || 0}
                </h3>
                <p className="text-gray-600">Active Users</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Recent Matches */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Recent Matches</h2>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span>Live updates via Redis Pub/Sub</span>
            </div>
          </div>
          
          {matchesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="pt-6">
                    <div className="h-4 bg-gray-200 rounded mb-4"></div>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="h-24 bg-gray-200 rounded"></div>
                      <div className="h-24 bg-gray-200 rounded"></div>
                    </div>
                    <div className="h-4 bg-gray-200 rounded"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : matchesWithItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {matchesWithItems.map(({ match, lostItem, foundItem }: { match: any; lostItem: any; foundItem: any }) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  lostItem={lostItem}
                  foundItem={foundItem}
                  onConfirm={handleConfirmMatch}
                  onReject={handleRejectMatch}
                />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center py-12">
                <Navigation className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No matches found yet</h3>
                <p className="text-gray-600">Report lost or found items to start finding matches with AI!</p>
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      {/* Interactive Map */}
      <section className="bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <MapView
            items={mapItems}
            userLocation={location || undefined}
            center={location || undefined}
            className="h-96"
            onItemClick={(item) => {
              showInfo(`${item.type === 'lost' ? 'Lost' : 'Found'} Item`, item.title);
            }}
          />
        </div>
      </section>

      {/* Technology Stack */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Technology Stack</h2>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">
              Built with modern web technologies. Currently running with in-memory storage - add Redis/OpenAI keys for advanced features
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: '⚛️',
                title: 'React + TypeScript',
                description: 'Modern frontend with full type safety and component-based architecture',
                code: 'const [items, setItems] = useState<Item[]>([]);',
                status: 'active'
              },
              {
                icon: '🚀',
                title: 'Express.js + WebSockets',
                description: 'RESTful API with real-time communication capabilities',
                code: 'app.get("/api/items", async (req, res) => {...}',
                status: 'active'
              },
              {
                icon: '💾',
                title: 'In-Memory Storage',
                description: 'Fast local storage for development. Add database for production',
                code: 'const storage = new MemStorage();',
                status: 'active'
              },
              {
                icon: '🧠',
                title: 'AI Vision (Optional)',
                description: 'OpenAI image analysis - add OPENAI_API_KEY to enable',
                code: 'analyzeItemImage(base64Image)',
                status: 'disabled'
              },
              {
                icon: '🔍',
                title: 'Vector Search (Optional)',
                description: 'Redis vector search for smart matching - add REDIS_HOST to enable',
                code: 'FT.SEARCH items "@embedding:[VECTOR_RANGE]"',
                status: 'disabled'
              },
              {
                icon: '📍',
                title: 'Location Services',
                description: 'Browser geolocation for finding nearby items',
                code: 'navigator.geolocation.getCurrentPosition()',
                status: 'active'
              },
            ].map((feature, index) => (
              <Card key={index} className={`hover:shadow-lg transition-shadow ${feature.status === 'disabled' ? 'opacity-60' : ''}`}>
                <CardContent className="pt-8 text-center">
                  <div className="text-4xl mb-4">{feature.icon}</div>
                  <div className="flex items-center justify-center mb-3">
                    <h3 className="text-xl font-bold text-gray-900">{feature.title}</h3>
                    <div className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                      feature.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {feature.status === 'active' ? 'WORKING' : 'OPTIONAL'}
                    </div>
                  </div>
                  <p className="text-gray-600 mb-4">{feature.description}</p>
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-700 font-mono text-left">
                    {feature.code}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 mt-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center space-x-3 mb-6">
                <div className="bg-indigo-600 rounded-full p-2">
                  <Navigation className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">LostFound AI</h3>
                  <p className="text-sm opacity-75">Free & Open Source</p>
                </div>
              </div>
              <p className="text-gray-300 mb-6">
                A modern lost & found platform built with React and Express.js. Currently running in free mode with in-memory storage.
              </p>
              <div className="text-sm text-gray-400">
                <h4 className="font-semibold mb-2">Current Status</h4>
                <ul className="space-y-1">
                  <li>✅ Basic item reporting & search</li>
                  <li>✅ Location-based discovery</li>
                  <li>✅ Real-time WebSocket updates</li>
                  <li>🔑 AI features require OpenAI API key</li>
                  <li>🔑 Advanced search requires Redis</li>
                </ul>
              </div>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">How It Works</h4>
              <ul className="space-y-2 text-gray-400">
                <li>• Report lost or found items</li>
                <li>• Browse nearby items by location</li>
                <li>• Get real-time match notifications</li>
                <li>• Contact item owners securely</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Features Available</h4>
              <ul className="space-y-2 text-gray-400">
                <li>✅ Item reporting & management</li>
                <li>✅ Location-based search</li>
                <li>✅ Real-time updates</li>
                <li>🔑 AI image analysis (optional)</li>
                <li>🔑 Vector similarity (optional)</li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-gray-800 pt-8 mt-8 text-center text-gray-400">
            <p>&copy; 2025 LostFound AI - Free & Open Source. Built for the community.</p>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ReportModal
        isOpen={showLostModal}
        onClose={() => setShowLostModal(false)}
        type="lost"
        onSuccess={handleItemCreated}
      />
      
      <ReportModal
        isOpen={showFoundModal}
        onClose={() => setShowFoundModal(false)}
        type="found"
        onSuccess={handleItemCreated}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
