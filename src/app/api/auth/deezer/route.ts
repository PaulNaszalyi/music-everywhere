import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const action = searchParams.get('action');

  if (action === 'login') {
    // Redirect to Deezer OAuth
    const deezerAuthUrl = new URL('https://connect.deezer.com/oauth/auth.php');
    deezerAuthUrl.searchParams.append('app_id', process.env.DEEZER_APP_ID!);
    deezerAuthUrl.searchParams.append('redirect_uri', `${process.env.NEXTAUTH_URL}/api/auth/deezer?action=callback`);
    deezerAuthUrl.searchParams.append('perms', 'basic_access,email,manage_library');

    return NextResponse.redirect(deezerAuthUrl.toString());
  }

  if (action === 'callback') {
    const code = searchParams.get('code');
    
    if (!code) {
      return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/auth/error?error=DeezerAuthFailed`);
    }

    try {
      // Exchange code for access token
      const tokenResponse = await fetch('https://connect.deezer.com/oauth/access_token.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          app_id: process.env.DEEZER_APP_ID!,
          secret: process.env.DEEZER_SECRET_KEY!,
          code: code,
        }),
      });

      const tokenText = await tokenResponse.text();
      const tokenParams = new URLSearchParams(tokenText);
      const accessToken = tokenParams.get('access_token');

      if (!accessToken) {
        throw new Error('No access token received');
      }

      // Get user info
      const userResponse = await fetch(`https://api.deezer.com/user/me?access_token=${accessToken}`);
      const userData = await userResponse.json();

      // Store the session data (in a real app, you'd use a proper session store)
      const response = NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?deezer_connected=true`);
      response.cookies.set('deezer_token', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });
      response.cookies.set('deezer_user', JSON.stringify(userData), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });

      return response;
    } catch (error) {
      console.error('Deezer auth error:', error);
      return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/auth/error?error=DeezerAuthFailed`);
    }
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const { action } = await request.json();

  if (action === 'logout') {
    const response = NextResponse.json({ success: true });
    response.cookies.delete('deezer_token');
    response.cookies.delete('deezer_user');
    return response;
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}