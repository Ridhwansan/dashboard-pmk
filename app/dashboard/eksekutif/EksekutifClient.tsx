'use client';

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LandingChoiceSection } from '@/components/organisms/LandingChoiceSection';
import { IkhtisarView } from '@/components/organisms/IkhtisarView';
import { IndonesiaMap } from '@/components/organisms/IndonesiaMap';
import { PillarId } from '@/types/dashboard';
import { MapPillarId } from '@/data/mapIndicators';

export function EksekutifClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = searchParams.get('view');
  const pillarParam = (searchParams.get('pillar') as PillarId) || 'pendidikan';

  const handleSelectIkhtisar = (targetPillar: PillarId = 'pendidikan') => {
    router.push(`/dashboard?view=ikhtisar&pillar=${targetPillar}`);
  };

  const handleSelectProfilWilayah = () => {
    router.push('/dashboard?view=profil-wilayah');
  };

  const handleBackToLanding = () => {
    router.push('/dashboard');
  };

  // View: Ikhtisar 4 Pilar
  if (view === 'ikhtisar') {
    return (
      <IkhtisarView
        initialPillar={pillarParam}
        onBackToLanding={handleBackToLanding}
        onSwitchToProfilWilayah={handleSelectProfilWilayah}
        onPillarChange={(p) => {
          router.replace(`/dashboard?view=ikhtisar&pillar=${p}`, { scroll: false });
        }}
      />
    );
  }

  if (view === 'profil-wilayah') {
    const mapPillar: MapPillarId =
      pillarParam === 'pendidikan' ||
        pillarParam === 'kesehatan' ||
        pillarParam === 'bencana' ||
        pillarParam === 'kemiskinan'
        ? (pillarParam as MapPillarId)
        : 'pendidikan';
    return (
      <IndonesiaMap
        initialPillar={mapPillar}
        onBackToLanding={handleBackToLanding}
        onSwitchToIkhtisar={() => handleSelectIkhtisar('pendidikan')}
      />
    );
  }

  // Default: Landing Choice Section (Halaman Pilihan)
  return (
    <LandingChoiceSection
      onSelectIkhtisar={() => handleSelectIkhtisar('pendidikan')}
      onSelectProfilWilayah={handleSelectProfilWilayah}
    />
  );
}
