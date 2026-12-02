import { NextResponse } from 'next/server';
import { getBencanaData, updateBencanaData } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET() {
  try {
    const data = await getBencanaData();
    return NextResponse.json({ success: true, data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('API GET /api/bencana error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat data kebencanaan dari database' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya administrator yang dapat mengubah pengkinian bencana.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    if (!body?.ringkasanUtama || !Array.isArray(body?.pengkinianData)) {
      return NextResponse.json(
        { error: 'Format data pengkinian bencana tidak valid.' },
        { status: 400 }
      );
    }

    const updated = await updateBencanaData({
      ringkasanUtama: body.ringkasanUtama,
      pengkinianData: body.pengkinianData,
      vervalData: body.vervalData,
    });

    return NextResponse.json({ success: true, data: updated }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('API PUT /api/bencana error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan pengkinian data kebencanaan' },
      { status: 500 }
    );
  }
}

