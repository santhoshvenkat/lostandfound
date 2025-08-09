import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Camera, Upload, MapPin, Brain, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ObjectUploader } from '@/components/ObjectUploader';
import { useGeolocation } from '@/hooks/useGeolocation';
import { api } from '@/lib/api';
import type { UploadResult } from '@uppy/core';
import type { Location, ImageAnalysisResult } from '@/types';

const reportFormSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  locationDetails: z.string().optional(),
  contactName: z.string().optional(),
  contactMethod: z.enum(['anonymous', 'email', 'phone']),
  contactInfo: z.string().optional(),
});

type ReportFormData = z.infer<typeof reportFormSchema>;

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'lost' | 'found';
  onSuccess?: (item: any) => void;
}

export function ReportModal({ isOpen, onClose, type, onSuccess }: ReportModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageData, setImageData] = useState<string>('');
  const [aiAnalysis, setAiAnalysis] = useState<ImageAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showCamera, setShowCamera] = useState(false);
  
  const { location, loading: locationLoading, requestLocation } = useGeolocation();

  const form = useForm<ReportFormData>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: '',
      locationDetails: '',
      contactName: '',
      contactMethod: 'anonymous',
      contactInfo: '',
    },
  });

  // Update form when AI analysis is available
  useEffect(() => {
    if (aiAnalysis) {
      form.setValue('title', aiAnalysis.suggestedTitle);
      form.setValue('description', aiAnalysis.description);
      form.setValue('category', aiAnalysis.category);
    }
  }, [aiAnalysis, form]);

  const handleImageUpload = async (result: any) => {
    if (result.successful && result.successful.length > 0) {
      const uploadedFile = result.successful[0];
      
      if (uploadedFile.uploadURL) {
        setImageUrl(uploadedFile.uploadURL);
        
        // Process the image to get normalized path
        try {
          const processResult = await api.processImage(uploadedFile.uploadURL);
          if (processResult.objectPath) {
            setImageUrl(processResult.objectPath);
          }
        } catch (error) {
          console.error('Error processing image:', error);
        }
      }
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setShowCamera(true);
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Unable to access camera. Please use file upload instead.');
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        
        canvas.toBlob((blob) => {
          if (blob) {
            const reader = new FileReader();
            reader.onload = (e) => {
              const base64 = e.target?.result as string;
              const base64Data = base64.split(',')[1];
              setImageData(base64Data);
              analyzeImage(base64Data);
            };
            reader.readAsDataURL(blob);
          }
        }, 'image/jpeg', 0.8);
      }
      
      // Stop camera
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      setShowCamera(false);
    }
  };

  const analyzeImage = async (base64Data: string) => {
    setIsAnalyzing(true);
    try {
      // For demo purposes, we'll simulate AI analysis
      // In production, this would call the OpenAI Vision API
      const mockAnalysis: ImageAnalysisResult = {
        detectedItems: ['smartphone', 'protective case'],
        suggestedTitle: 'Red iPhone with protective case',
        description: 'A red smartphone with a black protective case, appears to be an iPhone model',
        category: 'electronics',
        confidence: 0.94
      };
      
      setAiAnalysis(mockAnalysis);
      
      // Update form fields
      form.setValue('title', mockAnalysis.suggestedTitle);
      form.setValue('description', mockAnalysis.description);
      form.setValue('category', mockAnalysis.category);
    } catch (error) {
      console.error('Error analyzing image:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const onSubmit = async (data: ReportFormData) => {
    if (!location) {
      alert('Location is required. Please enable location access.');
      return;
    }

    setIsSubmitting(true);
    try {
      const itemData = {
        ...data,
        type,
        imageUrl: imageUrl || undefined,
        imageData: imageData || undefined,
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          address: location.address,
          details: data.locationDetails,
        },
      };

      const result = await api.createItem(itemData);
      
      onSuccess?.(result.item);
      onClose();
      
      // Reset form
      form.reset();
      setImageUrl('');
      setImageData('');
      setAiAnalysis(null);
    } catch (error) {
      console.error('Error creating item:', error);
      alert('Failed to create item. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    // Stop camera if active
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setShowCamera(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            Report {type === 'lost' ? 'Lost' : 'Found'} Item
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Photo Upload Section */}
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-900">Upload Photo</label>
              
              {!showCamera && !imageData && (
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-indigo-500 transition-colors">
                  <div className="space-y-4">
                    <Camera className="w-12 h-12 text-gray-400 mx-auto" />
                    <div>
                      <p className="text-lg font-medium text-gray-900">Take Photo or Upload</p>
                      <p className="text-sm text-gray-600">AI will analyze your image automatically</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      <Button type="button" onClick={startCamera} className="bg-indigo-600 hover:bg-indigo-700">
                        <Camera className="w-4 h-4 mr-2" />
                        Use Camera
                      </Button>
                      <ObjectUploader
                        maxNumberOfFiles={1}
                        maxFileSize={10485760}
                        onGetUploadParameters={api.getUploadUrl}
                        onComplete={handleImageUpload}
                        buttonClassName="bg-gray-200 hover:bg-gray-300 text-gray-800"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload File
                      </ObjectUploader>
                    </div>
                  </div>
                </div>
              )}

              {/* Camera View */}
              {showCamera && (
                <div className="space-y-4">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full rounded-lg"
                  />
                  <div className="flex justify-center space-x-4">
                    <Button type="button" onClick={capturePhoto} className="bg-indigo-600 hover:bg-indigo-700">
                      <Camera className="w-4 h-4 mr-2" />
                      Capture Photo
                    </Button>
                    <Button type="button" onClick={() => setShowCamera(false)} variant="outline">
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Image Preview */}
              {imageData && (
                <div className="space-y-4">
                  <img
                    src={`data:image/jpeg;base64,${imageData}`}
                    alt="Captured item"
                    className="w-full max-h-64 object-contain rounded-lg"
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      setImageData('');
                      setAiAnalysis(null);
                    }}
                    variant="outline"
                    size="sm"
                  >
                    Retake Photo
                  </Button>
                </div>
              )}

              <canvas ref={canvasRef} className="hidden" />
              
              {/* AI Analysis Results */}
              {isAnalyzing && (
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                    <span className="text-blue-700 font-medium">Analyzing image with AI...</span>
                  </div>
                </div>
              )}

              {aiAnalysis && (
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Brain className="w-5 h-5 text-blue-500 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="font-medium text-blue-900 mb-2">AI Analysis Results</h4>
                      <div className="space-y-1 text-sm text-blue-800">
                        <p>• Detected: {aiAnalysis.detectedItems.join(', ')}</p>
                        <p>• Confidence: {Math.round(aiAnalysis.confidence * 100)}%</p>
                        <p>• Suggested title: "{aiAnalysis.suggestedTitle}"</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Item Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Item Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., iPhone 14 Pro" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="electronics">Electronics</SelectItem>
                        <SelectItem value="accessories">Accessories</SelectItem>
                        <SelectItem value="clothing">Clothing</SelectItem>
                        <SelectItem value="bags">Bags & Luggage</SelectItem>
                        <SelectItem value="jewelry">Jewelry</SelectItem>
                        <SelectItem value="documents">Documents</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Additional details that might help identify the item..."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Location Section */}
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-900">Location</label>
              
              <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                <MapPin className="w-5 h-5 text-indigo-600" />
                <div className="flex-1">
                  {locationLoading ? (
                    <div className="flex items-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-gray-600">Getting location...</span>
                    </div>
                  ) : location ? (
                    <>
                      <p className="font-medium text-gray-900">Current Location</p>
                      <p className="text-sm text-gray-600">{location.address}</p>
                    </>
                  ) : (
                    <p className="text-gray-600">Location not available</p>
                  )}
                </div>
                <Button type="button" onClick={requestLocation} variant="outline" size="sm">
                  {location ? 'Update' : 'Get Location'}
                </Button>
              </div>
              
              <FormField
                control={form.control}
                name="locationDetails"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Specific Location Details</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Near the coffee shop entrance" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Contact Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="contactName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Name (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Your name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="contactMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="anonymous">Anonymous (app notifications only)</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="phone">Phone</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Contact Info Input */}
            {form.watch('contactMethod') !== 'anonymous' && (
              <FormField
                control={form.control}
                name="contactInfo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {form.watch('contactMethod') === 'email' ? 'Email Address' : 'Phone Number'}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={
                          form.watch('contactMethod') === 'email' 
                            ? 'your.email@example.com' 
                            : '+1 (555) 123-4567'
                        }
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-6">
              <Button
                type="submit"
                disabled={isSubmitting || !location}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4 mr-2" />
                    {type === 'lost' ? 'Start AI Search' : 'List Found Item'}
                  </>
                )}
              </Button>
              <Button type="button" onClick={handleClose} variant="outline" className="flex-1">
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
