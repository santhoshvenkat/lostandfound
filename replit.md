# LostFound AI - Real-Time Lost & Found Matching System

## Overview

LostFound AI is an intelligent lost and found matching system that uses Redis 8's vector search capabilities and OpenAI's vision models to automatically match lost items with found ones. The application provides real-time notifications and location-based discovery through a React frontend with Express.js backend architecture.

The system leverages AI image analysis to extract detailed descriptions from uploaded photos, converts these descriptions into embeddings for similarity search, and uses Redis as both a real-time data layer and vector database for instant matching. Users can report lost or found items by uploading photos, and the AI automatically suggests matches based on visual similarity and proximity.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React 18 with TypeScript**: Component-based UI using modern hooks and functional components
- **Vite Build System**: Fast development server with hot module replacement and optimized production builds
- **ShadCN/UI Components**: Consistent design system built on Radix UI primitives with Tailwind CSS styling
- **TanStack Query**: Client-side state management and server synchronization with caching and background updates
- **Wouter Router**: Lightweight client-side routing solution
- **Uppy File Upload**: Robust file upload handling with drag-and-drop, progress tracking, and cloud storage integration

### Backend Architecture
- **Express.js Server**: RESTful API with middleware for request logging, error handling, and CORS
- **TypeScript**: Full type safety across the entire stack with shared schema definitions
- **WebSocket Integration**: Real-time bidirectional communication for instant match notifications
- **Modular Route Organization**: Separated concerns with dedicated modules for items, matches, and analytics

### Data Storage Solutions
- **PostgreSQL with Drizzle ORM**: Primary relational database using Neon serverless PostgreSQL with type-safe query builder
- **Redis 8 Vector Search**: High-performance vector similarity search for AI-powered item matching with FT.SEARCH capabilities
- **Google Cloud Storage**: Scalable object storage for user-uploaded images with ACL-based access control
- **In-Memory Storage Fallback**: Development-friendly storage abstraction with interface-based design

### Authentication and Authorization
- **Object-Level ACL System**: Flexible access control for uploaded images with group-based permissions
- **Environment-Based Configuration**: Secure credential management using environment variables
- **Replit Sidecar Integration**: Seamless authentication for cloud storage in Replit environment

### AI and Machine Learning Integration
- **OpenAI GPT-4V**: Advanced image analysis for item detection, description generation, and categorization
- **Vector Embeddings**: Text-to-vector conversion for semantic similarity matching
- **Confidence Scoring**: AI-driven match quality assessment with configurable thresholds
- **Category Classification**: Automated item categorization (electronics, clothing, accessories, etc.)

## External Dependencies

### Cloud Services
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling and automatic scaling
- **Redis Cloud**: Managed Redis instance with vector search capabilities and global availability
- **Google Cloud Storage**: Object storage with CDN integration and global distribution
- **OpenCage Geocoding API**: Reverse geocoding for location-based features and address resolution

### AI and ML Services
- **OpenAI API**: GPT-4V model for image analysis and text embedding generation
- **Custom Vision Pipeline**: Image preprocessing and feature extraction for enhanced matching accuracy

### Development and Deployment
- **Replit**: Integrated development environment with cloud hosting and automatic deployments
- **Vite**: Modern build tool with fast HMR and optimized bundling
- **Drizzle Kit**: Database migration management and schema synchronization
- **ESBuild**: Fast JavaScript bundler for production builds

### UI and Design Libraries
- **Tailwind CSS**: Utility-first CSS framework with design tokens and responsive design
- **Radix UI**: Accessible component primitives with keyboard navigation and screen reader support
- **Lucide Icons**: Consistent icon library with tree-shaking support
- **React Hook Form**: Form state management with validation and error handling
- **Zod**: Runtime type validation and schema definition for forms and API endpoints