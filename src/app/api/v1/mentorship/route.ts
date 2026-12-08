import { NextRequest, NextResponse } from 'next/server';
import { INITIAL_MENTORS, Mentor } from '@/services/mentorship';

const fallbackMentorsStore: Mentor[] = [...INITIAL_MENTORS];

function getBackendBaseUrl(): string | undefined {
  const base = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL;
  return base ? base.replace(/\/$/, '') : undefined;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.toLowerCase() || '';
    const language = searchParams.get('language')?.toLowerCase() || '';
    const authHeader = request.headers.get('authorization');

    const backendBase = getBackendBaseUrl();
    if (backendBase) {
      try {
        const qs = searchParams.toString();
        const backendUrl = `${backendBase}/mentorship${qs ? `?${qs}` : ''}`;
        const backendRes = await fetch(backendUrl, {
          headers: authHeader ? { Authorization: authHeader } : {},
          signal: AbortSignal.timeout(5000),
        });
        if (backendRes.ok) {
          const payload = await backendRes.json();
          return NextResponse.json(payload);
        }
      } catch {
        // Fallback to initial/session mentor catalog when backend is unreachable
      }
    }

    let mentors = [...fallbackMentorsStore];

    if (search) {
      mentors = mentors.filter(
        (m) =>
          m.name.toLowerCase().includes(search) ||
          m.username.toLowerCase().includes(search) ||
          m.bio.toLowerCase().includes(search) ||
          m.matchingTech.some((t) => t.toLowerCase().includes(search)),
      );
    }

    if (language && language !== 'all') {
      mentors = mentors.filter(
        (m) =>
          m.topLanguages.some((l) => l.name.toLowerCase() === language) ||
          m.matchingTech.some((t) => t.toLowerCase() === language),
      );
    }

    return NextResponse.json({
      success: true,
      data: mentors,
      meta: {
        total: mentors.length,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      isMentor?: boolean;
      availableSlots?: number;
      username?: string;
      name?: string;
      role?: string;
      avatarUrl?: string;
      bio?: string;
    };
    const { isMentor, availableSlots = 3, username = 'currentUser' } = body;
    const authHeader = request.headers.get('authorization');

    const backendBase = getBackendBaseUrl();
    if (backendBase) {
      try {
        const backendRes = await fetch(`${backendBase}/mentorship`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authHeader ? { Authorization: authHeader } : {}),
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
        });
        if (backendRes.ok) {
          const payload = await backendRes.json();
          return NextResponse.json(payload);
        }
      } catch {
        // Fall through to local fallback update when backend is unavailable
      }
    }

    const existingIndex = fallbackMentorsStore.findIndex((m) => m.username === username);
    if (existingIndex >= 0) {
      fallbackMentorsStore[existingIndex] = {
        ...fallbackMentorsStore[existingIndex],
        isMentor: Boolean(isMentor),
        availableSlots: Number(availableSlots),
      };
    } else if (isMentor) {
      fallbackMentorsStore.unshift({
        id: `m-${Date.now()}`,
        username,
        name: body.name || 'Current User',
        role: body.role || 'Senior Full-Stack Developer',
        avatarUrl:
          body.avatarUrl ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        bio: body.bio || 'Experienced developer excited to mentor upcoming engineers.',
        similarityScore: 94,
        topLanguages: [
          { name: 'TypeScript', level: 'Master', mastery: 95, color: '#3178c6' },
          { name: 'React', level: 'Expert', mastery: 92, color: '#61dafb' },
          { name: 'Python', level: 'Advanced', mastery: 85, color: '#3572a5' },
        ],
        matchingTech: ['TypeScript', 'React', 'Node.js'],
        timezoneOffset: 'UTC+0',
        experienceGap: 5,
        isAvailableNow: true,
        rating: 5.0,
        sessionsCompleted: 0,
        availableSlots: Number(availableSlots),
        isMentor: true,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Mentor status updated successfully',
      data: {
        isMentor: Boolean(isMentor),
        availableSlots: Number(availableSlots),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Invalid request payload',
      },
      { status: 400 },
    );
  }
}
