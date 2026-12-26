'use client';

import { useEffect, useState } from 'react';
import CyberCat from './CyberCat';
import BigFishPet from './BigFishPet';

export default function PetPreview() {
  const [pet, setPet] = useState({ activePet: 'big-fish', bigFishSize: 'large' });
  useEffect(() => {
    const reload = () => fetch('/api/pet-selection', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data) setPet(data); })
      .catch(() => {});
    reload();
    window.addEventListener('pet-selection', reload);
    return () => window.removeEventListener('pet-selection', reload);
  }, []);
  return pet.activePet === 'coal' ? <CyberCat /> : <BigFishPet preferences={pet} />;
}
