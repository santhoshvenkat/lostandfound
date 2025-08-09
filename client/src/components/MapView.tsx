import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Crosshair, MapPin } from 'lucide-react';
import type { Item } from '@/types';

interface MapViewProps {
  items: Item[];
  center?: { latitude: number; longitude: number };
  userLocation?: { latitude: number; longitude: number };
  onItemClick?: (item: Item) => void;
  className?: string;
}

export function MapView({ 
  items, 
  center, 
  userLocation, 
  onItemClick,
  className = "h-96"
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(12);
  const [mapCenter, setMapCenter] = useState(center || userLocation || { latitude: 40.7128, longitude: -74.0060 });

  // Calculate viewport bounds for item positioning
  const getItemPosition = (item: Item) => {
    if (!mapCenter) return { left: '50%', top: '50%' };
    
    // Simple mercator projection for demo purposes
    const latDiff = item.location.latitude - mapCenter.latitude;
    const lonDiff = item.location.longitude - mapCenter.longitude;
    
    // Scale based on zoom level
    const scale = Math.pow(2, zoom - 10);
    
    const x = 50 + (lonDiff * scale * 100);
    const y = 50 - (latDiff * scale * 100);
    
    return {
      left: `${Math.max(5, Math.min(95, x))}%`,
      top: `${Math.max(5, Math.min(95, y))}%`
    };
  };

  const handleZoomIn = () => {
    setZoom(prev => Math.min(18, prev + 1));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(3, prev - 1));
  };

  const handleCenterOnUser = () => {
    if (userLocation) {
      setMapCenter(userLocation);
    }
  };

  return (
    <div className={`bg-white rounded-2xl shadow-lg overflow-hidden ${className}`}>
      <div className="p-6 border-b">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Nearby Items Map</h2>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-amber-500 rounded-full"></div>
              <span className="text-sm text-gray-600">Lost Items</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-emerald-500 rounded-full"></div>
              <span className="text-sm text-gray-600">Found Items</span>
            </div>
          </div>
        </div>
      </div>
      
      <div 
        ref={mapRef}
        className="relative bg-gradient-to-br from-blue-50 to-indigo-100 overflow-hidden"
        style={{ height: 'calc(100% - 73px)' }}
      >
        {/* Street map background */}
        <img 
          src="https://images.unsplash.com/photo-1524661135-423995f22d0b?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=400" 
          alt="City map overview" 
          className="w-full h-full object-cover opacity-30"
        />
        
        {/* Map markers overlay */}
        <div className="absolute inset-0">
          {/* User location marker */}
          {userLocation && (
            <div 
              className="absolute transform -translate-x-1/2 -translate-y-1/2 z-20"
              style={getItemPosition({ 
                location: userLocation, 
                id: 'user' 
              } as Item)}
            >
              <div className="relative">
                <div className="w-6 h-6 bg-blue-500 rounded-full border-4 border-white shadow-lg flex items-center justify-center">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-blue-500 text-white px-2 py-1 rounded shadow text-xs whitespace-nowrap">
                  You are here
                </div>
              </div>
            </div>
          )}
          
          {/* Item markers */}
          {items.map((item) => (
            <div 
              key={item.id}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 z-10 cursor-pointer"
              style={getItemPosition(item)}
              onClick={() => onItemClick?.(item)}
            >
              <div className="relative">
                <div 
                  className={`w-4 h-4 ${
                    item.type === 'lost' ? 'bg-amber-500' : 'bg-emerald-500'
                  } rounded-full animate-pulse border-2 border-white shadow-lg`}
                ></div>
                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-white px-2 py-1 rounded shadow text-xs whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity">
                  {item.type === 'lost' ? 'Lost' : 'Found'}: {item.title}
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {/* Map controls */}
        <div className="absolute top-4 right-4 flex flex-col space-y-2">
          <button 
            onClick={handleZoomIn}
            className="bg-white hover:bg-gray-50 p-2 rounded-lg shadow transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4 text-gray-600" />
          </button>
          <button 
            onClick={handleZoomOut}
            className="bg-white hover:bg-gray-50 p-2 rounded-lg shadow transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4 text-gray-600" />
          </button>
          {userLocation && (
            <button 
              onClick={handleCenterOnUser}
              className="bg-white hover:bg-gray-50 p-2 rounded-lg shadow transition-colors"
              title="Center on your location"
            >
              <Crosshair className="w-4 h-4 text-gray-600" />
            </button>
          )}
        </div>

        {/* Zoom level indicator */}
        <div className="absolute bottom-4 left-4 bg-white px-3 py-1 rounded shadow text-sm text-gray-600">
          Zoom: {zoom}
        </div>
      </div>
    </div>
  );
}
