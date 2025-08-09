import { useState, useEffect } from 'react';
import type { Location } from '@/types';

interface GeolocationState {
  location: Location | null;
  loading: boolean;
  error: string | null;
}

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    location: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!navigator.geolocation) {
      setState({
        location: null,
        loading: false,
        error: 'Geolocation is not supported by this browser',
      });
      return;
    }

    const success = async (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords;
      
      try {
        // Reverse geocoding to get address
        const response = await fetch(
          `https://api.opencagedata.com/geocode/v1/json?q=${latitude}+${longitude}&key=${import.meta.env.VITE_OPENCAGE_API_KEY || 'demo'}`
        );
        
        let address = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        
        if (response.ok) {
          const data = await response.json();
          if (data.results && data.results.length > 0) {
            address = data.results[0].formatted;
          }
        }

        setState({
          location: { latitude, longitude, address },
          loading: false,
          error: null,
        });
      } catch (error) {
        setState({
          location: { 
            latitude, 
            longitude, 
            address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` 
          },
          loading: false,
          error: null,
        });
      }
    };

    const error = (err: GeolocationPositionError) => {
      setState({
        location: null,
        loading: false,
        error: err.message,
      });
    };

    navigator.geolocation.getCurrentPosition(success, error, {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0,
    });
  }, []);

  const requestLocation = () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          const response = await fetch(
            `https://api.opencagedata.com/geocode/v1/json?q=${latitude}+${longitude}&key=${import.meta.env.VITE_OPENCAGE_API_KEY || 'demo'}`
          );
          
          let address = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          
          if (response.ok) {
            const data = await response.json();
            if (data.results && data.results.length > 0) {
              address = data.results[0].formatted;
            }
          }

          setState({
            location: { latitude, longitude, address },
            loading: false,
            error: null,
          });
        } catch (error) {
          setState({
            location: { 
              latitude, 
              longitude, 
              address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` 
            },
            loading: false,
            error: null,
          });
        }
      },
      (err) => {
        setState({
          location: null,
          loading: false,
          error: err.message,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      }
    );
  };

  return {
    ...state,
    requestLocation,
  };
}
