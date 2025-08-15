import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();
    const deezerToken = request.cookies.get('deezer_token')?.value;
    const deezerUser = request.cookies.get('deezer_user')?.value;

    const authStatus = {
      spotify: {
        isConnected: !!(session?.provider === 'spotify'),
        userInfo: session?.provider === 'spotify' ? {
          displayName: session.user?.name,
          email: session.user?.email,
          profileImageUrl: session.user?.image,
        } : null,
      },
      youtube: {
        isConnected: !!(session?.provider === 'google'),
        userInfo: session?.provider === 'google' ? {
          displayName: session.user?.name,
          email: session.user?.email,
          profileImageUrl: session.user?.image,
        } : null,
      },
      deezer: {
        isConnected: !!deezerToken,
        userInfo: deezerUser ? JSON.parse(deezerUser) : null,
      },
    };

    return NextResponse.json(authStatus);
  } catch (error) {
    console.error('Auth status error:', error);
    return NextResponse.json({ error: 'Failed to get auth status' }, { status: 500 });
  }
}