'use client';

import { useState } from 'react';

interface DeezerTokenInputProps {
  onTokenSubmit: (token: string) => void;
  onCancel: () => void;
}

export default function DeezerTokenInput({ onTokenSubmit, onCancel }: DeezerTokenInputProps) {
  const [token, setToken] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;

    setIsValidating(true);
    try {
      // Let the backend handle token validation and cleaning
      onTokenSubmit(token.trim());
    } catch (error) {
      console.error('Token validation error:', error);
      alert('Error validating token. Please try again.');
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-warm-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-accent rounded-t-3xl p-6 text-white">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <span className="text-2xl">🎶</span>
            </div>
            <div>
              <h3 className="text-2xl font-bold">Connect to Deezer</h3>
              <p className="text-white/90">Enter your access token manually</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {/* Instructions */}
          <div className="mb-6 p-4 bg-warm-50 rounded-2xl border border-warm-200">
            <div className="flex items-start space-x-3 mb-3">
              <span className="text-xl">💡</span>
              <div>
                <h4 className="font-semibold text-gray-900 mb-1">How to get your Deezer token:</h4>
                <p className="text-sm text-gray-700">Since Deezer isn't accepting new app registrations, follow these steps:</p>
              </div>
            </div>
            <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700 pl-8">
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">1.</span>
                <span>Open <strong>Developer Tools</strong> (F12) in your browser</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">2.</span>
                <span>Go to <strong>deezer.com</strong> and log in to your account</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">3.</span>
                <span>Click the <strong>Network</strong> tab in Developer Tools</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">4.</span>
                <span>Navigate to <strong>"My Music"</strong> or any playlist</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">5.</span>
                <span>Look for API calls to <code className="bg-gray-100 px-1 rounded">api.deezer.com</code></span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="font-medium text-primary-600">6.</span>
                <span>Find the <code className="bg-gray-100 px-1 rounded">access_token</code> parameter in the URL</span>
              </li>
            </ol>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="deezer-token" className="block text-sm font-semibold text-gray-900 mb-3">
                🔑 Deezer Access Token
              </label>
              <input
                id="deezer-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your access token here..."
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-primary-300 focus:ring-4 focus:ring-primary-100 transition-all duration-200 disabled:opacity-50"
                disabled={isValidating}
              />
            </div>

            {/* Buttons */}
            <div className="flex space-x-3">
              <button
                type="submit"
                disabled={!token.trim() || isValidating}
                className="flex-1 bg-gradient-accent text-white py-3 px-6 rounded-xl font-semibold hover:shadow-warm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none transform hover:scale-105 disabled:hover:scale-100"
              >
                {isValidating ? (
                  <span className="flex items-center justify-center space-x-2">
                    <span className="animate-spin">⏳</span>
                    <span>Validating...</span>
                  </span>
                ) : (
                  <span className="flex items-center justify-center space-x-2">
                    <span>🚀</span>
                    <span>Connect</span>
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 bg-gray-100 text-gray-700 py-3 px-6 rounded-xl font-semibold hover:bg-gray-200 transition-all duration-200 disabled:opacity-50"
                disabled={isValidating}
              >
                Cancel
              </button>
            </div>
          </form>

          {/* Security Note */}
          <div className="mt-6 p-4 bg-accent-50 border border-accent-200 rounded-2xl">
            <div className="flex items-start space-x-3">
              <span className="text-lg">🔒</span>
              <div>
                <h4 className="font-semibold text-accent-800 mb-1">Security & Privacy</h4>
                <p className="text-sm text-accent-700">
                  Your token will be stored locally and only used to access your Deezer playlists. 
                  Tokens may expire and need to be refreshed periodically. We never share your data with third parties.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}