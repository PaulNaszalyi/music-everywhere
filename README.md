# Music Everywhere

A universal playlist transfer service that allows you to seamlessly move your playlists between Deezer, Spotify, and YouTube Music with real OAuth authentication and live playlist data.

![Music Everywhere](https://img.shields.io/badge/Music-Everywhere-blue) ![Next.js](https://img.shields.io/badge/Next.js-15-black) ![TypeScript](https://img.shields.io/badge/TypeScript-blue) ![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-blue)

## ✨ Features

### 🔄 **Cross-Platform Transfer**
- Move playlists between any combination of **Spotify**, **Deezer**, and **YouTube Music**
- **Real OAuth authentication** with actual music service APIs
- **Live playlist fetching** with accurate track counts

### 📊 **Advanced Transfer Management**
- **Multi-playlist selection** - Transfer multiple playlists simultaneously
- **Batch processing** with individual progress tracking
- **Queue management system** - Organize transfers into manageable queues with pause/resume functionality
- **Smart matching algorithm** for finding equivalent songs across services
- **Real-time progress tracking** with match rates and error reporting
- **Quota handling** - Automatic pause and resume when API rate limits are exceeded
- **Streaming progress updates** - Live transfer progress without page refresh

### 🎵 **Playlist Management**
- **Live playlist display** from connected accounts
- **Accurate track counts** and metadata
- **Playlist preview** with descriptions and privacy settings
- **Real user information** display when authenticated
- **Modern UI design** with warm color palette and animations
- **Image optimization** with fallback icons for services

### 🔐 **Secure Authentication**
- **NextAuth.js integration** for secure OAuth flows
- **Real user data** fetching and display
- **Secure token storage** with HTTP-only cookies
- **Manual token support** for Deezer (due to API limitations)

## 🎯 Supported Services

| Service | Authentication | Playlist Access | Transfer Support |
|---------|---------------|-----------------|------------------|
| **🎵 Spotify** | OAuth 2.0 | ✅ Full API | ✅ Yes |
| **🎶 Deezer** | Manual Token | ✅ Full API | ✅ Yes |
| **📺 YouTube Music** | Google OAuth | ✅ Full API | ✅ Yes |

## 🚀 How It Works

### Step-by-Step Transfer Process
1. **🔗 Select Source** - Choose where your playlists currently exist
2. **🔐 Connect Source** - Authenticate with your source music service
3. **🎯 Select Destination** - Choose where you want to transfer playlists
4. **🔗 Connect Destination** - Authenticate with your destination service
5. **📋 Select Playlists** - Choose multiple playlists to transfer
6. **⚡ Transfer** - Watch real-time progress as playlists are transferred

### Smart Matching Engine
- **Intelligent track matching** using artist and title information
- **Cross-platform search** - searches destination service for each track
- **Automatic playlist creation** on destination service
- **Real-time progress tracking** with success/failure counts
- **Detailed error reporting** for tracks that couldn't be matched
- **Batch processing** with rate limiting to respect API quotas

### Transfer Process Details
1. **Extract tracks** from source playlist using service APIs
2. **Create new playlist** on destination service
3. **Search each track** on destination service using "artist + title"
4. **Match and add** found tracks to the new playlist
5. **Report results** with statistics and error details

## 🛠 Installation & Setup

### Prerequisites
- **Node.js 18+** and npm/yarn
- API credentials for music services (see Authentication Setup below)

### Quick Start
```bash
# Clone the repository
git clone <repository-url>
cd music-everywhere

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Available Scripts
```bash
# Development server with hot reload
npm run dev

# Production build
npm run build

# Start production server
npm run start

# Lint code for errors and style issues
npm run lint
```

## 🔐 Authentication Setup

### 1. Spotify Setup
1. **Go to** [Spotify Developer Console](https://developer.spotify.com/dashboard)
2. **Create a new app** with these settings:
   - App name: `Music Everywhere`
   - App description: `Playlist transfer service`
   - Website: `http://localhost:3000`
3. **Add redirect URIs** in app settings:
   ```
   http://localhost:3000/api/auth/callback/spotify
   https://yourdomain.com/api/auth/callback/spotify  (for production)
   ```
4. **Required scopes**: The app requests these permissions:
   - `user-read-email` - Read user email
   - `playlist-read-private` - Read private playlists
   - `playlist-read-collaborative` - Read collaborative playlists
   - `playlist-modify-private` - Create/modify private playlists
   - `playlist-modify-public` - Create/modify public playlists
5. **Copy** Client ID and Client Secret to your `.env.local`

### 2. YouTube Music (Google) Setup
1. **Go to** [Google Cloud Console](https://console.cloud.google.com/)
2. **Create a new project** or select existing
3. **Enable APIs**:
   - YouTube Data API v3
   - Google+ API (for user info)
4. **Create OAuth 2.0 credentials**:
   - Application type: Web application
   - Name: `Music Everywhere`
5. **Add authorized redirect URIs**:
   ```
   http://localhost:3000/api/auth/callback/google
   https://yourdomain.com/api/auth/callback/google  (for production)
   ```
6. **Required scopes**: The app requests:
   - `openid` - User identification
   - `email` - User email
   - `profile` - User profile info
   - `https://www.googleapis.com/auth/youtube` - YouTube data access
7. **Create an API Key** for YouTube Data API:
   - Go to **Credentials** tab
   - Click **+ CREATE CREDENTIALS** → **API Key**
   - Copy the API key for use in `.env.local`
8. **Copy** Client ID, Client Secret, and API Key to your `.env.local`

### 3. Deezer Setup (Manual Token Method)

⚠️ **Important**: Deezer is currently not accepting new application registrations. Use the manual token method:

#### Method 1: Browser Developer Tools (Recommended)
1. **Open Developer Tools** (F12) in your browser
2. **Log in** to [deezer.com](https://deezer.com)
3. **Go to Network tab** in Developer Tools
4. **Navigate** to "My Music" or any playlist in Deezer
5. **Look for API calls** to `api.deezer.com` in the Network tab
6. **Find a request URL** containing `access_token=` parameter
7. **Copy the token** (everything after `access_token=` and before the next `&`)

#### Method 2: Browser Console (Alternative)
1. **Log in** to [deezer.com](https://deezer.com)
2. **Open Console** (F12 → Console tab)
3. **Try these commands**:
   ```javascript
   localStorage.getItem('deezer_token')
   // or check cookies
   document.cookie
   ```
4. **Copy the token** if found

The app will automatically prompt you to enter this token when connecting to Deezer.

### 4. Environment Variables

Update your `.env.local` file:

```env
# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key-here

# Spotify OAuth Credentials
SPOTIFY_CLIENT_ID=your-spotify-client-id
SPOTIFY_CLIENT_SECRET=your-spotify-client-secret

# Google OAuth Credentials (for YouTube Music)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_API_KEY=your-google-api-key

# Deezer - No credentials needed (uses manual token input)
```

⚠️ **Generate NEXTAUTH_SECRET**: Use `openssl rand -base64 32` to generate a secure secret.

## 🏗 Architecture & Technology Stack

### Frontend
- **⚡ Next.js 15** - React framework with App Router
- **🔷 TypeScript** - Type-safe development
- **🎨 Tailwind CSS** - Utility-first CSS framework
- **⚛️ React Hooks** - Modern state management

### Authentication
- **🔐 NextAuth.js** - Secure OAuth implementation
- **🔑 OAuth 2.0** - Industry-standard authentication
- **🍪 Secure Cookies** - HTTP-only cookie storage
- **🛡️ CSRF Protection** - Built-in security features

### APIs & Integration
- **🎵 Spotify Web API** - Full playlist and track access
- **🎶 Deezer API** - Playlist and user data access
- **📺 YouTube Data API v3** - YouTube Music integration
- **🔄 RESTful APIs** - Clean API design patterns

### Key Components
```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/          # Authentication endpoints
│   │   └── playlists/     # Playlist data endpoints
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Main application
├── components/            # React components
│   ├── ServiceCard.tsx    # Music service connection cards
│   ├── PlaylistCard.tsx   # Playlist display cards
│   ├── TransferProgress.tsx # Transfer progress tracking
│   ├── DeezerTokenInput.tsx # Manual token input
│   └── SessionProvider.tsx # Auth session provider
├── hooks/                 # Custom React hooks
│   └── useAuth.ts         # Authentication management
├── lib/                   # Utility libraries
│   ├── services/          # Music service integrations
│   └── transfer.ts        # Transfer logic
└── types/                 # TypeScript definitions
    └── index.ts           # Type definitions
```

## 🔧 API Reference

### Authentication Endpoints
- `GET/POST /api/auth/[...nextauth]` - NextAuth.js handlers
- `POST /api/auth/deezer/manual` - Manual Deezer token auth
- `GET /api/auth/status` - Authentication status check

### Data Endpoints
- `GET /api/playlists?service={service}` - Fetch playlists for a service
- `GET /api/playlists/{id}/tracks?service={service}` - Get tracks from a specific playlist
- `POST /api/transfer` - Transfer playlist between services

### Supported Services
- `spotify` - Spotify Web API integration
- `deezer` - Deezer API integration
- `youtube` - YouTube Data API integration

## 🎮 Usage Guide

### Basic Workflow
1. **Start the app** - Navigate to `http://localhost:3000`
2. **Follow the 6-step process**:
   - Select source service
   - Connect to source (OAuth or manual token)
   - Select destination service
   - Connect to destination
   - Choose playlists to transfer
   - Monitor transfer progress

### Queue Management System
- **Automatic queue creation** - Multiple playlists create a transfer queue
- **Pause/Resume functionality** - Control transfer execution
- **Progress tracking** - Monitor individual job progress within queues
- **Quota handling** - Automatically pause when API limits are hit
- **Resume on limit reset** - Continue transfers when rate limits refresh
- **Queue persistence** - Queues survive browser refresh and session restarts

### Tips for Best Results
- **Use specific playlist names** for better organization
- **Check transfer logs** for any failed tracks
- **Verify playlists** in destination service after transfer
- **Re-run transfers** for failed tracks if needed
- **Monitor queue status** for quota-related pauses
- **Use queue management** for large batch transfers

## 🐛 Troubleshooting

### Common Issues

**🔴 "Not authenticated" errors**
- Check if tokens/sessions have expired
- Re-authenticate with the service
- Verify API credentials in `.env.local`

**🟡 Some tracks not found**
- Different metadata formats between services
- Regional availability differences
- Check error logs for specific track issues

**🟠 Deezer connection issues**
- Ensure token is still valid (try accessing Deezer web)
- Extract a fresh token from browser
- Check for typos in token input

**🔵 Build/Development issues**
- Run `npm install` to ensure dependencies
- Check Node.js version (18+ required)
- Verify `.env.local` file exists and is properly formatted

**⚡ Transfer stuck in "pending"**
- Check browser console for error messages
- Verify Google API Key is set correctly in `.env.local`
- Ensure both source and destination services are properly connected
- Check server logs for API errors

**🚫 Quota exceeded / Rate limit errors**
- Transfers automatically pause when API limits are hit
- Check queue status for "quota_exceeded" status
- Wait for rate limit reset (usually 1 hour for most services)
- Resume queue manually or wait for automatic retry
- YouTube Music has stricter limits (100 requests per day for free tier)

### Getting Help
- Check browser console for detailed error messages
- Verify API credentials are correctly configured
- Ensure all redirect URIs are properly set in OAuth apps

## 🚀 Deployment

### Environment Setup
1. **Set production environment variables**
2. **Update redirect URIs** in OAuth applications
3. **Use HTTPS** for production (required for OAuth)
4. **Set secure NEXTAUTH_SECRET**

### Recommended Platforms
- **Vercel** - Optimized for Next.js
- **Netlify** - Easy deployment
- **Railway** - Full-stack hosting
- **Docker** - Containerized deployment

## 🤝 Contributing

We welcome contributions! Here's how to get started:

### Development Setup
```bash
git clone <repository-url>
cd music-everywhere
npm install
cp .env.example .env.local
# Add your API credentials to .env.local
npm run dev
```

### Contribution Guidelines
1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Make** your changes
4. **Test** thoroughly
5. **Commit** changes (`git commit -m 'Add amazing feature'`)
6. **Push** to branch (`git push origin feature/amazing-feature`)
7. **Open** a Pull Request

### Areas for Contribution
- 🎵 Additional music service integrations
- 🔍 Improved track matching algorithms
- 🎨 UI/UX enhancements
- 🐛 Bug fixes and optimizations
- 📚 Documentation improvements

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Spotify** for their comprehensive Web API
- **Deezer** for their music catalog API
- **Google/YouTube** for YouTube Data API access
- **NextAuth.js** for secure authentication
- **Next.js** team for the amazing framework

---

**Made with ❤️ for music lovers who want their playlists everywhere**