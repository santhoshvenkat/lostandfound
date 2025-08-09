import { useState } from 'react';
import { CheckCircle, XCircle, MapPin, Clock, Camera, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Item, Match } from '@/types';

interface MatchCardProps {
  match: Match;
  lostItem: Item;
  foundItem: Item;
  onConfirm?: (matchId: string) => void;
  onReject?: (matchId: string) => void;
  className?: string;
}

export function MatchCard({ 
  match, 
  lostItem, 
  foundItem, 
  onConfirm, 
  onReject,
  className = ""
}: MatchCardProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleConfirm = async () => {
    if (!onConfirm || isProcessing) return;
    setIsProcessing(true);
    try {
      await onConfirm(match.id);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!onReject || isProcessing) return;
    setIsProcessing(true);
    try {
      await onReject(match.id);
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = () => {
    switch (match.status) {
      case 'confirmed':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
            <CheckCircle className="w-3 h-3 mr-1" />
            Matched
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
            <Clock className="w-3 h-3 mr-1" />
            Potential Match
          </Badge>
        );
    }
  };

  const getConfidenceColor = () => {
    const confidence = parseFloat(match.confidence);
    if (confidence >= 0.9) return 'bg-green-100 text-green-800';
    if (confidence >= 0.7) return 'bg-yellow-100 text-yellow-800';
    return 'bg-orange-100 text-orange-800';
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  return (
    <div className={`bg-white rounded-xl shadow-sm hover:shadow-lg transition-shadow p-6 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        {getStatusBadge()}
        <span className="text-sm text-gray-500">
          {formatTimeAgo(match.createdAt)}
        </span>
      </div>
      
      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Lost Item */}
        <div className="text-center">
          <div className="relative mb-2">
            {lostItem.imageUrl ? (
              <img 
                src={lostItem.imageUrl} 
                alt={lostItem.title}
                className="w-full h-24 object-cover rounded-lg"
              />
            ) : (
              <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center">
                <Camera className="w-6 h-6 text-gray-400" />
              </div>
            )}
            <div className="absolute top-1 left-1 bg-amber-500 text-white px-1 py-0.5 rounded text-xs font-medium">
              LOST
            </div>
          </div>
          <h4 className="font-medium text-gray-900 text-sm">{lostItem.title}</h4>
          <p className="text-xs text-gray-600 truncate">{lostItem.description}</p>
        </div>
        
        {/* Found Item */}
        <div className="text-center">
          <div className="relative mb-2">
            {foundItem.imageUrl ? (
              <img 
                src={foundItem.imageUrl} 
                alt={foundItem.title}
                className="w-full h-24 object-cover rounded-lg"
              />
            ) : (
              <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center">
                <Camera className="w-6 h-6 text-gray-400" />
              </div>
            )}
            <div className="absolute top-1 left-1 bg-emerald-500 text-white px-1 py-0.5 rounded text-xs font-medium">
              FOUND
            </div>
          </div>
          <h4 className="font-medium text-gray-900 text-sm">{foundItem.title}</h4>
          <p className="text-xs text-gray-600 truncate">{foundItem.description}</p>
        </div>
      </div>
      
      <div className="flex items-center justify-between text-sm mb-4">
        <div className="flex items-center text-gray-600">
          <MapPin className="w-4 h-4 mr-1" />
          <span>
            {match.distance ? `${parseFloat(match.distance).toFixed(1)}m away` : 'Distance unknown'}
          </span>
        </div>
        <div className={`px-2 py-1 rounded ${getConfidenceColor()}`}>
          {Math.round(parseFloat(match.confidence) * 100)}% match
        </div>
      </div>

      {/* Contact Information */}
      {match.status === 'confirmed' && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
          <h5 className="font-medium text-blue-900 mb-2">Contact Information</h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-blue-700 font-medium">Lost by:</span>
              <div className="text-blue-600">
                <User className="w-3 h-3 inline mr-1" />
                {lostItem.contactName || 'Anonymous'}
              </div>
            </div>
            <div>
              <span className="text-blue-700 font-medium">Found by:</span>
              <div className="text-blue-600">
                <User className="w-3 h-3 inline mr-1" />
                {foundItem.contactName || 'Anonymous'}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Action buttons for pending matches */}
      {match.status === 'pending' && (onConfirm || onReject) && (
        <div className="flex gap-2">
          {onConfirm && (
            <Button 
              onClick={handleConfirm}
              disabled={isProcessing}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
              size="sm"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              {isProcessing ? 'Confirming...' : 'Confirm Match'}
            </Button>
          )}
          {onReject && (
            <Button 
              onClick={handleReject}
              disabled={isProcessing}
              variant="outline"
              className="flex-1"
              size="sm"
            >
              <XCircle className="w-4 h-4 mr-2" />
              {isProcessing ? 'Rejecting...' : 'Not Mine'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
