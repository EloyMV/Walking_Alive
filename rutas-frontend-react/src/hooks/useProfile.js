import { useState } from 'react';
import useAuth from './useAuth';

export default function useProfile() {
  const { profile, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  async function saveProfile(data) {
    setSaving(true); setError(''); setSaved(false);
    try { const profile = await updateProfile(data); setSaved(true); return profile; }
    catch (err) { setError(err.message || 'No se pudo guardar el perfil.'); }
    finally { setSaving(false); }
  }
  return { profile, saving, error, saved, saveProfile };
}
