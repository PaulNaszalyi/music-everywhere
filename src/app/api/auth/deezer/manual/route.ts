import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { token } = await request.json();

    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 });
    }

    // Clean the token - remove "Bearer " prefix if present
    const cleanToken = token.trim().replace(/^Bearer\s+/i, '');

    // Check if it's a JWT token (contains dots)
    const isJWT = cleanToken.includes('.');
    
    let userResponse;
    if (isJWT) {
      // Use Authorization header for JWT tokens
      userResponse = await fetch('https://api.deezer.com/user/me', {
        headers: {
          'Authorization': `Bearer ${cleanToken}`,
          'Content-Type': 'application/json'
        }
      });
    } else {
      // Use query parameter for traditional access tokens
      userResponse = await fetch(`https://api.deezer.com/user/me?access_token=${cleanToken}`);
    }

    const userData = await userResponse.json();

    if (userData.error) {
      console.error('Deezer API error:', userData.error);
      return NextResponse.json({ 
        error: `Deezer API error: ${userData.error.message || userData.error.type || 'Invalid token'}` 
      }, { status: 401 });
    }

    // Store the session data
    const response = NextResponse.json({ 
      success: true, 
      user: {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        picture: userData.picture,
      }
    });

    response.cookies.set('deezer_token', cleanToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: 'lax',
    });

    response.cookies.set('deezer_user', JSON.stringify(userData), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: 'lax',
    });

    return response;
  } catch (error) {
    console.error('Deezer manual auth error:', error);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete('deezer_token');
  response.cookies.delete('deezer_user');
  return response;
}